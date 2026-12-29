import test from "node:test";
import assert from "node:assert/strict";
import {
  fresh,
  record,
  draw,
  schema,
  groups,
  bank,
  questions,
} from "../app/model";
import { dailyPlan } from "../app/plan";
import { repeater, dipole, match, pathsAt } from "../app/radio-model";
import { instruments } from "../app/equipment";
import { labs, project, studyPaths } from "../app/paths";
import { tools } from "../app/outline";
test("Daily plan uses actual lesson, misses, due recalls, active pool and completed exam results", () => {
  const s = fresh(),
    first = dailyPlan(s, 0);
  assert.equal(first.passes, 0);
  assert.equal(first.set.length, 5);
  assert.ok(first.set.every((id) => id.startsWith(first.next.id)));
  s.done = ["T1A"];
  const p = record(
    record(record(record(s, "T1B01", true), "T9A01", false), "T9A02", false),
    "T1A02",
    false,
  );
  const before = JSON.stringify(p);
  const mixed = dailyPlan(p, Date.now() + 86401000);
  assert.deepEqual(mixed.set.slice(0, 4), ["T9A01", "T9A02", "T1A02", "T1B01"]);
  assert.equal(mixed.next.id, "T1B");
  assert.equal(mixed.weak[0].count, 2);
  assert.equal(JSON.stringify(p), before);
  const exam = draw(0)!;
  const pass = {
    ...exam,
    answers: Object.fromEntries(
      exam.ids.slice(0, 26).map((id) => [id, bank[id].correctAnswer]),
    ),
  };
  const history = [pass, pass, exam, pass];
  assert.equal(dailyPlan({ ...s, history }, 0).passes, 2);
  assert.equal(dailyPlan({ ...s, history: [pass, ...history] }, 0).passes, 3);
  const all = questions.reduce((s, q) => record(s, q.id, true), fresh());
  assert.deepEqual(dailyPlan(all, 0).set, []);
});
test("Lab math covers access, nulls, matching and interference", () => {
  assert.deepEqual(repeater(145310, -600, 100), {
    tx: 144710,
    listening: true,
    access: true,
  });
  assert.equal(repeater(145310, -600, 88.5).access, false);
  assert.equal(repeater(145310, 600, 100).access, false);
  assert.equal(dipole(45, 45), 0);
  assert.equal(dipole(30, 120), 1);
  assert.deepEqual(match(50, 50, 25), { ratio: 1, reflected: 0 });
  for (const load of [25, 100]) {
    const { ratio, reflected } = match(50, load, 9);
    assert.ok(Math.abs(ratio - 2) < 1e-10);
    assert.equal(reflected, 1);
  }
  assert.ok(pathsAt(4.5).power < 1e-10);
  assert.equal(pathsAt(8).power, 1);
  for (let i = 10; i <= 120; i++) {
    const power = pathsAt(i / 10).power;
    const display = Number((power * 100).toFixed(2));
    assert.equal(display < 2, power < 0.02);
    assert.equal(display > 98, power > 0.98);
  }
});
test("All lessons have companion illustrations and all lab paths preserve v1 saves; no private paths in download", () => {
  assert.deepEqual(Object.keys(instruments).sort(), [...groups].sort());
  assert.equal(labs.length, 8);
  assert.equal(tools.length, 8);
  labs.forEach((path, i) => {
    const selected = project({ ...fresh(), lab: 2 }, path);
    assert.equal(selected.page, "Radio Lab");
    assert.equal(schema.parse(selected).lab, i < 4 ? i : 2);
    assert.equal(schema.parse({ ...fresh(), lab: i }).lab, i < 4 ? i : 0);
  });
  assert.equal(schema.safeParse({ ...fresh(), lab: 8 }).success, false);
  assert.ok(
    !studyPaths.some((path) => /api|auth|account|count|_next|\?/.test(path)),
  );
});
