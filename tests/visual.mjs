import { ready, click, follow } from "./navigation.mjs";
import { chromium } from "playwright";
import { AxeBuilder } from "@axe-core/playwright";
const path = process.env.EVIDENCE;
let failures = 0;
const b = await chromium.launch({ channel: "chrome" });
for (const width of [1440, 390, 320, 1080]) {
  const context = await b.newContext({
    viewport: { width, height: width > 800 ? 960 : 844 },
    reducedMotion: "reduce",
  });
  const p = await context.newPage();
  p.on("pageerror", (e) => console.error(e));
  await p.goto(process.env.PREVIEW || "http://127.0.0.1:3187");
  await ready(p);
  await p.evaluate(() => document.fonts.ready);
  const snap = async (name) => {
    if (path) await p.screenshot({ path: path + "/" + name + width + ".png" });
    const overflow = await p.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    );
    if (overflow) failures++;
    if (overflow) console.log("OVERFLOW", width, name);
    if (width === 1440 || width === 390) {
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
      failures += violations.length;
      console.log(
        width,
        name,
        violations.map((v) => [
          v.id,
          v.nodes.length,
          v.nodes[0].target,
          v.nodes[0].failureSummary,
        ]),
      );
    }
  };
  await snap("Home");
  await click(p, "Start course");
  await snap("Lesson");
  for (const name of [
    "Course",
    "Practice",
    "Exam",
    "Radio Lab",
    "Cram sheet",
    "Resources",
    "Settings",
  ]) {
    if (width <= 1050) await p.getByText("Menu").click();
    await follow(
      p,
      p
        .locator("nav")
        .getByText(name === "Practice" ? "Flashcards" : name, { exact: true }),
    );
    await snap(name.replaceAll(" ", ""));
  }
  await context.close();
}
await b.close();

console.log("Overflow and axe failures", failures);
if (failures) process.exitCode = 1;
