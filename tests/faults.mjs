import { chromium } from "playwright";
import { AxeBuilder } from "@axe-core/playwright";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { ready, click } from "./navigation.mjs";
const browser = await chromium.launch({ channel: "chrome" });
const key = "study-buddy.web.tech.1",
  url = process.env.PREVIEW || "http://127.0.0.1:3187",
  evidence = process.env.EVIDENCE;
const state = (p) =>
  p.evaluate((k) => JSON.parse(localStorage.getItem(k)), key);
const open = async (p, path) => {
  await p.goto(url + path, { waitUntil: "domcontentloaded" });
  await ready(p);
};
const page = async (width = 1440) => {
  const ctx = await browser.newContext({ viewport: { width, height: 870 } });
  ctx.setDefaultTimeout(5500);
  return ctx.newPage();
};
const start = async (p) => {
  await open(p, "/exam");
  await p.locator("select").selectOption("1");
  await click(p, "Start exam");
  await p.locator("button.option").first().click();
  return (await state(p)).draft;
};
try {
  for (const action of ["reset", "restore"]) {
    const p = await page();
    const draft = await start(p);
    await click(p, "Settings");
    if (action === "reset") await click(p, "Reset all progress");
    else
      await p.locator("input[type=file]").setInputFiles({
        name: "replace.json",
        mimeType: "application/json",
        buffer: Buffer.from(
          JSON.stringify({ ...(await state(p)), draft: null, large: true }),
        ),
      });
    await p.locator("dialog[open]").waitFor();
    const gate = Promise.withResolvers();
    await p.route("**/exam/results*", async (r) => {
      await gate.promise;
      await r.continue();
    });
    await p.evaluate((end) => (Date.now = () => end + 5), draft.end);
    await p.waitForFunction(
      (k) => JSON.parse(localStorage.getItem(k)).history.length === 1,
      key,
    );
    assert.equal(new URL(p.url()).pathname, "/settings");
    await p.locator("dialog[open]").waitFor({ state: "detached" });
    // Replay a late queued click while the next page is still blocked.
    await p.getByText("Confirm " + action).evaluate((el) => el.click());
    assert.deepEqual((await state(p)).history, [draft]);
    gate.resolve();
    await p.waitForURL("**/exam/results");
    await p.waitForSelector("h1:focus");
    await p.context().close();
    console.log("Timer wins before delayed " + action + " confirmation PASS");
  }
  const owner = await page();
  const running = await start(owner);
  const follower = await owner.context().newPage();
  await follower.addInitScript((end) => {
    const offset = end - Date.now() - 2200;
    const real = Date.now;
    Date.now = () => real() + offset;
  }, running.end);
  await open(follower, "/");
  await follower.getByText(/Resume exam ·/).waitFor();
  await follower
    .getByRole("link", { name: "View expired exam" })
    .first()
    .waitFor();
  assert.equal(await follower.getByText(/Resume exam|00:00/).count(), 0);
  assert.deepEqual((await state(owner)).draft, running);
  await owner.locator("button.option").nth(1).click();
  assert.equal((await state(owner)).draft.answers[running.ids[0]], "B");
  await owner.context().close();
  console.log(
    "Passive deadline while waiting for Web Lock, no submission, owner keeps saving PASS",
  );
  const fallback = await page();
  await fallback.addInitScript(() =>
    Object.defineProperty(navigator, "locks", { value: undefined }),
  );
  const draft = await start(fallback);
  await open(fallback, "/");
  await click(fallback, /Resume exam ·/);
  await fallback.locator(".prompt").waitFor();
  await click(fallback, "Resources");
  await fallback.evaluate((end) => (Date.now = () => end + 5), draft.end);
  await fallback.waitForURL("**/exam/results");
  assert.deepEqual((await state(fallback)).history, [draft]);
  await fallback.context().close();
  console.log("Without Web Locks, dashboard resume and expiry PASS");

  const passive = await page();
  const previous = await start(passive);
  await passive.addInitScript((end) => {
    Object.defineProperty(navigator, "locks", { value: undefined });
    Date.now = () => end + 500;
  }, previous.end);
  await open(passive, "/");
  const viewExpired = passive.getByRole("link", { name: "View expired exam" });
  assert.equal(await viewExpired.count(), 3);
  assert.equal(await passive.getByText(/Resume exam|00:00/).count(), 0);
  assert.deepEqual((await state(passive)).draft, previous);
  await viewExpired.first().click();
  await passive.waitForURL("**/exam/results");
  assert.deepEqual((await state(passive)).history, [previous]);
  assert.equal(await passive.locator("button.option").count(), 0);
  await passive.context().close();
  console.log(
    "Without Web Locks, three passive expired links, no write before opening and one unchanged result PASS",
  );

  const damaged = await page();
  await damaged.addInitScript((k) => localStorage.setItem(k, "{damaged"), key);
  await open(damaged, "/exam");
  await damaged.locator("select").selectOption("1");
  await click(damaged, "Start exam");
  await damaged.evaluate(() => {
    const now = Date.now();
    Date.now = () => now + 62000;
  });
  await damaged.waitForURL("**/exam/results");
  await damaged.getByRole("heading", { name: /Keep practicing/ }).waitFor();
  assert.equal(
    await damaged.evaluate((k) => localStorage.getItem(k), key),
    "{damaged",
  );
  await damaged.context().close();
  console.log("Damaged store preserved, timed in-memory grading PASS");
  const a = await page(390);
  await open(a, "/practice");
  await click(a, /Practice 409 questions/);
  await a.locator(".prompt").waitFor();
  const before = await state(a);
  const b = await a.context().newPage();
  await open(b, "/cram/glossary");
  await click(b, "Band privileges");
  await click(b, "Menu");
  await click(b, "Course");
  await click(b, /T7D .*Measure safely/);
  await b.evaluate(() => scrollTo(0, 800));
  await b.close();
  assert.deepEqual(await state(a), before);
  await a.locator("button.option").first().click();
  assert.equal((await state(a)).quiz.pick, "A");
  assert.equal(await a.locator(".warning").count(), 0);
  await a.context().close();
  console.log(
    "Passive phone glossary to bands to Course to lesson during another tab’s practice PASS",
  );

  for (const mode of ["new", "resume", "flashcards"]) {
    const p = await page();
    let existing;
    if (mode === "resume") existing = await start(p);
    if (mode === "flashcards") {
      await open(p, "/practice");
      await click(p, /Flashcards · 409/);
      await p.locator(".prompt").waitFor();
    }
    const gate = Promise.withResolvers(),
      hit = Promise.withResolvers();
    // Intercept the question module by its content, independent of webpack hashes.
    await p.route("**/chunks/**/*.js", async (route) => {
      const response = await route.fetch();
      if ((await response.text()).includes('"question":"') && !hit.seen) {
        hit.seen = true;
        hit.resolve();
        await gate.promise;
        return route.abort();
      }
      return route.fulfill({ response });
    });
    await open(p, mode === "flashcards" ? "/practice/flashcards" : "/exam");
    if (mode === "new") {
      await p.locator("select").selectOption("1");
      await p.getByRole("button", { name: "Start exam" }).click();
    }
    await p.getByText("Opening questions…").waitFor();
    await Promise.race([
      hit.promise,
      new Promise((_, reject) =>
        setTimeout(() => reject(Error("No question chunk intercepted")), 4000),
      ),
    ]);
    await p.evaluate(() => {
      const real = Date.now;
      Date.now = () => real() + 5000;
    });
    if (mode === "new") assert.equal((await state(p)).draft, null);
    if (mode === "flashcards")
      assert.equal(
        await p
          .getByRole("button", { name: /Reveal answer|I knew it|Again/ })
          .count(),
        0,
      );
    if (existing) assert.deepEqual((await state(p)).draft, existing);
    gate.resolve();
    await p.getByText(/Questions couldn’t load/).waitFor();
    const earliest = await p.evaluate(() => Date.now());
    await click(p, "Retry questions");
    await p.locator(".prompt").waitFor();
    const restored = await state(p);
    if (existing) assert.deepEqual(restored.draft, existing);
    if (mode === "new")
      assert.ok(
        restored.draft.start >= earliest &&
          restored.draft.end - restored.draft.start === 60000,
      );
    if (mode === "flashcards") {
      assert.equal(restored.quiz.flipped, false);
      await click(p, "Reveal answer");
      await click(p, "Again");
    }
    await p.context().close();
    console.log(mode, "delayed, failed and retried bank PASS");
  }
  for (const global of [false, true]) {
    const p = await page(global ? 390 : 1440);
    await open(p, "/course");
    const raw = await p.evaluate((k) => localStorage.getItem(k), key);
    // All faults are confined to this isolated browser. No application switches.
    await p.evaluate((global) => {
      const entries = Object.entries,
        map = Array.prototype.map;
      window.undoFault = () => {
        Object.entries = entries;
        Array.prototype.map = map;
      };
      if (global)
        Array.prototype.map = function (...args) {
          if (this[0]?.[0] === "Dashboard" && this[1]?.[0] === "Course")
            throw Error("synthetic private detail");
          return map.apply(this, args);
        };
      else
        Object.entries = function (value) {
          if (value?.T1 === "Rules & licensing" && value.T0 === "Safety")
            throw Error("synthetic private detail");
          return entries(value);
        };
      document.dispatchEvent(new Event("visibilitychange"));
    }, global);
    await p
      .getByRole("heading", { name: "Study station interrupted" })
      .waitFor();
    await p.evaluate(() => window.undoFault());
    assert.ok(
      !(await p.locator("body").innerText()).includes(
        "synthetic private detail",
      ),
    );
    assert.equal(await p.locator("nav").count(), global ? 0 : 1);
    if (evidence)
      await p.screenshot({
        path:
          evidence +
          (global ? "/GlobalRecovery390.png" : "/RouteRecovery1440.png"),
      });
    const { violations } = await new AxeBuilder({ page: p })
      .withTags([
        "wcag2a",
        "wcag2aa",
        "wcag21a",
        "wcag21aa",
        "wcag22aa",
        "best-practice",
      ])
      .analyze();
    assert.deepEqual(
      violations.map((v) => [v.id, v.nodes[0].target]),
      [],
    );
    const download = p.waitForEvent("download");
    await click(p, "Download saved progress");
    assert.equal(readFileSync(await (await download).path(), "utf8"), raw);
    await click(p, "Try again");
    await p.getByRole("heading", { name: "Technician course" }).waitFor();
    await p.context().close();
    console.log(
      global ? "global" : "route",
      "exception, no leak, axe, export and retry PASS",
    );
  }
} finally {
  await browser.close();
}
