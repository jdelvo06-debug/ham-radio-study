import test from "node:test";
import assert from "node:assert/strict";
import { course, modules } from "../app/course";
import {
  questions,
  bank,
  fresh,
  schema,
  draw,
  score,
  passed,
  record,
  day,
  streak,
  ohms,
  wave,
  signal,
  finish,
  expired,
  practiceIds,
  clockText,
} from "../app/model";
test("one distinct lesson for every pool group", () => {
  assert.equal(course.length, 35);
  assert.deepEqual(
    [...new Set(questions.map((q) => q.id.slice(0, 3)))],
    course.map((g) => g.id),
  );
  assert.equal(new Set(course.map((g) => g.example)).size, 35);
  for (const g of course) {
    assert.ok(
      modules[g.id.slice(0, 2)] &&
        g.first.length > 120 &&
        g.second.length > 120 &&
        g.example.length > 90 &&
        g.flow.length >= 3,
    );
  }
});
test("randomized group coverage and score boundaries", () => {
  for (let n = 0; n < 500; n++) {
    const d = draw(0)!;
    assert.equal(d.ids.length, 35);
    assert.equal(new Set(d.ids.map((id) => id.slice(0, 3))).size, 35);
  }
  const d = draw(1)!;
  assert.ok(!expired(d, d.end - 1) && expired(d, d.end));
  for (const n of [0, 25, 26, 35]) {
    d.answers = Object.fromEntries(
      d.ids.slice(0, n).map((id) => [id, bank[id].correctAnswer]),
    );
    assert.equal(score(d), n);
    assert.equal(passed(d), n >= 26);
  }
  const done = finish({ ...fresh(), draft: d });
  assert.equal(done.history.length, 1);
  assert.equal(done.draft, null);
  assert.ok(schema.safeParse(done).success);
});
test("reject malformed and mobile progress", () => {
  const d = draw(30)!,
    s = fresh();
  for (const bad of [
    {},
    null,
    { ...s, version: 2 },
    { ...s, marks: ["bad"] },
    { ...s, done: ["T0Z"] },
    { ...s, dates: ["2026-02-31"] },
    { ...s, draft: { ...d, ids: d.ids.map(() => d.ids[0]) } },
    { ...s, draft: { ...d, answers: { bad: "A" } } },
    { ...s, draft: { ...d, pos: 35 } },
    { ...s, draft: { ...d, end: -1 } },
    { ...s, stats: { T1A01: { tries: -1 } } },
  ])
    assert.equal(schema.safeParse(bad).success, false);
  assert.deepEqual(
    schema.parse(JSON.parse(JSON.stringify({ ...s, draft: d }))),
    { ...s, draft: d },
  );
});
test("review intervals and consecutive dates", () => {
  let s = record(fresh(), "T1A01", false);
  assert.equal(s.stats.T1A01.level, 0);
  s = record(s, "T1A01", true);
  assert.equal(s.stats.T1A01.level, 1);
  assert.ok(s.stats.T1A01.due > Date.now());
  assert.equal(streak([day(-2), day(-1), day()]), 3);
  assert.equal(streak([day(-3)]), 0);
});
test("lab calculations", () => {
  assert.deepEqual(ohms(12, 6), [2, 24]);
  assert.equal(wave(150)[0], 2);
  assert.equal(wave(100)[1], 4.68);
  assert.ok(signal(146520) > signal(146555));
});
test("a blank timed exam counts against score without marking unseen questions or creating a streak", () => {
  const result = finish({ ...fresh(), draft: draw(1)! });
  assert.equal(score(result.history[0]), 0);
  assert.deepEqual(result.stats, {});
  assert.deepEqual(result.dates, []);
});
test("validates all question IDs, rejects inconsistent feedback and timers", () => {
  const s = fresh(),
    d = draw(30)!;
  for (const q of questions) {
    const quiz = {
      ids: [q.id],
      pos: 0,
      mode: "Practice",
      right: 1,
      pick: q.correctAnswer,
      flipped: false,
    };
    assert.equal(schema.safeParse({ ...s, quiz }).success, true);
    assert.equal(
      schema.safeParse({ ...s, quiz: { ...quiz, right: 0 } }).success,
      false,
    );
  }
  const later = { ...d, start: d.start + 360000, end: d.end + 360000 };
  assert.ok(expired(later));
  assert.ok(schema.safeParse({ ...s, history: [later], draft: later }).success);
  assert.equal(
    schema.safeParse({
      ...s,
      stats: {
        T1A01: {
          tries: Number.MAX_SAFE_INTEGER,
          wins: 0,
          level: 0,
          due: 0,
          ok: false,
        },
      },
    }).success,
    false,
  );
  assert.equal(schema.safeParse({ ...s, mhz: 1.5 }).success, false);
});
test("narrow migration of early web v1 leaves original intact and rejects corrupt, mixed or native files", () => {
  const early: Record<string, unknown> = {
    ...fresh(),
    checks: { T1A: "B", T9B: "D" },
  };
  delete early.labOrigin;
  delete early.offset;
  const upgraded = schema.parse(early);
  assert.equal(upgraded.labOrigin, null);
  assert.equal(upgraded.offset, 0);
  assert.deepEqual(upgraded.checks, { T1A01: "B", T9B01: "D" });
  assert.deepEqual(early.checks, { T1A: "B", T9B: "D" });
  for (const changes of [
    { checks: { T1A: "Z" } },
    { checks: { T1A: "A", T1A01: "C" } },
    { checks: { T0Z: "A" } },
    { checks: [] },
    { pool: "native" },
    { version: 2 },
    { offset: -3 },
    { labOrigin: null },
  ])
    assert.equal(schema.safeParse({ ...early, ...changes }).success, false);
});
test("early success preserves due date and level while misses reset", () => {
  let s = record(fresh(), "T1A01", true);
  const first = s.stats.T1A01.due;
  for (let n = 0; n < 6; n++) s = record(s, "T1A01", true);
  assert.equal(s.stats.T1A01.level, 1);
  assert.equal(s.stats.T1A01.due, first);
  assert.equal(s.stats.T1A01.wins, 7);
  s = record(s, "T1A01", false);
  assert.equal(s.stats.T1A01.level, 0);
});
test("weakest lessons are ranked within the selected scope before unseen", () => {
  const s = record(
    record(record(fresh(), "T1A01", false), "T1B01", false),
    "T1B02",
    false,
  );
  assert.deepEqual(
    practiceIds(s, "T1", true, true),
    questions
      .filter((q) => q.id.startsWith("T1B") && !s.stats[q.id])
      .map((q) => q.id),
  );
  assert.equal(practiceIds(s, "T2", true, true).length, 0);
  const d = draw(30)!;
  assert.equal(clockText(d, d.start - 999), "30:00");
  assert.equal(clockText(d, d.start + 1000), "29:59");
  assert.equal(clockText(d, d.end + 1), "00:00");
});
