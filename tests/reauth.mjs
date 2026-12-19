import assert from "node:assert/strict";
import { chromium } from "playwright";
import { AxeBuilder } from "@axe-core/playwright";
import { ready, click } from "./navigation.mjs";

const base = process.env.PREVIEW || "http://127.0.0.1:3187";
const guest = "study-buddy.web.tech.1",
  first = "a".repeat(64),
  other = "b".repeat(64);
const browser = await chromium.launch({ channel: "chrome" });
const faults = [];
const read = (p, scope = first) =>
  p.evaluate(
    (k) => JSON.parse(localStorage.getItem(k)),
    scope ? guest + "." + scope : guest,
  );
const saved = (p) =>
  p
    .locator("nav .status")
    .filter({ hasText: "Saved" })
    .waitFor({ state: "attached" });
const action = (p, where = "main") =>
  p.locator(where + " .reconnect").getByText("Sign in again", { exact: true });
async function fixture(width, initial = true) {
  const c = await browser.newContext({
    viewport: { width, height: width < 500 ? 740 : 880 },
    reducedMotion: "reduce",
  });
  c.setDefaultTimeout(7500);
  const p = await c.newPage();
  p.on("pageerror", (e) => faults.push(e.message));
  const remote = new Map();
  const auth = {
    active: initial ? first : null,
    next: first,
    failPush: false,
    log: [],
  };
  await c.route("**/api/account", async (route) => {
    const { action, scope, expected, snapshot } = route
      .request()
      .postDataJSON();
    auth.log.push(action);
    const reply = (json = {}, status = 200) => route.fulfill({ json, status });
    if (action === "login") {
      if (auth.delay) await auth.delay.promise;
      auth.active = auth.next;
      return reply();
    }
    if (!["pull", "push", "session"].includes(action)) {
      faults.push("Unexpected auth action: " + action);
      return reply({}, 400);
    }
    if (auth.unavailable) return reply({}, 503);
    if (!auth.active) return reply({}, 401);
    if (action === "session") return reply({ scope: auth.active });
    if (scope !== auth.active) {
      faults.push("Wrong account scope");
      return reply({}, 401);
    }
    const row = remote.get(scope) ?? { revision: 0, data: null };
    if (action === "pull") return reply(row);
    if (auth.failPush) {
      auth.failPush = false;
      auth.active = null;
      return reply({}, 401);
    }
    assert.equal(snapshot.draft, null);
    assert.equal(expected, row.revision);
    const revision = row.revision + 1;
    remote.set(scope, { revision, data: snapshot });
    return reply({ revision });
  });
  await c.addCookies([
    {
      name: "study-active",
      value: "fixture",
      url: base,
      httpOnly: true,
      sameSite: "Lax",
    },
  ]);
  return { p, auth, remote };
}
async function verifyForm(p) {
  await p.waitForURL(base + "/account");
  await p.locator(".account h2:focus").waitFor();
  assert.equal(await p.locator(".account h2").innerText(), "Sign in");
  await p.keyboard.press("Tab");
  await p.locator("input[type=email]:focus").waitFor();
  await p.locator("input[type=password]").waitFor();
  if (process.env.STUDY_GOOGLE === "enabled")
    await p.getByRole("button", { name: "Continue with Google" }).waitFor();
  assert.equal(
    await p.evaluate(() => document.documentElement.scrollWidth > innerWidth),
    false,
  );
}
async function login(p) {
  await p.getByLabel("Email", { exact: true }).fill("reader@example.invalid");
  await p.locator("input[type=password]").fill("isolated test input");
  await p.getByRole("button", { name: "Sign in", exact: true }).click();
  await p.getByRole("heading", { name: "Study across devices" }).waitFor();
  await saved(p);
}
async function evidence(p, name) {
  if (process.env.EVIDENCE)
    await p.screenshot({ path: process.env.EVIDENCE + "/" + name + ".png" });
  const issues = (await new AxeBuilder({ page: p }).analyze()).violations.map(
    (v) => v.id,
  );
  assert.deepEqual(issues, [], name);
}
try {
  for (const width of [1440, 390, 320]) {
    const { p, auth, remote } = await fixture(width);
    await p.goto(base + "/exam");
    await ready(p);
    await saved(p);
    auth.failPush = true;
    await p.locator("select").selectOption("1");
    await action(p).waitFor();
    await click(p, "Start exam");
    await p.locator("button.option").first().click();
    const draft = (await read(p)).state.draft;
    assert.ok(draft.end > draft.start);
    await p.evaluate(() => scrollTo(0, 0));
    await evidence(p, "expired-exam-" + width);
    const control = action(p, width > 1050 ? "nav" : "main");
    await control.focus();
    await p.keyboard.press("Enter");
    await verifyForm(p);
    assert.deepEqual((await read(p)).state.draft, draft);
    await p.goBack();
    await p.waitForURL(base + "/exam");
    await action(p).waitFor();
    await action(p).click();
    await verifyForm(p);
    if (width === 320) {
      // The old device deadline remains authoritative even in the sign-in form.
      await p.evaluate((end) => {
        Date.now = () => end + 1;
        window.dispatchEvent(new Event("pageshow"));
      }, draft.end);
      await p.waitForURL(base + "/exam/results");
      assert.deepEqual((await read(p)).state.history, [draft]);
      await action(p).click();
      await verifyForm(p);
    }
    assert.equal(auth.log.filter((a) => a === "push").length, 1);
    await login(p);
    const copy = await read(p);
    assert.deepEqual(copy.state.draft, width === 320 ? null : draft);
    assert.equal(remote.get(first).data.minutes, 1);
    assert.equal(remote.get(first).data.history.length, width === 320 ? 1 : 0);
    assert.equal(await read(p, null), null);
    assert.equal(auth.log.includes("logout"), false);
    await p.context().close();
    console.log(
      width,
      "push 401, keyboard sign-in, Back, scoped queue, timer and same-account resume PASS",
    );
  }
  for (const width of [1440, 390]) {
    const { p, auth, remote } = await fixture(width);
    await p.goto(base + "/account");
    await ready(p);
    await saved(p);
    // A password change in a separate browser invalidates this session.
    auth.active = null;
    await p.evaluate(() => window.dispatchEvent(new Event("focus")));
    await action(p).waitFor();
    await evidence(p, "expired-account-" + width);
    await click(p, "Forgot password?");
    if (width === 390) await click(p, "Menu");
    await action(p, "nav").press("Enter");
    await verifyForm(p);
    assert.equal(await p.locator("nav.open").count(), 0);
    await p.getByRole("button", { name: "Return to guest mode" }).waitFor();
    if (width === 390) await click(p, "Menu");
    await click(p, "Settings");
    await p.getByRole("checkbox").check();
    const queued = await read(p);
    assert.equal(queued.state.large, true);
    await action(p).click();
    await verifyForm(p);
    auth.next = other;
    await login(p);
    assert.deepEqual(await read(p), queued);
    assert.equal((await read(p, other)).state.large, false);
    assert.equal(remote.size, 0);
    assert.equal(await read(p, null), null);
    await p.context().close();
    console.log(
      width,
      "revoked during Account, reset mode, focus, menu and account switching PASS",
    );
  }
  for (const path of ["/practice", "/account"]) {
    const { p, auth } = await fixture(390, false);
    await p.goto(base + path);
    if (path !== "/account")
      await p.getByRole("link", { name: "Sign in again" }).click();
    await verifyForm(p);
    await evidence(p, "expired-bootstrap" + path.replace("/", "-"));
    assert.equal(await read(p), null);
    assert.equal(await read(p, null), null);
    auth.delay = Promise.withResolvers();
    const pending = login(p);
    await p.getByText("Connecting…").waitFor();
    for (const name of ["Retry", "Return to guest mode"])
      assert.ok(
        await p.getByRole("button", { name, exact: true }).isDisabled(),
      );
    auth.delay.resolve();
    await pending;
    assert.equal(auth.log.includes("logout"), false);
    await p.context().close();
    console.log(
      path,
      "stale startup, verified form without guest access or logout PASS",
    );
  }
  {
    const { p, auth } = await fixture(1440);
    await p.goto(base + "/account");
    await ready(p);
    await saved(p);
    auth.unavailable = true;
    await click(p, "Sync now");
    await p
      .locator("main .warning")
      .filter({ hasText: "Sync failed" })
      .waitFor();
    assert.equal(await action(p).count(), 0);
    auth.unavailable = false;
    await click(p, "Retry sync");
    await saved(p);
    auth.active = null;
    await click(p, "Sync now");
    await action(p).waitFor();
    auth.delay = Promise.withResolvers();
    const pending = login(p);
    await p.getByText("Connecting…").waitFor();
    await action(p, "nav").click();
    await verifyForm(p);
    assert.ok(
      await p
        .getByRole("button", { name: "Sign in", exact: true })
        .isDisabled(),
    );
    auth.delay.resolve();
    await pending;
    assert.equal(auth.log.filter((x) => x === "login").length, 1);
    await p.context().close();
    console.log("Network retry distinct from expiry and slow login guard PASS");
  }
  assert.deepEqual(faults, []);
} finally {
  await browser.close();
}
