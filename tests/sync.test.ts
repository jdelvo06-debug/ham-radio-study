import test from "node:test";
import assert from "node:assert/strict";
import { draw, finish, fresh, record, schema } from "../app/model";
import {
  cloud,
  initial,
  local,
  merge,
  read,
  reconcileCopy,
  same,
} from "../app/sync";
test("device exam never goes to cloud, replay of restored exam cannot grade twice", () => {
  const draft = draw(1)!;
  draft.answers[draft.ids[0]] = "A";
  const device = { ...fresh(), draft };
  const completed = finish(device);
  const after = local(cloud(completed), device);
  assert.equal(after.draft, null);
  assert.deepEqual(after.archivedExams, [draft]);
  assert.equal(finish(after).history.length, 1);
  assert.equal(finish(after).stats[draft.ids[0]].tries, 1);
  assert.equal(cloud(device).draft, null);
  assert.ok(!("archivedExams" in cloud(after)));
  assert.deepEqual(local(cloud(fresh()), device).draft, draft);
});
test("merge remote and local activity, survive lost response plus subsequent edits", () => {
  const base = initial();
  const mine = { ...base.state, done: ["T1A"] };
  const remote = { revision: 1, data: { ...fresh(), done: ["T1B"] } };
  const merged = reconcileCopy({ ...base, state: mine }, remote)!;
  assert.deepEqual(merged.done, ["T1A", "T1B"]);
  const pending = read(
    JSON.stringify({
      ...base,
      state: local(merged, mine),
      intent: merged,
      revision: 1,
      base: remote.data,
    }),
  );
  const latest = { revision: 2, data: merged };
  assert.ok(same(reconcileCopy(pending, latest), merged));
  pending.state.marks.push("T1A01");
  const retry = reconcileCopy(pending, latest)!;
  assert.deepEqual(retry.done, merged.done);
  assert.deepEqual(retry.marks, ["T1A01"]);
  assert.equal(
    reconcileCopy(
      { ...pending, replace: true },
      { revision: 3, data: fresh() },
    ),
    null,
  );
});
test("incompatible answers require choice, disjoint answer records merge, replay idempotent", () => {
  const base = fresh(),
    a = record(base, "T1A01", true),
    b = record(base, "T1B01", false);
  const merged = merge(base, a, b)!;
  assert.equal(Object.keys(merged.stats).length, 2);
  assert.equal(merge(base, a, record(base, "T1A01", false)), null);
  assert.equal(merge(base, a, a)?.stats.T1A01.tries, 1);
  assert.ok(schema.safeParse(merged).success);
  assert.throws(() => read('{"revision":-1}'));
});
test("lost acknowledgement plus offline undo and newer remote change requires choice", () => {
  const pending = { ...initial(), intent: { ...fresh(), marks: ["T1A01"] } };
  const remote = { revision: 2, data: { ...pending.intent, done: ["T1B"] } };
  assert.equal(reconcileCopy(pending, remote), null);
});
