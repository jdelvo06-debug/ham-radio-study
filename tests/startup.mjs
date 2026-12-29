import assert from "node:assert/strict";
import { createServer } from "node:http";
import { chromium } from "playwright";
import { AxeBuilder } from "@axe-core/playwright";
import { click, ready } from "./navigation.mjs";

const base = process.env.PREVIEW || "http://127.0.0.1:3190",
  dir = process.env.EVIDENCE;
assert.match(base, /^http:\/\/127\.0\.0\.1:\d+$/);
const guest = "study-buddy.web.tech.1",
  scope = "d".repeat(64),
  key = guest + "." + scope;
const browser = await chromium.launch({ channel: "chrome" });
const get = (p, k) => p.evaluate((k) => JSON.parse(localStorage.getItem(k)), k);
async function race(mode, marker, width) {
  const hold = Promise.withResolvers();
  let armed = false,
    down = false,
    chunk,
    remote = { revision: 0, data: null };
  // Drop connections at the origin, including service worker requests.
  // Identify the delayed script by contents so a new build hash still exercises it.
  const proxy = createServer(async (req, res) => {
    if (down) return res.destroy();
    if (
      req.method !== "GET" ||
      !req.url.startsWith("/") ||
      req.url.startsWith("//")
    )
      return res.writeHead(403).end();
    const r = await fetch(base + req.url, {
      redirect: "error",
      headers: req.headers.cookie ? { cookie: "study-active=1" } : {},
    });
    const bytes = Buffer.from(await r.arrayBuffer());
    if (armed && !chunk && req.url.endsWith(".js") && bytes.includes(marker)) {
      chunk = req.url;
      await hold.promise;
      if (down) return res.destroy();
      if (mode === "failed")
        return res.writeHead(503, { "Cache-Control": "no-store" }).end();
    }
    const headers = {};
    for (const name of [
      "content-type",
      "content-security-policy",
      "cache-control",
      "x-content-type-options",
    ])
      if (r.headers.has(name)) headers[name] = r.headers.get(name);
    res.writeHead(r.status, headers).end(bytes);
  });
  await new Promise((resolve) => proxy.listen(0, "127.0.0.1", resolve));
  const origin = "http://127.0.0.1:" + proxy.address().port;
  const c = await browser.newContext({ viewport: { width, height: 900 } });
  c.setDefaultTimeout(8000);
  try {
    await c.addCookies([
      { name: "study-active", value: "1", httpOnly: true, url: origin },
    ]);
    await c.route("**/api/account", (r) => {
      if (down) return r.abort();
      const {
        action,
        scope: id,
        snapshot,
        expected,
      } = r.request().postDataJSON();
      if (action === "session") return r.fulfill({ json: { scope } });
      assert.equal(id, scope);
      if (action === "push") {
        assert.equal(expected, remote.revision);
        remote = { revision: remote.revision + 1, data: snapshot };
      } else assert.equal(action, "pull");
      return r.fulfill({ json: remote });
    });
    const setup = await c.newPage();
    await setup.goto(origin + "/settings");
    await ready(setup);
    await click(setup, "Download offline course");
    await setup.getByText(/Saved on this device/).waitFor();
    await setup.close();
    armed = true;
    const p = await c.newPage();
    if (mode === "status")
      await p.addInitScript(() => {
        const send = ServiceWorker.prototype.postMessage;
        ServiceWorker.prototype.postMessage = function (...args) {
          if (args[0] !== "status") return send.apply(this, args);
          window.releaseStatus = () => send.apply(this, args);
        };
      });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    const shot = async (name) => {
      if (dir)
        await p.screenshot({
          path: dir + "/" + mode + "-" + name + ".png",
          fullPage: true,
        });
    };
    await p.goto(origin + "/", { waitUntil: "domcontentloaded" });
    await ready(p);
    const saved = p.locator("nav .status").filter({ hasText: "Saved" });
    await saved.waitFor({ state: "attached" });
    if (mode === "status") {
      await p.waitForFunction(() => !!window.releaseStatus);
      assert.equal(chunk, undefined);
      console.log("Worker status held past account Saved");
    } else {
      assert.ok(chunk, marker);
      console.log(mode, chunk, "held until account Saved");
    }
    await p.evaluate(() => {
      window.verifiedDocument = true;
    });
    const sameTab = async () => {
      assert.equal(
        await p.evaluate(() => window.verifiedDocument),
        true,
        "Verified document replaced",
      );
      assert.equal(await get(p, guest), null, "Unexpected guest save");
      assert.equal(await p.locator("[data-downloaded]").count(), 0);
    };
    const waiting = mode === "delayed" || mode === "status";
    if (!waiting) {
      down = mode === "outage";
      if (down) await assert.rejects(fetch(origin + "/"));
      assert.ok(await p.evaluate(() => navigator.onLine));
      const rejected = down
        ? p.waitForEvent("requestfailed", (r) => r.url() === origin + chunk)
        : p.waitForResponse(
            (r) => r.url() === origin + chunk && r.status() === 503,
          );
      hold.resolve();
      await rejected;
    }
    const session = mode !== "failed";
    if (session) await click(p, "Daily practice · 5");
    else {
      if (await p.locator(".menu").isVisible()) await click(p, "Menu");
      await p.locator("nav a[href='/course']").press("Enter");
    }
    await p.waitForURL(session ? "**/practice/session" : "**/course");
    await ready(p);
    const initial = (await get(p, key)).state.quiz;
    if (session) assert.equal(initial.ids.length, 5);
    if (!(await p.evaluate(() => window.verifiedDocument))) {
      console.log(
        "Account quiz",
        initial?.ids,
        "Guest created",
        !!(await get(p, guest)),
        "Missing session",
        await p.getByText(/No matching session/).count(),
      );
      await shot("replaced");
    }
    await sameTab();
    if (waiting) {
      await p.getByText(/Opening study pages/).waitFor();
      await shot("pending");
      if (mode === "status") await p.evaluate(() => window.releaseStatus());
      hold.resolve();
    } else {
      const retry = p.getByRole("button", { name: "Retry study pages" });
      await retry.waitFor();
      await p
        .getByRole("alert")
        .filter({ hasText: /study pages/i })
        .waitFor();
      await shot("retry");
      assert.deepEqual(
        (await new AxeBuilder({ page: p }).analyze()).violations.map(
          (v) => v.id,
        ),
        [],
      );
      if (down) {
        const again = p.waitForEvent(
          "requestfailed",
          (r) => r.url() === origin + chunk,
        );
        await retry.press("Enter");
        await again;
        await retry.waitFor();
        await sameTab();
        await p.locator("nav a[href='/course']").click();
        await p.waitForURL("**/course");
        await retry.waitFor();
        await p.goBack();
        await p.waitForURL("**/practice/session");
        await retry.waitFor();
        await sameTab();
        assert.equal(remote.data, null);
        assert.deepEqual((await get(p, key)).state.quiz, initial);
        down = false;
      }
      await retry.press("Enter");
    }
    if (session) {
      await p.locator(".option").first().waitFor();
      assert.deepEqual((await get(p, key)).state.quiz, initial);
      await p.getByText(new RegExp(initial.ids[0])).first().waitFor();
      await p.locator(".option").first().click();
      const quiz = (await get(p, key)).state.quiz;
      assert.equal(quiz.pick, "A");
      assert.deepEqual(quiz.ids, initial.ids);
      await saved.waitFor({ state: "attached" });
      assert.deepEqual(remote.data.quiz, quiz);
      assert.deepEqual(remote.data.stats, (await get(p, key)).state.stats);
      await shot("resumed");
      if (await p.locator(".menu").isVisible()) await click(p, "Menu");
      await p.locator("nav a[href='/course']").click();
    }
    await p.locator("main a[href='/course/T2B']").click();
    await p.locator(".option").first().click();
    await saved.waitFor({ state: "attached" });
    await sameTab();
    const copy = await get(p, key);
    assert.ok(copy.state.checks.T2B01);
    assert.deepEqual(remote.data.checks, copy.state.checks);
    assert.deepEqual(remote.data.quiz, copy.state.quiz);
    assert.deepEqual(copy.base, remote.data);
    assert.deepEqual(errors, []);
    console.log(
      mode,
      "account document retained, guest untouched, exact sync including T2B01 PASS",
    );
  } finally {
    hold.resolve();
    await c.close();
    proxy.closeAllConnections();
    proxy.close();
  }
}
try {
  await race("outage", "images.loaderFile detected", 1440);
  await race("failed", "Connect to open this page", 390);
  await race("delayed", "Connect to open this page", 390);
  await race("status", "Connect to open this page", 320);
} finally {
  await browser.close();
}
