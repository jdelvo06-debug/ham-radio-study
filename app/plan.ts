import {
  available,
  questions,
  seenIds,
  passed,
  groups,
  type State,
} from "./model";
import { course } from "./outline";
import { due, misses } from "./session";

export function dailyPlan(s: State, now: number) {
  const last = s.history.filter((d) => d.ids.every(available)).slice(0, 3);
  const passes = last.filter(passed).length;
  const bad = misses(s);
  const seen = seenIds(s);
  const weak = course
    .map((g) => ({
      ...g,
      count: bad.filter((id) => id.startsWith(g.id)).length,
    }))
    .filter((g) => g.count)
    .sort((a, b) => b.count - a.count);
  const next =
    course.find((g) => g.id === s.lesson && !s.done.includes(g.id)) ??
    course.find((g) => !s.done.includes(g.id)) ??
    weak[0] ??
    course[0];
  const focus = weak[0] ?? next;
  const cards = due(s, now)
    .filter((id) => s.stats[id].ok)
    .sort((a, b) => s.stats[a].due - s.stats[b].due);
  const unseen = questions.filter((q) => !s.stats[q.id]).map((q) => q.id);
  const set = [
    ...new Set([
      ...bad.filter((id) => id.startsWith(focus.id)),
      ...bad,
      ...cards,
      ...unseen.filter((id) => id.startsWith(focus.id)),
      ...unseen,
    ]),
  ].slice(0, 5);
  const covered = groups.filter((g) =>
    seen.some((id) => id.startsWith(g)),
  ).length;
  const readiness = !last.length
    ? "No practice exams yet"
    : last.length < 3
      ? "Building a baseline"
      : passes < 3
        ? "More practice recommended"
        : covered < groups.length
          ? "Three passes · coverage gaps"
          : "Three passes in a row";
  return {
    next,
    focus,
    weak,
    set,
    bad,
    seen,
    passes,
    last,
    covered,
    readiness,
    cards,
    wins: seen.length - bad.length,
  };
}
