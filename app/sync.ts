import { fresh, schema, type State } from "./model";

export type Copy = {
  state: State;
  base: State;
  revision: number;
  replace?: boolean;
  intent?: State;
};
export type Remote = { revision: number; data: State };
export function cloud(s: State): State {
  const result = {
    ...s,
    page: "Dashboard" as const,
    draft: null,
    labOrigin: null,
    review: 0,
  };
  delete result.archivedExams;
  return result;
}
export function local(data: State, device: State): State {
  return schema.parse({
    ...data,
    draft: device.draft,
    archivedExams: device.archivedExams,
  });
}
export function read(raw: string): Copy {
  const copy = JSON.parse(raw);
  if (!Number.isSafeInteger(copy.revision) || copy.revision < 0)
    throw Error("Invalid revision");
  return {
    state: schema.parse(copy.state),
    base: cloud(schema.parse(copy.base)),
    revision: copy.revision,
    replace: !!copy.replace,
    intent: copy.intent ? cloud(schema.parse(copy.intent)) : undefined,
  };
}
// Postgres jsonb does not preserve object insertion order.
function stable(a: unknown): string {
  if (Array.isArray(a)) return "[" + a.map(stable).join(",") + "]";
  if (a && typeof a === "object")
    return (
      "{" +
      Object.entries(a)
        .filter(([, v]) => v !== undefined)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([k, v]) => k + ":" + stable(v))
        .join(",") +
      "}"
    );
  return JSON.stringify(a);
}
export const same = (a: unknown, b: unknown) => stable(a) === stable(b);
export function merge(base: State, mine: State, theirs: State): State | null {
  let conflict = false;
  function pick<T>(b: T, m: T, t: T): T {
    if (same(m, b)) return t;
    if (!same(t, b) && !same(m, t)) conflict = true;
    return m;
  }
  function record<T>(
    b: Record<string, T>,
    m: Record<string, T>,
    t: Record<string, T>,
  ) {
    const result: Record<string, T> = {};
    for (const k of new Set([...Object.keys(m), ...Object.keys(t)])) {
      const value = pick(b[k], m[k], t[k]);
      if (value !== undefined) result[k] = value;
    }
    return result;
  }
  const ids = (b: string[], m: string[], t: string[]) =>
    [...new Set([...m, ...t])].filter((id) =>
      pick(b.includes(id), m.includes(id), t.includes(id)),
    );
  const examMap = (state: State) =>
    Object.fromEntries(
      state.history.map((d) => [
        d.start + "-" + d.end + "-" + d.ids.join(","),
        d,
      ]),
    );
  const history = Object.values(
    record(examMap(base), examMap(mine), examMap(theirs)),
  ).sort((a, b) => b.start - a.start);
  if (
    [base, mine, theirs].some(
      (s) => s.history.length !== Object.keys(examMap(s)).length,
    )
  )
    return null;
  const next = {
    ...theirs,
    history,
    review: 0,
    done: ids(base.done, mine.done, theirs.done),
    marks: ids(base.marks, mine.marks, theirs.marks),
    dates: ids(base.dates, mine.dates, theirs.dates),
    checks: record(base.checks, mine.checks, theirs.checks),
    stats: record(base.stats, mine.stats, theirs.stats),
    quiz: pick(base.quiz, mine.quiz, theirs.quiz),
    archivedSessions: pick(
      base.archivedSessions,
      mine.archivedSessions,
      theirs.archivedSessions,
    ),
  };
  for (const k of [
    "large",
    "minutes",
    "freq",
    "lab",
    "gate",
    "volts",
    "resistance",
    "mhz",
    "part",
  ] as const)
    Object.assign(next, { [k]: pick(base[k], mine[k], theirs[k]) });
  // Reading position is a cursor. Prefer this device if both moved.
  if (mine.lesson !== base.lesson || mine.offset !== base.offset) {
    next.lesson = mine.lesson;
    next.offset = mine.offset;
  }
  return conflict ? null : schema.parse(next);
}
export function reconcileCopy(copy: Copy, remote: Remote): State | null {
  const mine = cloud(copy.state);
  if (remote.revision === copy.revision) return mine;
  if (remote.revision < copy.revision) return null;
  if (same(mine, remote.data)) return mine;
  if (copy.intent && same(copy.intent, remote.data)) return mine;
  // With a missing acknowledgement and a newer competing write we cannot
  // distinguish an offline undo from an independent remote edit.
  if (copy.replace || (copy.intent && !same(copy.intent, mine))) return null;
  if (same(copy.base, mine)) return remote.data;
  return merge(copy.base, mine, remote.data);
}
export const initial = (): Copy => ({
  state: fresh(),
  base: cloud(fresh()),
  revision: 0,
});
