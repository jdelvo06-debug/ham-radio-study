import { ready, click as activate, follow } from "./navigation.mjs";
import { chromium } from "playwright";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { AxeBuilder } from "@axe-core/playwright";
const pool = JSON.parse(
  readFileSync(new URL("../app/questions.json", import.meta.url)),
);
const bank = Object.fromEntries(pool.map((q) => [q.id, q]));
const url = process.env.PREVIEW || "http://127.0.0.1:3187";
const path = process.env.EVIDENCE;
const chrome = await chromium.launch({ channel: "chrome" });
const errors = [],
  externals = [];
async function session(width = 1440, init) {
  const context = await chrome.newContext({
    viewport: { width, height: width === 1440 ? 935 : 844 },
    hasTouch: width < 500,
    isMobile: width < 500,
    reducedMotion: "reduce",
  });
  const p = await context.newPage();
  p.setDefaultTimeout(4000);
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("request", (r) => {
    if (!r.url().startsWith(url) && !r.url().startsWith("blob:"))
      externals.push(r.url());
  });
  p.on("dialog", (d) => d.accept());
  if (init) await p.addInitScript(init);
  await p.goto(url);
  await ready(p);
  const state = () =>
    p.evaluate(() =>
      JSON.parse(localStorage.getItem("study-buddy.web.tech.1")),
    );
  const click = (name) => activate(p, name);
  const nav = async (name) => {
    if (width <= 1050) await click("Menu");
    await follow(
      p,
      p
        .locator("nav")
        .getByText(name === "Practice" ? "Flashcards" : name, { exact: true }),
    );
  };
  const reload = async () => {
    await p.reload();
    await ready(p);
    assert.equal(await p.locator("p.warning[role=alert]").count(), 0);
  };
  const snap = async (name) => {
    await p.evaluate(
      () =>
        new Promise((r) =>
          requestAnimationFrame(() => requestAnimationFrame(() => r())),
        ),
    );
    await p.waitForFunction(() =>
      document.title.includes("Ham Radio Study Buddy"),
    );
    const title = await p.title();
    if (name === "Band") assert.match(title, /T1B/);
    if (name === "Circuit") assert.match(title, /Circuit explorer/);
    if (path) await p.screenshot({ path: path + "/" + name + width + ".png" });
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
    for (const v of violations)
      errors.push([name, v.id, v.nodes[0].target, v.nodes[0].failureSummary]);
    assert.ok(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
  };
  return { context, p, state, click, nav, reload, snap };
}
try {
  for (const width of [1440, 390]) {
    const { context, p, state, click, nav, reload, snap } =
      await session(width);
    assert.equal(
      await p
        .locator('footer a[target="_blank"][rel="noopener noreferrer"]')
        .count(),
      3,
    );
    await p.keyboard.press("Tab");
    assert.equal(
      await p.evaluate(() => document.activeElement.textContent),
      "Skip to content",
    );
    if (width === 390) {
      await click("Menu");
      await p.keyboard.press("Tab");
      await p.keyboard.press("Escape");
      assert.ok(
        await p.locator(".menu").evaluate((e) => e === document.activeElement),
      );
    }
    await click("Open Radio Lab");
    await click("Back to dashboard");
    await click("Start course");
    await p.locator("button.option").first().click();
    await p.waitForSelector(".feedback:focus");
    const y = await p.evaluate(() => window.scrollY);
    await reload();
    await p.waitForFunction((y) => Math.abs(scrollY - y) < 20, y);
    assert.equal((await state()).checks.T1A01, "A");
    await click("Try again");
    await p.locator("button.option").nth(2).click();
    await click("Complete & continue");
    await p.waitForURL("**/course/T1B");
    await snap("Band");
    assert.equal((await state()).lesson, "T1B");
    await click(/Try Wavelength/);
    await p.waitForSelector("main:focus");
    await p.getByRole("slider", { name: /Frequency/ }).press("Home");
    await p.getByText("468.00 ft", { exact: false }).first().waitFor();
    await click("Ohm’s law");
    assert.match(await p.locator("output").innerText(), /2.000 A/);
    await p.getByRole("slider", { name: /Resistance/ }).press("End");
    assert.match(await p.locator("output").innerText(), /0.120 A/);
    await p.getByRole("slider", { name: /Voltage/ }).press("End");
    assert.match(await p.locator("output").innerText(), /5.76 W/);
    await click("Circuit explorer");
    for (let i = 0; i < 6; i++) {
      await p.locator("section .actions button").nth(i).click();
      assert.equal((await state()).part, i);
    }
    await snap("Circuit");
    await click("Transceiver");
    await click("+ 5 kHz");
    assert.equal((await state()).freq, 146525);
    await click("− 5 kHz");
    await p.getByLabel("Tune frequency").press("ArrowLeft");
    assert.equal((await state()).freq, 146515);
    await p.getByLabel("Squelch").press("End");
    assert.match(await p.locator("output").innerText(), /Muted/);
    await click("Reset receiver");
    await reload();
    assert.equal((await state()).gate, 28);
    await click("Return to T1B");
    await click("Previous lesson");
    await nav("Practice");
    await p.getByRole("combobox", { name: "Topic" }).selectOption("T6C");
    await click(/Practice 12 questions/);
    await click("Bookmark");
    const id = (await state()).quiz.ids[0];
    await p
      .locator("button.option")
      .nth(bank[id].correctAnswer === "A" ? 1 : 0)
      .click();
    await reload();
    assert.equal((await state()).stats[id].ok, false);
    await snap("PracticeFeedback");
    await click("Pause session");
    await click(/Resume Practice/);
    await click("Next question");
    await nav("Practice");
    await click(/Misses ·/);
    await click("Replace session");
    assert.equal((await state()).quiz.mode, "Misses");
    await nav("Practice");
    await click(/Bookmarks ·/);
    await click("Replace session");
    assert.equal((await state()).quiz.ids[0], id);
    await click("Saved");
    await nav("Practice");
    await click(/Flashcards ·/);
    await click("Replace session");
    await p.waitForURL("**/practice/flashcards");
    await p.locator(".prompt").waitFor();
    assert.equal(await p.locator(".option").count(), 4);
    assert.equal(await p.locator(".feedback").count(), 0);
    await click("Reveal answer");
    await reload();
    await click("Again");
    await click("Reveal answer");
    await click("I knew it");
    await nav("Exam");
    await click("Start exam");
    const d = (await state()).draft;
    assert.equal(new Set(d.ids.map((id) => id.slice(0, 3))).size, 35);
    for (let i = 0; i < 35; i++) {
      const index = "ABCD".indexOf(bank[d.ids[i]].correctAnswer);
      await p
        .locator("button.option")
        .nth(i < 26 ? index : (index + 1) % 4)
        .click();
      assert.equal(await p.locator(".feedback").count(), 0);
      if (i === 5) {
        await reload();
        assert.equal((await state()).draft.pos, i);
        await snap("ExamDraft");
      }
      if (i < 34) await click("Next");
    }
    await click("Previous");
    await click("Question 35 answered");
    await click("Submit exam");
    await click("Confirm submission");
    await p.getByRole("heading", { name: "Passed · 26 / 35" }).waitFor();
    await click("Misses only");
    assert.equal(await p.locator("details.review").count(), 9);
    await p.locator("summary").first().click();
    await snap("Results");
    await click("Revisit lesson");
    await nav("Dashboard");
    await click(/Pass · 26/);
    await click(/Practice these 9/);
    await click("Replace session");
    assert.equal((await state()).quiz.ids.length, 9);
    await nav("Exam");
    await click("Start exam");
    await click("Discard draft");
    await click("Confirm discard");
    assert.equal((await state()).draft, null);
    await nav("Settings");
    await p.locator("[type=checkbox]").check();
    const download = p.waitForEvent("download");
    await click("Export backup");
    const backup = readFileSync(await (await download).path());
    await click("Reset all progress");
    await click("Cancel");
    assert.equal((await state()).history.length, 1);
    await click("Reset all progress");
    await click("Confirm reset");
    assert.deepEqual((await state()).history, []);
    const upload = (buffer) =>
      p.locator("input[type=file]").setInputFiles({
        name: "restore.json",
        mimeType: "application/json",
        buffer,
      });
    for (const invalid of [
      "{",
      '{"version":1}',
      JSON.stringify({ ...JSON.parse(backup), done: ["T8Z"] }),
    ]) {
      await upload(Buffer.from(invalid));
      await p.getByText(/Invalid or incompatible/).waitFor();
      assert.equal((await state()).history.length, 0);
    }
    await upload(backup);
    await click("Confirm restore");
    await p.getByText(/Backup loaded/).waitFor();
    await reload();
    assert.deepEqual(await state(), JSON.parse(backup));
    await nav("Resources");
    assert.equal(await p.locator("a[target=_blank]").count(), 13);
    await context.close();
    console.log(
      width,
      "lessons, keyboard, position, labs, practice, flashcards, exams, history, backup and resources PASS",
    );
  }
  for (const init of [
    () => {
      Storage.prototype.getItem = () => {
        throw Error("blocked");
      };
    },
    () => {
      Storage.prototype.setItem = () => {
        throw Error("full");
      };
    },
    () => localStorage.setItem("study-buddy.web.tech.1", "{broken"),
  ]) {
    const { p, context, click } = await session(390, init);
    await p.locator("p.warning[role=alert]").waitFor();
    await click("Start course");
    await click("Complete & continue");
    if (
      (await p.locator("p.warning[role=alert]").textContent()).includes(
        "damaged",
      )
    )
      assert.equal(
        await p.evaluate(() => localStorage.getItem("study-buddy.web.tech.1")),
        "{broken",
      );
    await context.close();
  }
  console.log("blocked, full and corrupted storage PASS");
  const timer = await session();
  await timer.nav("Exam");
  await timer.p.locator("select").selectOption("1");
  await timer.click("Start exam");
  await timer.p.locator("button.option").first().click();
  await timer.reload();
  await timer.p.clock.install();
  await timer.p.clock.fastForward(62000);
  await timer.p.getByRole("heading", { name: /Keep practicing/ }).waitFor();
  assert.equal(Object.keys((await timer.state()).stats).length, 1);
  await timer.context.close();
  console.log("timed reload and auto grading PASS");
  assert.deepEqual(externals, []);
  assert.deepEqual(errors, []);
} finally {
  await chrome.close();
}
