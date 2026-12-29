import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { createServer } from "node:http";
import { chromium } from "playwright";
import { AxeBuilder } from "@axe-core/playwright";
import { click, ready } from "./navigation.mjs";
const base = process.env.PREVIEW || "http://127.0.0.1:3190",
  dir = process.env.EVIDENCE;
assert.match(base, /^http:\/\/127\.0\.0\.1:\d+$/);
const guest = "study-buddy.web.tech.1";
const browser = await chromium.launch({ channel: "chrome" });
const errors = [];
function watch(p) {
  p.setDefaultTimeout(8000);
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (/Content Security Policy|hydration failed/i.test(m.text()))
      errors.push(m.text());
  });
}
async function open(p, path, origin = base) {
  await p.goto(origin + path);
  await ready(p);
}
async function check(p, name) {
  await p.evaluate(() => document.fonts.ready);
  assert.equal(
    await p.evaluate(() => document.documentElement.scrollWidth > innerWidth),
    false,
    name,
  );
  if (dir)
    await p.screenshot({
      path: dir + "/study-" + name + ".png",
      fullPage: true,
    });
  const { violations } = await new AxeBuilder({ page: p }).analyze();
  assert.deepEqual(
    violations.map((v) => [v.id, v.nodes[0].target, v.nodes[0].failureSummary]),
    [],
    name,
  );
}
const state = (p, k = guest) =>
  p.evaluate((key) => JSON.parse(localStorage.getItem(key)), k);
async function install(p) {
  assert.deepEqual(await p.evaluate(() => caches.keys()), []);
  await click(p, "Download offline course");
  await p.getByText(/Saved on this device/).waitFor();
  const keys = await p.evaluate(async () => {
    const a = [];
    for (const k of await caches.keys())
      for (const r of await (await caches.open(k)).keys())
        a.push(new URL(r.url).pathname);
    return a.sort();
  });
  assert.deepEqual(keys, [
    "/study-pack/app.js",
    "/study-pack/current",
    "/study-pack/icon-192.png",
    "/study-pack/icon-512.png",
    "/study-pack/style.css",
    "/t1.jpg",
    "/t2.jpg",
    "/t3.jpg",
  ]);
}
async function nav(p, name) {
  if (await p.locator(".menu").isVisible()) await click(p, "Menu");
  await p.locator("nav").getByRole("link", { name, exact: true }).click();
}
async function setRange(p, name, n) {
  const control = p.getByRole("slider", { name });
  await control.focus();
  await control.evaluate((el, v) => {
    Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      "value",
    ).set.call(el, v);
    el.dispatchEvent(new Event("input", { bubbles: true }));
  }, n);
}
async function labs(p, width) {
  for (const lab of ["repeater", "antenna", "swr", "multipath"]) {
    await open(p, "/labs/" + lab);
    await check(p, lab + width);
    await p.getByRole("button", { name: "Free play" }).press("Enter");
    assert.equal(await p.locator(".mission").count(), 0);
    await click(p, "Guided challenge");
    if (lab === "repeater") {
      await p.getByLabel("Receive frequency").selectOption("145310");
      await click(p, "Next challenge");
      await p.getByLabel("Transmit offset").selectOption("-600");
      await p.getByLabel("Access tone").selectOption("100");
    } else {
      const [name, a, b] =
        lab === "antenna"
          ? [/Wire bearing/, 150, 60]
          : lab === "swr"
            ? [/Load resistance/, 50, 100]
            : [/Receiver position/, 1, 7.6];
      const control = p.getByRole("slider", { name });
      const initial = await control.inputValue();
      await control.press("ArrowRight");
      assert.notEqual(await control.inputValue(), initial);
      await setRange(p, name, a);
      if (lab === "multipath") {
        await p.locator(".power").filter({ hasText: "1.68% power" }).waitFor();
        await p.locator("output").filter({ hasText: "1.68% power" }).waitFor();
        if (dir)
          await p.screenshot({
            path: dir + "/fade-" + width + ".png",
            fullPage: true,
          });
      }
      await click(p, "Next challenge");
      await setRange(p, name, b);
      if (lab === "multipath") {
        await p.locator(".power").filter({ hasText: "98.31% power" }).waitFor();
        await p.locator("output").filter({ hasText: "98.31% power" }).waitFor();
        if (dir)
          await p.screenshot({
            path: dir + "/peak-" + width + ".png",
            fullPage: true,
          });
      }
    }
    await p.getByText(/Both complete/).waitFor();
    await click(p, "Reset lab");
  }
}
async function mobile(width) {
  const c = await browser.newContext({
    viewport: { width, height: 860 },
    reducedMotion: "reduce",
    colorScheme: "light",
  });
  let p = await c.newPage();
  watch(p);
  await open(p, "/settings");
  const color = () =>
    p.evaluate(() => getComputedStyle(document.body).backgroundColor);
  const light = await color();
  await p.emulateMedia({ colorScheme: "dark" });
  assert.notEqual(await color(), light);
  await p.getByLabel("Appearance").selectOption("light");
  assert.equal(await color(), light);
  await p
    .getByLabel("Appearance")
    .selectOption(width === 1440 ? "dark" : "light");
  await p.reload();
  await ready(p);
  assert.equal(
    await p.getByLabel("Appearance").inputValue(),
    width === 1440 ? "dark" : "light",
  );
  await check(p, "appearance" + width);
  await open(p, "/course/T6D");
  const wave = p.locator('.chart .equipment path[d^="M94 112"]').first();
  const bounds = await wave.evaluate((el) => {
    const { x, y, width, height } = el.getBBox();
    return [x, y, x + width, y + height];
  });
  assert.deepEqual(bounds, [94, 64.5, 254, 112]);
  await check(p, "rectifier" + width);
  await labs(p, width);
  await open(p, "/course/T6C");
  await check(p, "schematic" + width);
  await p.getByText("Enlarge diagram").press("Enter");
  await p.locator("dialog[open] .zoom").focus();
  await p.keyboard.press("ArrowRight");
  await p.keyboard.press("Escape");
  await open(p, "/");
  await check(p, "plan" + width);
  await click(p, "Daily practice · 5");
  await p.locator(".option").first().click();
  assert.equal((await state(p)).quiz.ids.length, 5);
  await open(p, "/settings");
  await install(p);
  await c.setOffline(true);
  await nav(p, "Course");
  await p.getByRole("heading", { name: "Technician course" }).waitFor();
  await p.close();
  p = await c.newPage();
  watch(p);
  await open(p, "/course/T6C");
  await p.getByText(/Downloaded guest session/).waitFor();
  await p.locator(".schematics .fig img").first().scrollIntoViewIfNeeded();
  await p.waitForFunction(
    () => document.querySelector(".schematics img").naturalWidth > 0,
  );
  assert.equal((await state(p)).quiz.ids.length, 5);
  await p.locator(".option").first().click();
  assert.ok((await state(p)).checks.T6C01);
  await check(p, "offline" + width);
  await click(p, "Complete & continue");
  await p.waitForURL("**/course/T6D");
  for (const path of [
    "/labs",
    "/labs/ohms-law",
    "/labs/wavelength",
    "/labs/circuit-explorer",
    "/labs/repeater",
    "/labs/antenna",
    "/labs/swr",
    "/labs/multipath",
    "/cram/questions",
    "/practice/session",
  ]) {
    await open(p, path);
    assert.ok(await p.locator("main h1").count(), path);
  }
  await p.locator(".option").first().waitFor();
  await open(p, "/practice");
  await click(p, "Flashcards · 409");
  await click(p, "Replace session");
  await click(p, "Reveal answer");
  await click(p, "I knew it");
  await open(p, "/exam");
  await p.getByLabel("Practice timer").selectOption("30");
  await click(p, "Start exam");
  await p.locator(".option").first().click();
  const draft = (await state(p)).draft;
  assert.equal(draft.end - draft.start, 1800000);
  assert.equal(Object.keys(draft.answers).length, 1);
  await p.reload();
  await ready(p);
  assert.deepEqual((await state(p)).draft, draft);
  const forbidden = await c.newPage();
  for (const path of [
    "/account",
    "/auth/callback",
    "/api/count",
    "/api/account",
    "/course/T1A?x=1",
    "/bad-path",
  ])
    await assert.rejects(forbidden.goto(base + path, { timeout: 3000 }));
  await forbidden.close();
  await c.setOffline(false);
  await click(p, "Return to online site");
  await p.waitForFunction(() => !document.documentElement.dataset.downloaded);
  await ready(p);
  assert.deepEqual((await state(p)).draft, draft);
  await open(p, "/settings");
  await click(p, "Remove download");
  await p.getByText("No download on this device.").waitFor();
  assert.deepEqual(await p.evaluate(() => caches.keys()), []);
  assert.deepEqual((await state(p)).draft, draft);
  await c.close();
  console.log(
    width,
    "themes, axe, keyboard, 8 labs, challenges, plan, warm + cold offline, figures, quiz, cards, timed draft, private exclusions, reconnect and removal PASS",
  );
}
async function signed(origin = base, outage) {
  const c = await browser.newContext();
  let scope = "b".repeat(64);
  const key = guest + "." + scope;
  let remote = { revision: 0, data: null };
  await c.addCookies([
    { name: "study-active", value: "1", httpOnly: true, url: origin },
  ]);
  await c.route("**/api/account", (r) => {
    if (outage?.down) return r.abort();
    const { action, snapshot, scope: s } = r.request().postDataJSON();
    if (action === "session") return r.fulfill({ json: { scope } });
    assert.equal(s, scope);
    if (action === "pull") return r.fulfill({ json: remote });
    assert.equal(action, "push");
    remote = { revision: remote.revision + 1, data: snapshot };
    return r.fulfill({ json: remote });
  });
  const p = await c.newPage();
  watch(p);
  await open(p, "/settings", origin);
  await install(p);
  if (outage) await open(p, "/", origin);
  await p.locator("nav .status").filter({ hasText: "Saved" }).waitFor();
  if (outage) {
    await p.evaluate(() => {
      window.verifiedTab = true;
    });
    outage.down = true;
    await assert.rejects(fetch(origin + "/"));
    assert.equal(await p.evaluate(() => navigator.onLine), true);
  } else await c.setOffline(true);
  if (!outage) await nav(p, "Dashboard");
  await click(p, "Daily practice · 5");
  if (outage) {
    await p.waitForURL("**/practice/session");
    await ready(p);
    assert.equal(
      await p.evaluate(() => window.verifiedTab),
      true,
      "Signed-in document replaced",
    );
  }
  await p.locator(".option").first().click();
  if (outage) {
    await p.getByRole("button", { name: "Retry sync" }).waitFor();
    assert.equal(await p.evaluate(() => window.verifiedTab), true);
    assert.equal(remote.data, null);
    assert.ok(
      await p
        .getByRole("button", { name: "Return to online site" })
        .isDisabled(),
    );
    await p.getByText(/Keep this tab open for automatic retry/).waitFor();
    if (dir)
      await p.screenshot({ path: dir + "/silent-outage.png", fullPage: true });
  }
  const save = await state(p, key);
  assert.ok(save.state.quiz.pick);
  assert.equal(await state(p), null);
  const cold = await c.newPage();
  watch(cold);
  await open(cold, "/", origin);
  await cold.getByText(/Downloaded guest session/).waitFor();
  assert.equal((await state(cold)).quiz, null);
  assert.deepEqual(await state(cold, key), save);
  await cold.close();
  if (outage) {
    outage.down = false;
    // No online event. The normal background retry must drain the queue.
    await p
      .locator("nav .status")
      .filter({ hasText: "Saved" })
      .waitFor({ timeout: 22000 });
  } else await c.setOffline(false);
  await p.locator("nav .status").filter({ hasText: "Saved" }).waitFor();
  assert.deepEqual(remote.data.quiz, save.state.quiz);
  assert.deepEqual(remote.data.stats, save.state.stats);
  if (outage) {
    assert.ok(
      await p
        .getByRole("button", { name: "Return to online site" })
        .isEnabled(),
    );
    const first = await state(p, key);
    assert.deepEqual(first.base.quiz, save.state.quiz);
    if (dir)
      await p.screenshot({
        path: dir + "/silent-recovered.png",
        fullPage: true,
      });
    scope = "a".repeat(64);
    remote = { revision: 0, data: null };
    await open(p, "/practice/session", origin);
    await p.locator("nav .status").filter({ hasText: "Saved" }).waitFor();
    assert.equal((await state(p, guest + "." + scope)).state.quiz, null);
    assert.equal((await state(p)).quiz, null);
    assert.deepEqual(await state(p, key), first);
    assert.equal(await p.locator(".option").count(), 0);
    console.log(
      "Real transport outage with navigator.onLine=true, unchanged document, automatic retry and second user isolation PASS",
    );
  }
  await c.close();
  console.log(
    "Verified account queues a quiz, cold guest isolation, reconnect sync PASS",
  );
}
// A separate loopback origin simulates successive releases and a partial update.
async function verifyFigures(p, origin, version) {
  const c = p.context();
  await c.setOffline(true);
  await open(p, "/", origin);
  await p.getByText(/Downloaded guest session/).waitFor();
  await c.setOffline(false);
  await nav(p, "Course");
  const responses = [1, 2, 3].map((i) =>
    p.waitForResponse(origin + "/t" + i + ".jpg"),
  );
  await p.locator("main a[href='/course/T6C']").click();
  for (const img of await p.locator(".schematics img").all()) {
    if (await img.isVisible()) await img.scrollIntoViewIfNeeded();
  }
  const digest = (bytes) => createHash("sha256").update(bytes).digest("hex");
  for (const [i, res] of (await Promise.all(responses)).entries()) {
    assert.ok(res.fromServiceWorker());
    const hash = digest(await res.body());
    assert.equal(hash, digest(readFileSync("public/t" + (i + 1) + ".jpg")));
    console.log(version, "T" + (i + 1), hash);
  }
  assert.equal(
    await p.evaluate(() => document.documentElement.dataset.downloaded),
    "true",
  );
  if (dir)
    await p.screenshot({
      path: dir + "/figures-" + version + ".png",
      fullPage: true,
    });
  await nav(p, "Settings");
  await p
    .getByText("Saved on this device · " + version, { exact: false })
    .waitFor();
}
async function updates() {
  const outage = { down: false };
  let substitutions = 0;
  let version = "build-one",
    fault = false;
  const proxy = createServer(async (req, res) => {
    if (
      req.method !== "GET" ||
      !req.url.startsWith("/") ||
      req.url.startsWith("//")
    )
      return res.writeHead(403).end();
    if (outage.down) return res.destroy();
    const r = await fetch(base + req.url, {
      redirect: "error",
      headers: req.headers.cookie ? { cookie: "study-active=1" } : {},
    });
    let data = Buffer.from(await r.arrayBuffer());
    if (req.url === "/study-sw.js")
      data = Buffer.from(
        data
          .toString()
          .replace(/"version":"[a-f0-9]+"/, '"version":"' + version + '"'),
      );
    const fail = req.url === "/t2.jpg" ? fault : false;
    if (fault === "swap" && req.url === "/t3.jpg") {
      substitutions++;
      data = readFileSync("public/t1.jpg");
    }
    if (fail === "content") data = Buffer.from("changed");
    res.writeHead(fail === "server" ? 500 : r.status, {
      "content-type":
        fail === "mime"
          ? "text/html"
          : r.headers.get("content-type") || "text/plain",
      "cache-control":
        fail === "private"
          ? "private, no-store"
          : r.headers.get("cache-control") || "no-store",
    });
    res.end(data);
  });
  await new Promise((resolve) => proxy.listen(0, "127.0.0.1", resolve));
  try {
    const p = await browser.newPage();
    watch(p);
    const origin = "http://127.0.0.1:" + proxy.address().port;
    await open(p, "/settings", origin);
    await install(p);
    fault = "swap";
    await click(p, "Refresh download");
    await p.getByText(/Couldn’t verify/).waitFor();
    assert.equal(substitutions, 1);
    await verifyFigures(p, origin, "build-one");
    assert.equal(substitutions, 1);
    fault = false;
    await p.getByText(/Saved on this device · build-one/).waitFor();
    version = "build-two";
    await click(p, "Check for updates");
    for (fault of ["server", "private", "mime", "content"]) {
      await click(p, "Download update");
      await p.getByText(/Couldn’t verify/).waitFor();
      assert.equal(
        await p.evaluate(
          async () =>
            (await (await caches.match("/study-pack/current")).json()).version,
        ),
        "build-one",
      );
    }
    fault = false;
    await click(p, "Download update");
    await p.getByText(/Saved on this device · build-two/).waitFor();
    fault = "swap";
    await verifyFigures(p, origin, "build-two");
    assert.equal(substitutions, 1);
    fault = false;
    await p.context().close();
    await signed(origin, outage);
    console.log(
      "Update check, failed download retained old version, explicit update, cold reopen PASS",
    );
  } finally {
    proxy.closeAllConnections();
    proxy.close();
  }
}
async function returningLearner() {
  const c = await browser.newContext({
    viewport: { width: 1440, height: 950 },
    colorScheme: "dark",
  });
  const p = await c.newPage();
  watch(p);
  await p.addInitScript(() => {
    window.played = 0;
    const start = OscillatorNode.prototype.start;
    OscillatorNode.prototype.start = function (...args) {
      window.played++;
      return start.apply(this, args);
    };
  });
  await open(p, "/labs");
  assert.equal(await p.evaluate(() => window.played), 0);
  await click(p, /Listen once/);
  assert.equal(await p.evaluate(() => window.played), 1);
  await p.getByRole("slider", { name: /Squelch/ }).press("End");
  await p.getByText(/Squelch closed/).waitFor();
  const pool = JSON.parse(
    readFileSync(new URL("../app/questions.json", import.meta.url)),
  );
  const answers = pool.filter((q) => q.id.endsWith("01"));
  const exam = {
    ids: answers.map((q) => q.id),
    answers: Object.fromEntries(
      answers.slice(0, 28).map((q) => [q.id, q.correctAnswer]),
    ),
    pos: 34,
    start: Date.now() - 180000,
    end: 0,
  };
  await p.evaluate(
    ([key, exam]) => {
      const s = JSON.parse(localStorage.getItem(key));
      s.done = ["T1A", "T1B", "T2A"];
      const miss = { wins: 0, tries: 1, ok: false, level: 0, due: 1 };
      s.stats = {
        T9B01: miss,
        T9B02: miss,
        T1A01: { wins: 1, tries: 1, ok: true, level: 1, due: 1 },
      };
      s.history = [exam];
      localStorage.setItem(key, JSON.stringify(s));
    },
    [guest, exam],
  );
  await open(p, "/");
  await p.getByText(/Focus on T9B/).waitFor();
  await p.getByText(/28\/35 .*latest first/).waitFor();
  await check(p, "history1440");
  await click(p, "Daily practice · 5");
  await p.locator("button.option").first().waitFor();
  const set = (await state(p)).quiz.ids;
  assert.ok(["T9B01", "T9B02", "T1A01"].every((id) => set.includes(id)));
  await c.close();
  console.log(
    "Opt-in oscillator, squelch, two misses, due recall, 28/35 history and focus set PASS",
  );
}
try {
  await returningLearner();
  await updates();
  await signed();
  for (const width of [1440, 390, 320]) await mobile(width);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
