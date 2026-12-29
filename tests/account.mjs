import assert from "node:assert/strict";
import { chromium } from "playwright";
import { AxeBuilder } from "@axe-core/playwright";
import { ready, click } from "./navigation.mjs";
const base = process.env.PREVIEW || "http://127.0.0.1:3187";
const guest = "study-buddy.web.tech.1",
  scope = "b".repeat(64),
  account = guest + "." + scope;
const browser = await chromium.launch({ channel: "chrome" });
const errors = [];
let remote = { revision: 0, data: null };
const get = (p, k) =>
  p.evaluate((key) => JSON.parse(localStorage.getItem(key)), k);
const saved = (p) =>
  p
    .locator("nav .status")
    .getByText("Saved", { exact: true })
    .or(p.locator("nav .status").filter({ hasText: "Saved" }))
    .first()
    .waitFor({ state: "attached" });
async function device(width) {
  const c = await browser.newContext({
    viewport: { width, height: 840 },
    reducedMotion: "reduce",
  });
  const p = await c.newPage();
  p.setDefaultTimeout(6000);
  p.on("pageerror", (e) => errors.push(e.message));
  await c.route("**/api/account", async (route) => {
    const {
      action,
      scope: s,
      expected,
      snapshot,
    } = route.request().postDataJSON();
    if (action === "session") return route.fulfill({ json: { scope } });
    if (s !== scope) return route.fulfill({ status: 401, json: {} });
    if (action === "pull") return route.fulfill({ json: remote });
    if (action === "push") {
      assert.equal(snapshot.draft, null);
      assert.ok(!snapshot.archivedExams);
      if (remote.revision !== expected)
        return route.fulfill({ status: 409, json: {} });
      remote = { revision: expected + 1, data: snapshot };
      return route.fulfill({ json: { revision: remote.revision } });
    }
    throw Error("Unexpected action");
  });
  await p.goto(base + "/account");
  await ready(p);
  await p.locator("input[type=password]").fill("temporary test input");
  await p.getByRole("button", { name: "Create account" }).press("Enter");
  await p.waitForFunction(() => document.activeElement.tagName === "H2");
  assert.equal(await p.locator("input[type=password]").inputValue(), "");
  await p.keyboard.press("Tab");
  assert.equal(await p.evaluate(() => document.activeElement.type), "email");
  const seed = await get(p, guest);
  await p.evaluate(
    ([key, s]) =>
      localStorage.setItem(key, JSON.stringify({ ...s, done: ["T1B"] })),
    [guest, seed],
  );
  await c.addCookies([
    {
      name: "study-active",
      value: "1",
      url: base,
      httpOnly: true,
      sameSite: "Lax",
    },
  ]);
  await p.reload();
  await ready(p);
  await saved(p);
  assert.equal(
    await p.evaluate(() => document.documentElement.scrollWidth > innerWidth),
    false,
  );
  assert.deepEqual(
    (await new AxeBuilder({ page: p }).analyze()).violations.map((v) => v.id),
    [],
  );
  return p;
}
try {
  for (const width of [320, 390, 1440]) {
    const p = await (await browser.newContext({ viewport: { width, height: 824 } })).newPage();
    for (const path of [
      "/account",
      "/privacy",
      "/deletion",
      "/terms",
      "/contact",
    ]) {
      await p.goto(base + path);
      await ready(p);
      assert.equal(
        await p.evaluate(
          () => document.documentElement.scrollWidth > innerWidth,
        ),
        false,
      );
      assert.deepEqual(
        (await new AxeBuilder({ page: p }).analyze()).violations.map(
          (v) => v.id,
        ),
        [],
        path,
      );
      if (path === "/account" && process.env.EVIDENCE)
        await p.screenshot({
          path: process.env.EVIDENCE + "/account-" + width + ".png",
        });
    }
    await p.close();
  }
  console.log("Guest forms, disclosure pages, desktop and phone axe passed");
  const a = await device(1440);
  assert.deepEqual((await get(a, account)).state.done, []);
  await click(a, "Import guest progress");
  await a.locator("dialog[open] button.danger").click();
  await saved(a);
  assert.deepEqual(remote.data.done, ["T1B"]);
  const b = await device(390);
  assert.deepEqual((await get(b, account)).state.done, ["T1B"]);
  await a.goto(base + "/settings");
  await ready(a);
  await saved(a);
  await a.context().setOffline(true);
  await a.getByRole("checkbox").check();
  await a.waitForFunction(() => document.body.textContent.includes("Offline"));
  assert.equal(remote.data.large, false);
  await a.context().setOffline(false);
  await saved(a);
  assert.equal(remote.data.large, true);
  await click(b, "Sync now");
  await saved(b);
  assert.equal((await get(b, account)).state.large, true);
  await b.goto(base + "/settings");
  await ready(b);
  await saved(b);
  await b.getByRole("checkbox").uncheck();
  await saved(b);
  assert.equal(remote.data.large, false);
  await click(a, "Account");
  await click(a, "Sync now");
  await saved(a);
  assert.equal((await get(a, account)).state.large, false);
  console.log("Both directions of mocked browser sync passed");
  await b.goto(base + "/account");
  await ready(b);
  await saved(b);
  await a.goto(base + "/exam");
  await ready(a);
  await click(a, "Start exam");
  assert.ok((await get(a, account)).state.draft);
  await a.reload();
  await ready(a);
  assert.ok((await get(a, account)).state.draft);
  await click(b, "Sync now");
  await saved(b);
  assert.equal((await get(b, account)).state.draft, null);
  assert.equal(remote.data.draft, null);
  assert.equal((await get(a, guest)).large, false);
  assert.deepEqual(errors, []);
  console.log(
    "Isolated mocked account API, guest separation, import, offline retry, second device and device-only exam passed",
  );
} finally {
  await browser.close();
}
