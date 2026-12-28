import { chromium } from "playwright";
import { AxeBuilder } from "@axe-core/playwright";
import assert from "node:assert/strict";
import { ready } from "./navigation.mjs";
const base = process.env.PREVIEW || "http://127.0.0.1:3187";
const destinations = [
  ["Drone Wire", "https://dronewire.org/"],
  [
    "Monthly support on Patreon",
    "https://www.patreon.com/cw/drone_wire/membership",
  ],
  ["One-time tip on Stripe", "https://buy.stripe.com/3cI7sN96vbQef1ydIA3AY00"],
];
const browser = await chromium.launch({ channel: "chrome" });
try {
  for (const width of [1440, 820, 390, 320]) {
    const context = await browser.newContext({
      viewport: { width, height: 820 },
    });
    const page = await context.newPage();
    const requests = [];
    page.on("request", (r) => {
      if (/patreon\.com|stripe\.com/.test(r.url())) requests.push(r.url());
    });
    await page.goto(base);
    await ready(page);
    await page.keyboard.press("Tab");
    await page.keyboard.press("Enter");
    await page.locator("main:focus").waitFor({ timeout: 3000 });
    const footer = page.locator("footer");
    await footer.getByRole("link", { name: "Deletion" }).focus();
    for (const [name, url] of destinations) {
      await page.keyboard.press("Tab");
      const a = footer.getByRole("link", { name, exact: true });
      assert.equal(await a.getAttribute("href"), url);
      assert.equal(await a.getAttribute("target"), "_blank");
      assert.equal(await a.getAttribute("rel"), "noopener noreferrer");
      assert.ok(
        await a.evaluate(
          (el) =>
            el.matches(":focus-visible") &&
            el.getBoundingClientRect().height >= 44,
        ),
      );
    }
    await footer.scrollIntoViewIfNeeded();
    assert.equal(
      await page.evaluate(
        () => document.documentElement.scrollWidth > innerWidth,
      ),
      false,
    );
    assert.deepEqual(requests, []);
    assert.deepEqual(
      (await new AxeBuilder({ page }).analyze()).violations.map((v) => v.id),
      [],
    );
    if (process.env.EVIDENCE)
      await footer.screenshot({
        path: process.env.EVIDENCE + "/Support-" + width + ".png",
      });
    console.log(
      width,
      "PASS skip link, keyboard focus, destinations, axe, layout and no payment requests",
    );
    await context.close();
  }
} finally {
  await browser.close();
}
