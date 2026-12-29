import test from "node:test";
import assert from "node:assert/strict";
import pool from "../app/questions.json";
import { pool as compact } from "../app/outline";

// This test process gets a private copy of the JSON module. Never write it to disk.
test("synthetic withdrawal keeps both web v1 formats and history while removing affected sessions from grading", async () => {
  const id = "T1A01";
  const row = pool.find((q) => q.id === id)!;
  Object.assign(row, { withdrawn: true });
  Object.assign(
    compact.find((q) => q.id === id)!,
    { withdrawn: true },
  );
  const { bank } = await import("../app/bank");
  const {
    schema,
    fresh,
    draw,
    available,
    questions,
    lessonChecks,
    record,
    seenIds,
    finish,
    practiceIds,
    score,
  } = await import("../app/model");
  const { dailyPlan } = await import("../app/plan");
  assert.ok(!dailyPlan(fresh(), 0).set.includes(id));
  assert.equal(questions.length, 408);
  assert.equal(bank[id].question, row.question);
  assert.equal(available(id), false);
  const current = questions
    .filter((q) => q.id.startsWith("T1A"))
    .map((q) => q.id);
  assert.deepEqual(lessonChecks(current, id), current.slice(0, 2));
  assert.deepEqual(lessonChecks(current, current[0]), current.slice(0, 2));
  const draft = draw(1)!;
  draft.ids[draft.ids.findIndex((x) => x.startsWith("T1A"))] = id;
  draft.answers[id] = row.correctAnswer;
  draft.start = 1;
  draft.end = 60001;
  assert.equal(dailyPlan({ ...fresh(), history: [draft] }, 0).last.length, 0);
  const quiz = {
    ids: [id, "T1A02"],
    pos: 0,
    mode: "Practice",
    right: 1,
    pick: row.correctAnswer,
    flipped: false,
  };
  const old = {
    ...record(fresh(), "T1A02", true),
    page: "Study",
    quiz,
    draft,
    history: [draft],
    marks: [id],
    checks: { [id]: "B" },
    done: ["T1A"],
  };
  old.stats[id] = { tries: 1, wins: 0, level: 0, due: 0, ok: false };
  const early: Record<string, unknown> = { ...old, checks: { T1A: "B" } };
  delete early.labOrigin;
  delete early.offset;
  for (const payload of [early, old]) {
    const s = schema.parse(JSON.parse(JSON.stringify(payload)));
    assert.equal(s.page, "Practice");
    assert.equal(s.quiz, null);
    assert.equal(s.draft, null);
    assert.deepEqual(s.archivedExams, [draft]);
    assert.equal(s.archivedSessions?.[0].pick, row.correctAnswer);
    assert.deepEqual(s.marks, [id]);
    assert.equal(s.checks[id], "B");
    assert.deepEqual(s.stats, old.stats);
    assert.deepEqual(s.done, old.done);
    assert.deepEqual(seenIds(s), ["T1A02"]);
    assert.equal(record(s, id, true), s);
    assert.deepEqual(finish(s), s);
    assert.equal(score(s.history[0]), 1);
    assert.deepEqual(schema.parse(JSON.parse(JSON.stringify(s))), s);
    assert.equal(practiceIds(s, "", false, false).length, 408);
    assert.equal(practiceIds(s, "", false, true).length, 0);
  }
  for (let i = 0; i < 500; i++) assert.ok(!draw(30)!.ids.includes(id));
  for (const bad of [
    { marks: ["T1A99"] },
    { quiz: { ...quiz, ids: ["foo"], pick: "A", missed: ["foo"], right: 0 } },
    { draft: { ...draft, answers: { [id]: "Q" } } },
  ])
    assert.equal(schema.safeParse({ ...old, ...bad }).success, false);
  const eligible = questions.filter((q) => !q.id.startsWith("T1A"));
  const saved = JSON.stringify(old);
  assert.equal(draw(30, eligible), null);
  assert.equal(JSON.stringify(old), saved);
});
