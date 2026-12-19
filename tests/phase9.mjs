import { ready, click } from "./navigation.mjs";
import { chromium } from "playwright";
import { AxeBuilder } from "@axe-core/playwright";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const pool = JSON.parse(
  readFileSync(new URL("../app/questions.json", import.meta.url)),
);
const url = process.env.PREVIEW || "http://127.0.0.1:3187",
  key = "study-buddy.web.tech.1",
  dir = process.env.EVIDENCE;
const errors = [];
const browser = await chromium.launch({ channel: "chrome" });
const state = (p) =>
  p.evaluate((k) => JSON.parse(localStorage.getItem(k)), key);
const load = async (p, data) => {
  await p.evaluate(
    ([k, d]) => localStorage.setItem(k, JSON.stringify(d)),
    [key, data],
  );
  const route = {
    Dashboard: "/",
    Exam: "/exam",
    Settings: "/settings",
    Lesson: "/course/" + data.lesson,
    Study:
      data.quiz?.mode === "Flashcards"
        ? "/practice/flashcards"
        : "/practice/session",
    Practice: "/practice",
    "Radio Lab": "/labs/ohms-law",
    "Cram sheet": "/cram",
  }[data.page];
  assert.ok(route, data.page);
  await p.goto(url + route);
  await ready(p);
  assert.equal(await p.locator(".warning[role=alert]").count(), 0);
};
const upload = async (p, d) =>
  p.locator("[type=file]").setInputFiles({
    name: "test.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(d)),
  });
const draft = {
  start: Date.now(),
  end: 0,
  answers: {},
  pos: 0,
  ids: [...new Set(pool.map((q) => q.id.slice(0, 3)))].map((g) =>
    g === "T6C" ? "T6C02" : g + "01",
  ),
};
draft.pos = draft.ids.indexOf("T6C02");
try {
  for (const width of [1440, 390]) {
    const context = await browser.newContext({
      viewport: { width, height: 870 },
      isMobile: width === 390,
      hasTouch: width === 390,
    });
    const p = await context.newPage();
    p.setDefaultTimeout(4800);
    p.on("pageerror", (e) => errors.push(e.message));
    await p.goto(url);
    await ready(p);
    const initial = await state(p);
    const snap = async (name) => {
      await p.evaluate(() => document.fonts.ready);
      if (dir) await p.screenshot({ path: dir + "/" + name + width + ".png" });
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
      for (const v of violations) {
        console.log(name, v.id, v.nodes[0].target, v.nodes[0].failureSummary);
        errors.push(name + v.id);
      }
      assert.ok(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        name + width,
      );
    };
    const button = (name) => click(p, name);
    await load(p, { ...initial, page: "Exam", draft });
    await p.locator(".fig").focus();
    await p.keyboard.press("Enter");
    await p.waitForSelector(".zoom.fit:focus");
    await snap("ExamFit");
    await p.keyboard.press("Shift+Tab");
    await p.keyboard.press("Enter");
    await p.waitForSelector(".magnified:focus");
    const compare = await p
      .locator(".magnified")
      .evaluate((e) => [e.scrollLeft, e.scrollTop]);
    await p.keyboard.press("ArrowDown");
    await p.keyboard.press("ArrowRight");
    await p.waitForFunction(([x, y]) => {
      const r = document.querySelector(".magnified");
      return r.scrollLeft > x && r.scrollTop > y;
    }, compare);
    await snap("ExamZoom");
    await p.keyboard.press("Escape");
    await p.waitForSelector(".fig:focus");
    if (width === 390)
      for (const [n, id] of ["T6C02", "T6C06", "T6C10"].entries()) {
        const ids = draft.ids.map((x) => (x === "T6C02" ? id : x));
        await load(p, { ...initial, page: "Exam", draft: { ...draft, ids } });
        await p.locator(".fig").press("Enter");
        await p.waitForSelector(".fit:focus");
        await p.keyboard.press("Shift+Tab");
        await p.keyboard.press("Enter");
        const pane = p.locator(".magnified:focus");
        await pane.waitFor();
        const [x, y] = await pane.evaluate((e) => [
          e.scrollLeft / (e.scrollWidth - e.clientWidth),
          e.scrollTop / (e.scrollHeight - e.clientHeight),
        ]);
        assert.ok(Math.abs(x - 0.5) < 0.002 && Math.abs(y - 0.5) < 0.002);
        await snap("CenteredT" + (n + 1));
        for (const [key, axis, end] of [
          ["ArrowLeft", "x", false],
          ["ArrowUp", "y", false],
          ["ArrowRight", "x", true],
          ["ArrowDown", "y", true],
        ]) {
          for (let i = 0; i < 100; i++) {
            await p.keyboard.press(key, { delay: 20 });
            const reached = await pane.evaluate(
              (r, [axis, end]) => {
                const pos = axis === "x" ? r.scrollLeft : r.scrollTop;
                const max =
                  axis === "x"
                    ? r.scrollWidth - r.clientWidth
                    : r.scrollHeight - r.clientHeight;
                return Math.abs(pos - (end ? max : 0)) < 1;
              },
              [axis, end],
            );
            if (reached) break;
          }
          console.log(
            id,
            key,
            await pane.evaluate((e) => [
              e.scrollLeft,
              e.scrollTop,
              e.scrollWidth - e.clientWidth,
              e.scrollHeight - e.clientHeight,
            ]),
          );
          await p.waitForFunction(
            ([axis, end]) => {
              const r = document.querySelector(".magnified");
              const fraction =
                axis === "x"
                  ? r.scrollLeft / (r.scrollWidth - r.clientWidth)
                  : r.scrollTop / (r.scrollHeight - r.clientHeight);
              return Math.abs(fraction - Number(end)) < 0.001;
            },
            [axis, end],
          );
        }
        await p.keyboard.press("Shift+Tab");
        await p.keyboard.press("Enter");
        await p.waitForSelector(".fit:focus");
        assert.ok(
          await p
            .locator(".fit")
            .evaluate((r) => !r.scrollLeft && !r.scrollTop),
        );
        await p.keyboard.press("Escape");
        await p.waitForSelector(".fig:focus");
        console.log(
          id,
          "phone zoom centered, four keyboard edges, reset and focus PASS",
        );
      }
    await button("Submit exam");
    await snap("Submission");
    await button("Confirm submission");
    await p.waitForSelector("h1:focus");
    assert.equal(await p.locator(".scores dd").count(), 10);
    assert.equal(await p.locator(".blank").count(), 35);
    await snap("TopicScores");
    await load(p, { ...initial, page: "Lesson", lesson: "T0C" });
    await button("Enlarge diagram");
    await snap("DutyCycle");
    await p.keyboard.press("Escape");
    await load(p, { ...initial, page: "Lesson", lesson: "T6C" });
    await p.locator(".schematics").scrollIntoViewIfNeeded();
    await snap("Schematics");
    await load(p, { ...initial, page: "Settings" });
    assert.equal(
      await p
        .getByText("Export backup")
        .evaluate((b) => getComputedStyle(b).justifyContent),
      "center",
    );
    await button("Reset all progress");
    await snap("ConfirmReset");
    await button("Cancel");
    const expired = { ...draft, start: 1, end: 60001, answers: { T6C02: "A" } };
    await upload(p, { ...initial, draft: expired, history: [draft] });
    await button("Confirm restore");
    await p.waitForSelector("h1:focus");
    assert.equal((await state(p)).history.length, 2);
    assert.deepEqual((await state(p)).history[1], draft);
    await p.reload();
    await ready(p);
    assert.equal((await state(p)).history.length, 2);
    await load(p, { ...initial, page: "Exam", minutes: 30 });
    await button("Start exam");
    assert.match(await p.getByRole("timer").innerText(), /^(30:00|29:59)$/);
    await button("Ham Radio Study Buddy");
    await p.getByText(/Resume exam · \d\d:\d\d left/).waitFor();
    const quiz = {
      ids: ["T1A02"],
      pos: 0,
      right: 0,
      mode: "Flashcards",
      pick: null,
      flipped: true,
    };
    await load(p, { ...initial, quiz, draft });
    await p.getByText("Resume Flashcards").waitFor();
    for (const page of ["Study", "Settings", "Exam", "Lesson"]) {
      const timed = { ...draft, end: draft.start + 1800000 };
      await load(p, { ...initial, page, draft: timed, history: [draft], quiz });
      if (page === "Study" || page === "Exam")
        await p.locator(".prompt").waitFor();
      if (page === "Settings") await button("Reset all progress");
      if (page === "Exam") await button("Discard draft");
      await p.evaluate(
        ([page, end]) => {
          Date.now = () => end;
          const label = {
            Study: "I knew it",
            Settings: "Confirm reset",
            Exam: "Confirm discard",
          }[page];
          const b = label
            ? [...document.querySelectorAll("button")].find(
                (b) => b.textContent.trim() === label,
              )
            : document.querySelector("button.option");
          b.click();
        },
        [page, timed.end],
      );
      await p.waitForSelector("h1:focus");
      const data = await state(p);
      assert.deepEqual(data.history, [timed, draft]);
      assert.equal(data.draft, null);
      assert.equal(await p.locator("dialog[open]").count(), 0);
      if (page === "Study") {
        assert.equal(data.quiz, null);
        assert.ok(data.stats.T1A02.ok);
      }
      if (page === "Lesson") assert.ok(data.checks.T1A01);
    }
    await load(p, { ...initial, page: "Practice" });
    const size = p.getByRole("combobox", { name: "Set size" });
    for (const n of ["10", "25", "35", "All"]) {
      await size.selectOption(n);
      await p
        .getByText("Practice " + (n === "All" ? 409 : n) + " questions")
        .waitFor();
    }
    await size.selectOption("Custom");
    await p.getByLabel("Question count").fill("0");
    assert.ok(await p.getByText("Practice 0 questions").isDisabled());
    await p.getByLabel("Question count").fill("1");
    await snap("PracticeBuilder");
    await button("Practice 1 question");
    const id = (await state(p)).quiz.ids[0];
    await p
      .locator(".option")
      .nth(pool.find((q) => q.id === id).correctAnswer === "A" ? 1 : 0)
      .click();
    await p.reload();
    await button("Finish practice");
    await p.getByText("Missed · " + id).waitFor();
    await snap("SessionSummary");
    await p.getByLabel("Weakest lessons").check();
    await p.getByLabel("Unseen only").check();
    await button(/^Practice \d+ questions/);
    const ids = (await state(p)).quiz.ids;
    assert.ok(
      ids.length && ids.every((x) => x !== id && x.startsWith(id.slice(0, 3))),
    );
    await load(p, { ...initial, page: "Radio Lab", lab: 1 });
    const presets = p.getByRole("combobox", { name: "Exam examples" });
    for (const [n, result] of [
      ["0", "30.000 Ω"],
      ["3", "1.500 A"],
      ["4", "2.000 A"],
      ["5", "10.000 A"],
      ["6", "1.000 V"],
    ]) {
      await presets.selectOption(n);
      assert.ok((await p.locator("output").textContent()).includes(result));
    }
    await snap("Ohms");
    await p.getByLabel("Current (A)").fill("0");
    assert.equal(await p.locator("input[aria-invalid=true]").count(), 1);
    await button("Wavelength");
    await p.getByRole("textbox").fill("146.52");
    await p.getByText(/19.2 in/).waitFor();
    await snap("Antenna");
    await load(p, { ...initial, page: "Cram sheet" });
    await button("Band privileges");
    assert.match(await p.locator("main").textContent(), /150 miles/);
    assert.match(await p.locator("main").textContent(), /241.2 km/);
    await snap("Privileges");
    await button("Glossary");
    const search = p.getByRole("searchbox");
    for (const term of "CTCSS DCS DTMF DMR RIT AGC SWR PEP ERP ARES RACES QRM QRN QSY WSJT-X APRS IRLP EchoLink".split(
      " ",
    )) {
      await search.fill(term.toLowerCase());
      await p.locator("article h3").filter({ hasText: term }).first().waitFor();
    }
    await snap("Glossary");
    await button("Question index");
    await search.fill("ohmmeter");
    await p.locator("summary").filter({ hasText: "T7D05" }).click();
    await search.fill("t7d05");
    await p.getByText(/known test current/).waitFor();
    await snap("QuestionSearch");
    await button("Open lesson T7D");
    await p.waitForURL("**/course/T7D");
    await p.getByText(/T7D .*LESSON/).waitFor();
    await p.locator("article button.option").first().click();
    assert.equal((await state(p)).lesson, "T7D");
    await load(p, {
      ...initial,
      page: "Study",
      quiz: {
        ids: ["T1A01", "T1A02", "T1A03"],
        pos: 1,
        right: 0,
        pick: null,
        mode: "Practice",
        flipped: false,
      },
    });
    for (const id of ["T1A02", "T1A03"]) {
      await p
        .locator("button.option")
        .nth(pool.find((q) => q.id === id).correctAnswer === "A" ? 1 : 0)
        .click();
      await button(id === "T1A02" ? "Next question" : "Finish practice");
    }
    await p.getByText("Missed · T1A02, T1A03").waitFor();
    await p.getByText(/1 earlier miss/).waitFor();
    await load(p, { ...initial, large: true });
    await snap("Larger");
    await context.close();
    console.log(
      width,
      "keyboard two-axis exam pan and return, axe, restore, deadline collisions, filters, labs and references PASS",
    );
  }
  const p = await browser.newPage();
  await p.goto(url);
  await ready(p);
  await p.evaluate(() => document.fonts.ready);
  for (const width of [320, 390, 801, 1051, 1080, 1230, 1440]) {
    await p.setViewportSize({ width, height: 900 });
    const check = await p.evaluate(() => {
      const size = () =>
        parseFloat(getComputedStyle(document.querySelector("h1")).fontSize);
      document.documentElement.style.fontSize = "100%";
      const base = size();
      document.documentElement.style.fontSize = "200%";
      const brand = document
        .querySelector(".brand span")
        .getBoundingClientRect();
      return [
        size() / base,
        brand.top,
        brand.bottom,
        document.querySelector("header").getBoundingClientRect().bottom,
        document.documentElement.scrollWidth,
      ];
    });
    console.log("200%", width, check);
    assert.ok(
      check[0] >= 1.99 &&
        check[1] >= 0 &&
        check[2] <= check[3] &&
        check[4] <= width,
    );
  }
  // Simulate a future release in this test context only. Never modify the real bundle.
  const synthetic = await browser.newPage();
  synthetic.setDefaultTimeout(5000);
  await synthetic.route("**/chunks/**/*.js", async (route) => {
    const response = await route.fetch();
    const body = (await response.text()).replace(
      /"id":"T1A\d\d"/g,
      '$&,"withdrawn":true',
    );
    await route.fulfill({ response, body });
  });
  await synthetic.goto(url);
  await ready(synthetic);
  const base = await state(synthetic);
  const old = {
    ...base,
    page: "Exam",
    draft,
    history: [draft],
    checks: { T1A01: "A" },
    marks: ["T1A01"],
    quiz: {
      ids: ["T1A01"],
      pos: 0,
      pick: null,
      flipped: false,
      right: 0,
      mode: "Practice",
    },
  };
  await load(synthetic, old);
  await synthetic.getByText(/Group T1A has no active/).waitFor();
  assert.ok(await synthetic.getByText("Start exam").isDisabled());
  await click(synthetic, "Settings");
  const exported = synthetic.waitForEvent("download");
  await click(synthetic, "Export backup");
  const archived = JSON.parse(readFileSync(await (await exported).path()));
  assert.deepEqual(archived.archivedExams, [draft]);
  assert.deepEqual(archived.history, [draft]);
  assert.equal(archived.draft, null);
  assert.equal(archived.archivedSessions.length, 1);
  assert.equal(archived.quiz, null);
  await upload(synthetic, {
    ...old,
    labOrigin: undefined,
    checks: { T1A: "A" },
  });
  await click(synthetic, "Confirm restore");
  assert.deepEqual(await state(synthetic), archived);
  await click(synthetic, "Dashboard");
  await synthetic
    .getByText("0 / " + pool.filter((q) => !q.id.startsWith("T1A")).length)
    .waitFor();
  await click(synthetic, /Retry · 0/);
  await synthetic.waitForURL("**/exam/results");
  assert.equal(await synthetic.locator(".scores dd").count(), 10);
  await click(synthetic, /Practice these 34/);
  assert.ok(!(await state(synthetic)).quiz.ids.includes("T1A01"));
  console.log(
    "Synthetic whole-group withdrawal in isolated Chrome, both v1 formats, blocked start, history and active remediation PASS",
  );
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
