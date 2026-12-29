import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { chromium } from "playwright";
import { AxeBuilder } from "@axe-core/playwright";
import { ready, click } from "./navigation.mjs";

const base = process.env.PREVIEW || "http://127.0.0.1:3187",
  key = "study-buddy.web.tech.1",
  dir = process.env.EVIDENCE;
const read = (file) =>
  JSON.parse(readFileSync(new URL("../app/" + file, import.meta.url)));
const { course } = read("catalog.json"),
  pool = read("questions.json");
const urls = [
  "/",
  "/course",
  ...course.map((g) => "/course/" + g.id),
  "/practice",
  "/practice/session",
  "/practice/flashcards",
  "/exam",
  "/exam/results",
  "/labs",
  "/labs/ohms-law",
  "/labs/wavelength",
  "/labs/circuit-explorer",
  "/labs/repeater",
  "/labs/antenna",
  "/labs/swr",
  "/labs/multipath",
  "/cram",
  "/cram/bands",
  "/cram/glossary",
  "/cram/questions",
  "/resources",
  "/settings",
  "/contact",
  "/terms",
  "/privacy",
  "/account",
  "/deletion",
];
const missing = [
  "/course/T1Z",
  "/course/invalid",
  "/course/t1b",
  "/course/T1B/deeper",
  "/bad-path",
  "/labs/unknown",
  "/cram/missing",
];
const nonces = new Set(),
  titles = new Set();
for (const path of [...urls, ...missing, "/"]) {
  const response = await fetch(base + path);
  const h = response.headers;
  assert.equal(response.status, missing.includes(path) ? 404 : 200, path);
  assert.equal(h.get("x-powered-by"), null);
  assert.equal(h.get("strict-transport-security"), null);
  assert.equal(h.get("x-frame-options"), "DENY");
  assert.equal(h.get("x-content-type-options"), "nosniff");
  assert.equal(h.get("referrer-policy"), "strict-origin-when-cross-origin");
  assert.match(h.get("permissions-policy"), /microphone=\(\)/);
  assert.match(h.get("cache-control"), /no-store/);
  const csp = h.get("content-security-policy");
  assert.match(csp, /frame-ancestors 'none'/);
  const scripts = csp.match(/script-src ([^;]+)/)[1];
  assert.doesNotMatch(scripts, /unsafe-|https?:/);
  const nonce = scripts.match(/'nonce-([^']+)'/)[1];
  assert.ok(!nonces.has(nonce));
  nonces.add(nonce);
  const html = await response.text();
  for (const [script] of html.matchAll(/<script\b[^>]*>/g))
    assert.ok(script.includes('nonce="' + nonce + '"'), script);
  const type =
    path === "/" ? "WebSite" :
    path === "/course" ? "Course" :
    path.startsWith("/course/") && !missing.includes(path) ? "LearningResource" : null;
  const data = [...html.matchAll(/<script[^>]+type="application\/ld\+json"[^>]*>(.*?)<\/script>/g)];
  assert.equal(data.length, type ? 1 : 0, path);
  if (type) {
    const document = JSON.parse(data[0][1]);
    assert.equal(document["@type"], type);
    assert.equal(document.url, "https://hamradiostudy.org" + path);
  }
  const visible = html.replace(/<script\b[^>]*>[\s\S]*?<\/script>/g, "");
  assert.match(visible, /<html lang="en"/);
  assert.match(visible, /<main\b/);
  assert.match(visible, /<h1\b/, path);
  assert.match(visible, /href="\/course"/);
  const title = visible.match(/<title>(.*?)<\/title>/)[1];
  assert.match(title, /Ham Radio Study Buddy/);
  if (path === "/") assert.match(title, /US Technician/);
  if (missing.includes(path)) assert.match(visible, /Off frequency/);
  else titles.add(title);
  if (path.startsWith("/course/") && !missing.includes(path)) {
    const group = path.slice(-3);
    assert.match(visible, /Worked example/);
    assert.ok(visible.includes(group + "01"));
    assert.ok(
      !html.includes(group === "T1A" ? pool.at(-1).question : pool[0].question),
    );
  }
}
assert.equal(titles.size, urls.length);
console.log(
  urls.length,
  "distinct public titles, readable HTML, all 35 lessons,",
  missing.length,
  "branded SSR 404s and",
  nonces.size,
  "fresh nonces PASS",
);
const browser = await chromium.launch({ channel: "chrome" });
const errors = [];
const state = (p) =>
  p.evaluate((k) => JSON.parse(localStorage.getItem(k)), key);
const open = async (p, path) => {
  await p.goto(base + path);
  await ready(p);
};
const checks = async (p, label) => {
  await p.evaluate(() => document.fonts.ready);
  assert.ok(
    await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
    label,
  );
  if (dir) await p.screenshot({ path: dir + "/" + label + ".png" });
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
    label,
  );
};
function track(p) {
  p.setDefaultTimeout(6000);
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (m.type() === "error" && !m.text().includes("404 (Not Found)"))
      errors.push(m.text());
  });
  p.on("request", (r) => {
    if (!r.url().startsWith(base + "/") && !r.url().startsWith("blob:"))
      errors.push(r.url());
  });
}
try {
  for (const path of [
    "/",
    "/course/T1B",
    "/practice",
    "/exam",
    "/cram/glossary",
  ]) {
    const p = await browser.newPage();
    track(p);
    const all = [];
    p.on("response", (r) => {
      if (r.request().resourceType() === "script") all.push(r);
    });
    await open(p, path);
    await p.waitForLoadState("networkidle");
    const sizes = await p.evaluate(() =>
      performance
        .getEntriesByType("resource")
        .filter((r) => r.name.includes(".js"))
        .map((r) => [
          new URL(r.name).pathname,
          r.decodedBodySize,
          r.encodedBodySize,
        ]),
    );
    const decoded = sizes.reduce((a, x) => a + x[1], 0),
      encoded = sizes.reduce((a, x) => a + x[2], 0);
    console.log(
      path,
      decoded,
      "decoded JS,",
      encoded,
      "encoded JS bytes",
      JSON.stringify(sizes),
    );
    assert.ok(decoded > 0 && decoded < 750000);
    for (const r of all) {
      const js = await r.text();
      assert.ok(
        !js.includes(pool[0].question) && !js.includes(pool.at(-1).question),
      );
      assert.ok(!js.includes("M14 133Q230 70"));
    }
    if (path === "/") {
      const mutations = await p.evaluate(async () => {
        let count = 0;
        const observer = new MutationObserver((m) => (count += m.length));
        observer.observe(document.querySelector("main"), {
          attributes: true,
          subtree: true,
          childList: true,
          characterData: true,
        });
        await new Promise((r) => setTimeout(r, 3200));
        observer.disconnect();
        return count;
      });
      console.log("3.2 second idle dashboard mutations", mutations);
      assert.equal(mutations, 0);
    }
    await p.close();
  }
  for (const width of [1440, 390, 320]) {
    const screen = await browser.newContext({
      viewport: { width, height: 860 },
      isMobile: width < 500,
      hasTouch: width < 500,
    });
    const p = await screen.newPage();
    track(p);
    await open(p, "/course");
    const link = p.locator('main a[href="/course/T1B"]');
    await link.focus();
    await p.keyboard.press("Enter");
    await p.waitForURL("**/course/T1B");
    await p.waitForSelector("main:focus");
    await checks(p, "DirectLesson" + width);
    const lab = p.getByRole("link", { name: "Try Wavelength" });
    await lab.scrollIntoViewIfNeeded();
    await p.waitForFunction(() => scrollY > 100);
    const y = await p.evaluate(() => scrollY);
    await click(p, "Try Wavelength");
    await p.waitForSelector("main:focus");
    await p.goBack();
    await p.waitForURL("**/course/T1B");
    await p.waitForFunction((y) => Math.abs(y - scrollY) < 30, y);
    await p.goForward();
    await p.waitForURL("**/labs/wavelength");
    await p.reload();
    await ready(p);
    assert.equal(await p.locator("main h2").first().innerText(), "Wavelength");
    await p.getByRole("link", { name: "Return to T1B" }).waitFor();
    for (const path of ["/", "/labs", "/cram", "/settings", "/course/T1B"]) {
      await open(p, path);
      const buttons = p.locator(
        path === "/settings"
          ? "main button"
          : path === "/course/T1B"
            ? "article section a.route"
            : "main .actions a.route",
      );
      const padding = await buttons
        .first()
        .evaluate((b) => parseFloat(getComputedStyle(b).paddingLeft));
      assert.ok(
        padding >= (path === "/" && width < 500 ? 10 : 16),
        path + " " + width + " " + padding,
      );
      assert.ok(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
    }
    for (const [path, query, group] of [
      ["/cram/questions", "T7D05", "T7D"],
      ["/cram/glossary", "DMR", "T2B"],
    ]) {
      await open(p, path);
      const saved = await state(p);
      const search = p.getByRole("searchbox");
      await search.fill(query);
      if (group === "T7D")
        await p.locator("summary").filter({ hasText: query }).click();
      await click(p, "Open lesson " + group);
      assert.equal(p.url(), base + "/course/" + group);
      await p.goBack();
      await p.waitForURL(base + path);
      assert.equal(await search.inputValue(), query);
      if (group === "T7D")
        assert.match(
          await p.locator("details[open] summary").innerText(),
          /T7D05/,
        );
      else
        assert.match(await p.locator("article h3").first().innerText(), /DMR/);
      assert.deepEqual(await state(p), saved);
      await p.goForward();
      await p.waitForURL(base + "/course/" + group);
      await open(p, path);
      assert.equal(await search.inputValue(), "");
    }
    await open(p, "/cram/questions");
    await click(p, "Show more questions");
    const row = p.locator("details.review").nth(22);
    await row.locator("summary").click();
    await row.getByRole("link").click();
    await p.waitForURL("**/course/*");
    await p.goBack();
    await p.waitForURL("**/cram/questions");
    assert.equal(await p.locator("details.review").count(), 30);
    assert.ok(await row.evaluate((el) => el.open));
    console.log(
      width,
      "reference Back/Forward, queries, expanded item, show more and fresh visit PASS",
    );
    await open(p, "/practice/session");
    await p.getByText(/No matching session/).waitFor();
    await open(p, "/practice/flashcards");
    await p.getByText(/No matching session/).waitFor();
    await open(p, "/exam/results");
    await p.getByText(/No completed exams/).waitFor();
    await open(p, "/course/T1Z");
    await checks(p, "Missing" + width);
    assert.equal(await p.locator("nav [aria-current]").count(), 0);
    await click(p, "Back to dashboard");
    assert.equal(new URL(p.url()).pathname, "/");
    await p.close();
    console.log(
      width,
      "keyboard, history, offsets, links, empty states, padding, 404 and axe PASS",
    );
  }
  const ctx = await browser.newContext();
  const a = await ctx.newPage();
  track(a);
  await open(a, "/exam");
  await a.locator("select").selectOption("1");
  await click(a, "Start exam");
  await a.locator("button.option").first().click();
  const before = await state(a);
  const b = await ctx.newPage();
  track(b);
  await b.addInitScript((end) => {
    Date.now = () => end + 5000;
  }, before.draft.end);
  await open(b, "/course/T1B");
  await b.waitForTimeout(1250);
  assert.equal(new URL(b.url()).pathname, "/course/T1B");
  await b.evaluate(() => scrollTo(0, 750));
  await b.reload();
  await ready(b);
  await click(b, "Try Wavelength");
  await b.goBack();
  await ready(b);
  await b.close();
  assert.deepEqual(await state(a), before);
  await a.locator("button.option").nth(1).click();
  const updated = await state(a);
  assert.equal(updated.draft.answers[updated.draft.ids[0]], "B");
  await click(a, "Settings");
  await a.locator("input[type=file]").setInputFiles({
    name: "verified-9b.json",
    mimeType: "application/json",
    buffer: Buffer.from(
      JSON.stringify({ ...updated, page: "Lesson", lesson: "T6C" }),
    ),
  });
  await click(a, "Confirm restore");
  await a.getByText(/Backup loaded/).waitFor();
  await open(a, "/course/T1B");
  assert.equal(await a.locator("article h1").innerText(), course[1].title);
  await click(a, /Resume exam ·/);
  await a.locator(".option[aria-pressed=true]").waitFor();
  assert.deepEqual((await state(a)).draft, updated.draft);
  await click(a, "Resources");
  await a.clock.install();
  await a.clock.fastForward(65000);
  await a.waitForURL("**/exam/results");
  assert.deepEqual((await state(a)).history, [updated.draft]);
  await a.reload();
  await ready(a);
  assert.equal((await state(a)).history.length, 1);
  await ctx.close();
  console.log(
    "Second-tab passive lesson, restore, active route resume, expiry and reload PASS",
  );
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
