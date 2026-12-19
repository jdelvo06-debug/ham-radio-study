import { ready, click } from "./navigation.mjs";
import { chromium } from "playwright";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const data = JSON.parse(
  readFileSync(new URL("../app/questions.json", import.meta.url)),
);
const b = await chromium.launch({ channel: "chrome" });
try {
  const p = await b.newPage({ viewport: { width: 390, height: 844 } });
  p.setDefaultTimeout(4000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("dialog", (d) => d.accept());
  await p.goto(process.env.PREVIEW || "http://127.0.0.1:3187");
  await ready(p);
  await click(p, "Start course");
  for (const g of [...new Set(data.map((q) => q.id.slice(0, 3)))]) {
    await p.waitForURL("**/course/" + g);
    const lesson = data.filter((q) => q.id.startsWith(g));
    const drawings = p.locator(
      g === "T6C" ? ".schematics figure" : "article > figure",
    );
    assert.equal(await drawings.count(), g === "T6C" ? 3 : 1);
    const drawing = drawings.first();
    assert.equal(await drawing.count(), 1, g);
    await drawing.scrollIntoViewIfNeeded();
    assert.equal(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      true,
      g,
    );
    if (process.env.EVIDENCE)
      await drawing.screenshot({
        path: process.env.EVIDENCE + "/Diagram-" + g + ".png",
      });
    await drawing.getByRole("button", { name: /Enlarge/ }).click();
    await p.locator("dialog[open]").waitFor();
    await p.keyboard.press("Escape");
    const lab = p
      .getByRole("link", { name: /^Try / })
      .filter({ has: p.locator("svg") });
    assert.ok(
      await lab.evaluate(
        (b) =>
          getComputedStyle(b).borderTopWidth !== "0px" &&
          getComputedStyle(b).justifyContent === "center",
      ),
    );
    const content = await p.locator("article").textContent();
    for (const q of lesson) assert.ok(content.includes(q.question), q.id);
    await p.locator("button.option").first().click();
    await p.locator("button.option").first().click();
    await p
      .getByText(g === "T0C" ? "Finish course" : "Complete & continue")
      .click();
  }
  const state = () =>
    p.evaluate(() =>
      JSON.parse(localStorage.getItem("study-buddy.web.tech.1")),
    );
  assert.equal((await state()).done.length, 35);
  assert.equal(Object.keys((await state()).checks).length, 70);
  await p.getByText("Menu").click();
  await p.locator("nav").getByText("Flashcards", { exact: true }).click();
  await p.getByText("Practice 409 questions").click();
  const ids = (await state()).quiz.ids;
  assert.equal(new Set(ids).size, 409);
  let figures = 0;
  for (const id of ids) {
    const q = data.find((x) => x.id === id);
    const prompt = p.locator(".prompt");
    const actual = await prompt.evaluate((e) => [
      e.querySelector("h2").textContent,
      ...Array.from(e.querySelectorAll(".option span"), (v) => v.textContent),
    ]);
    assert.deepEqual(actual, [q.question, ...q.options]);
    if (q.figure) {
      figures++;
      await p.locator(".fig img").evaluate((im) => im.decode());
      await p.locator(".fig").click();
      await p.locator("dialog[open] img").evaluate((im) => im.decode());
      await p.keyboard.press("Escape");
      await p.locator("summary").click();
      if (process.env.EVIDENCE)
        await p.screenshot({
          path: process.env.EVIDENCE + "/Figure-" + id + ".png",
        });
    }
    await p
      .locator("button.option")
      .nth("ABCD".indexOf(q.correctAnswer))
      .evaluate((e) => e.click());
    assert.equal(await p.locator(".feedback p").textContent(), q.explanation);
    assert.equal(await p.locator(".right b").textContent(), q.correctAnswer);
    await p.locator("main button.primary").evaluate((e) => e.click());
  }
  assert.equal(figures, 12);
  const end = await state();
  assert.equal(Object.keys(end.stats).length, 409);
  assert.equal(end.quiz, null);
  assert.deepEqual(errors, []);
  console.log(
    "Chrome 390 px PASS 35 illustrated lessons, 35 zoom dialogs, 70 checks, 409 questions, 1636 options, 409 keys and explanations, 12 zoomable figure references, session completion",
  );
} finally {
  await b.close();
}
