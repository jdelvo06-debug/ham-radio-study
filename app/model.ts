import { z } from "zod";
import { pool, course } from "./outline";
// Retain all rows in questions.json and mark confirmed withdrawals with withdrawn: true.
type CatalogRow = (typeof pool)[number] & { withdrawn?: boolean };
export const withdrawn: ReadonlySet<string> = new Set(
  pool.filter((q: CatalogRow) => q.withdrawn).map((q) => q.id),
);
export const available = (id: string) => !withdrawn.has(id);
export const questions = pool.filter((q) => available(q.id));
export const bank = Object.fromEntries(pool.map((q) => [q.id, q]));
export const groups = course.map((g) => g.id);

const index = z.int().nonnegative();
const id = z.string().refine((x) => Object.hasOwn(bank, x));
const group = z.string().refine((x) => groups.includes(x));
const unique = (v: string[]) => new Set(v).size === v.length;
const answer = z.enum(["A", "B", "C", "D"]);
const time = index.max(8640000000000000);
const exam = z
  .strictObject({
    ids: z.array(id).length(35),
    answers: z.record(id, z.string().regex(/^[A-D]$/)),
    pos: index.max(34),
    start: time,
    end: time,
  })
  .refine(
    (d) =>
      new Set(d.ids.map((x) => x.slice(0, 3))).size === 35 &&
      Object.keys(d.answers).every((k) => d.ids.includes(k)) &&
      (!d.end || [60000, 1800000, 2700000, 3600000].includes(d.end - d.start)),
  );
export type Exam = z.infer<typeof exam>;
const quiz = z
  .strictObject({
    ids: z.array(id).min(1).max(pool.length).refine(unique),
    pos: index,
    mode: z.enum([
      "Practice",
      "Misses",
      "Bookmarks",
      "Flashcards",
      "Exam review",
    ]),
    pick: answer.nullable(),
    right: index,
    flipped: z.boolean(),
    missed: z.array(id).refine(unique).optional(),
    unknown: index.optional(),
  })
  .refine(
    (d) =>
      d.pos < d.ids.length &&
      (d.missed === undefined
        ? d.unknown === undefined
        : (d.unknown ?? 0) + d.missed.length + d.right ===
            d.pos + Number(!!d.pick) &&
          d.missed.every((x) =>
            d.ids.slice(0, d.pos + Number(!!d.pick)).includes(x),
          ) &&
          (!d.pick ||
            d.missed.includes(d.ids[d.pos]) ===
              (d.pick !== bank[d.ids[d.pos]]?.correctAnswer))) &&
      d.right <= d.pos + Number(d.pick === bank[d.ids[d.pos]]?.correctAnswer) &&
      d.right >=
        Number(d.pick === bank[d.ids[d.pos]]?.correctAnswer && !!d.pick) &&
      (d.mode === "Flashcards" ? !d.pick : !d.flipped),
  )
  .transform((d) => {
    if (d.missed) return { ...d, missed: d.missed };
    // Early saves kept totals plus the current pick, not previous miss IDs.
    const missed =
      d.pick && d.pick !== bank[d.ids[d.pos]].correctAnswer
        ? [d.ids[d.pos]]
        : [];
    return {
      ...d,
      missed,
      unknown: d.pos + Number(!!d.pick) - d.right - missed.length,
    };
  });
const stat = z
  .strictObject({
    tries: index.positive().max(1000000000),
    wins: index.max(1000000000),
    ok: z.boolean(),
    level: index.max(5),
    due: time,
  })
  .refine(
    (t) =>
      t.wins <= t.tries &&
      (t.ok ? t.wins > 0 && t.level > 0 : t.wins < t.tries && t.level === 0),
  );
export const views = [
  "Dashboard",
  "Course",
  "Lesson",
  "Practice",
  "Study",
  "Exam",
  "Results",
  "Radio Lab",
  "Cram sheet",
  "Resources",
  "Settings",
] as const;
const currentSchema = z
  .strictObject({
    version: z.literal(1),
    pool: z.literal("web-tech-2026"),
    offset: index.max(10000000),
    page: z.enum(views),
    lesson: group,
    done: z.array(group).refine(unique),
    marks: z.array(id).refine(unique),
    labOrigin: z.enum(["Dashboard", "Lesson"]).nullable(),
    checks: z.record(id, answer),
    stats: z.record(id, stat),
    dates: z.array(z.iso.date()).refine(unique),
    draft: exam.nullable(),
    history: z.array(exam),
    review: index,
    quiz: quiz.nullable(),
    archivedExams: z.array(exam).optional(),
    archivedSessions: z.array(quiz).optional(),
    large: z.boolean(),
    minutes: z.union([
      z.literal(0),
      z.literal(1),
      z.literal(30),
      z.literal(45),
      z.literal(60),
    ]),
    // Normalize 4–7 from the local preview before any v1 write or export.
    lab: index.max(7).transform((lab) => (lab < 4 ? lab : 0)),
    freq: index.min(146400).max(146640).multipleOf(5),
    gate: index.max(100),
    volts: z.int().min(1).max(24),
    resistance: z.int().min(1).max(100),
    mhz: z.int().min(1).max(500),
    part: index.max(5),
  })
  .refine(
    (s) =>
      (s.history.length ? s.review < s.history.length : s.review === 0) &&
      (s.page !== "Results" || s.history.length > 0) &&
      (s.page !== "Study" || s.quiz !== null),
  );
// Early local web v1 used group keys for its one check per lesson.
// Leave unrelated or mixed shapes untouched so strict validation rejects them.
function migrateWebV1(input: unknown) {
  if (!input || typeof input !== "object" || Array.isArray(input)) return input;
  const old = input as Record<string, unknown>;
  if (
    old.version !== 1 ||
    old.pool !== "web-tech-2026" ||
    Object.hasOwn(old, "labOrigin")
  )
    return input;
  if (
    !old.checks ||
    typeof old.checks !== "object" ||
    Array.isArray(old.checks)
  )
    return input;
  const entries = Object.entries(old.checks);
  if (!entries.every(([key]) => groups.includes(key))) return input;
  return {
    offset: 0,
    ...old,
    labOrigin: null,
    checks: Object.fromEntries(
      entries.map(([key, value]) => [key + "01", value]),
    ),
  };
}
type ValidState = z.infer<typeof currentSchema>;
export function reconcile(state: ValidState, retired = withdrawn): ValidState {
  const affected = (d: { ids: string[] }) =>
    d.ids.some((id) => retired.has(id));
  let next = state;
  const draft = state.draft;
  if (
    draft &&
    state.history.some(
      (d) =>
        d.start === draft.start &&
        d.end === draft.end &&
        d.ids.join(",") === draft.ids.join(","),
    )
  ) {
    // Restored copies of the same exam may finish on another device.
    next = {
      ...next,
      draft: null,
      archivedExams: [draft, ...(state.archivedExams ?? [])],
    };
  } else if (state.draft && affected(state.draft))
    next = {
      ...next,
      archivedExams: [state.draft, ...(state.archivedExams ?? [])],
      draft: null,
    };
  if (state.quiz && affected(state.quiz))
    next = {
      ...next,
      archivedSessions: [state.quiz, ...(state.archivedSessions ?? [])],
      quiz: null,
      page: state.page === "Study" ? "Practice" : state.page,
    };
  return next;
}
export const schema = z
  .preprocess(migrateWebV1, currentSchema)
  .transform((s) => reconcile(s));
export type State = z.infer<typeof schema>;
export type Mode = NonNullable<State["quiz"]>["mode"];
export type Actions = {
  s: State;
  save: (delta: Partial<State>, replace?: boolean) => boolean;
  latest: () => State | null;
  warning: string;
  ask: (title: string, action: string, run: () => void) => void;
  complete: (summary: Summary | null) => void;
  summary: Summary | null;
  go: (page: State["page"], delta?: Partial<State>) => void;
};
export type Summary = {
  right: number;
  total: number;
  card: boolean;
  missed: string[];
  unknown: number;
};
export function fresh(): State {
  return {
    version: 1,
    pool: "web-tech-2026",
    offset: 0,
    page: "Dashboard",
    lesson: groups[0],
    done: [],
    marks: [],
    labOrigin: null,
    checks: {},
    stats: {},
    dates: [],
    draft: null,
    history: [],
    review: 0,
    quiz: null,
    large: false,
    minutes: 0,
    lab: 0,
    freq: 146520,
    gate: 28,
    volts: 12,
    resistance: 6,
    mhz: 146,
    part: 0,
  };
}
export function shuffle(ids: string[]) {
  const copy = [...ids];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
export function missingGroup(eligible = questions) {
  return groups.find(
    (group) => !eligible.some((q) => available(q.id) && q.id.startsWith(group)),
  );
}
export function draw(minutes: number, eligible = questions): Exam | null {
  if (missingGroup(eligible)) return null;
  const ids = groups.map((g) => {
    const rows = eligible.filter((q) => available(q.id) && q.id.startsWith(g));
    return rows[Math.floor(Math.random() * rows.length)].id;
  });
  const start = Date.now();
  return {
    ids: shuffle(ids),
    pos: 0,
    answers: {},
    start,
    end: minutes ? start + minutes * 60000 : 0,
  };
}
export function day(offset = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offset);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000)
    .toISOString()
    .slice(0, 10);
}
export function streak(dates: string[]) {
  const seen = new Set(dates);
  let n = 0;
  const start = seen.has(day()) ? 0 : -1;
  while (seen.has(day(start - n))) n++;
  return n;
}
export const active = (s: State) =>
  s.dates.includes(day()) ? s.dates : [...s.dates, day()];
export function record(s: State, id: string, ok: boolean): State {
  if (!available(id)) return s;
  const prev = s.stats[id],
    now = Date.now(),
    early = ok && prev?.ok && prev.due > now,
    level = early ? prev.level : ok ? Math.min(5, (prev?.level ?? 0) + 1) : 0;
  // Keep imported counters incrementable even after very long use.
  const counts =
    prev?.tries === 1000000000
      ? { tries: 500000000, wins: Math.floor(prev.wins / 2) }
      : prev;
  const due = early
    ? prev.due
    : now + [10 / 1440, 1, 3, 7, 14, 30][level] * 86400000;
  return {
    ...s,
    dates: active(s),
    stats: {
      ...s.stats,
      [id]: {
        tries: (counts?.tries ?? 0) + 1,
        wins: (counts?.wins ?? 0) + Number(ok),
        ok,
        level,
        due,
      },
    },
  };
}
export const correct = (d: Exam, id: string) =>
  bank[id].correctAnswer === d.answers[id];
export const score = (d: Exam) => d.ids.filter((id) => correct(d, id)).length;
export const passed = (d: Exam) => score(d) >= 26;
export const expired = (d: Exam, now = Date.now()) =>
  !!d.end && (now >= d.end || now < d.start - 300000);
// Keep simultaneous study work, but never accept late exam answers,
// discards, replacements or a change to the existing history.
export function finishAtDeadline(
  s: State,
  delta: Partial<State> = {},
  replace = false,
) {
  if (!s.draft) return s;
  if (replace || (s.page !== "Study" && s.page !== "Lesson")) return finish(s);
  return finish({ ...s, ...delta, draft: s.draft, history: s.history });
}
export function finish(s: State): State {
  s = reconcile(s);
  const d = s.draft;
  if (!d) return s;
  const graded = d.ids
    .filter((id) => d.answers[id])
    .reduce((t, id) => record(t, id, correct(d, id)), s);
  return {
    ...graded,
    dates: s.dates,
    draft: null,
    history: [d, ...s.history],
    review: 0,
    offset: 0,
    page: "Results",
  };
}
export const clockText = (d: Exam, now: number) => {
  const seconds = Math.max(
    0,
    Math.ceil((d.end - Math.max(now, d.start)) / 1000),
  );
  return [Math.floor(seconds / 60), seconds % 60]
    .map((n) => String(n).padStart(2, "0"))
    .join(":");
};
export function practiceIds(
  s: State,
  topic: string,
  unseen: boolean,
  weak: boolean,
) {
  const scope = questions.map((q) => q.id).filter((id) => id.startsWith(topic));
  const counts = new Map<string, number>();
  for (const id of scope) {
    if (!s.stats[id] || s.stats[id].ok) continue;
    const group = id.slice(0, 3);
    counts.set(group, (counts.get(group) ?? 0) + 1);
  }
  const max = Math.max(0, ...counts.values());
  return scope.filter(
    (id) =>
      (!unseen || !s.stats[id]) &&
      (!weak || counts.get(id.slice(0, 3)) === max),
  );
}
export const seenIds = (s: State) => Object.keys(s.stats).filter(available);
export const lessonChecks = (ids: string[], follow: string) =>
  [...new Set([ids[0], follow, ...ids].filter((x) => ids.includes(x)))].slice(
    0,
    2,
  );
export function ohms(v: number, r: number) {
  return [v / r, (v * v) / r];
}
export function wave(f: number) {
  return [300 / f, 468 / f, 234 / f];
}
export function signal(f: number) {
  return Math.round(
    Math.max(
      3,
      ...[
        [146455, 52],
        [146520, 82],
        [146595, 66],
      ].map(([x, y]) => y * Math.exp(-(((f - x) / 9) ** 2))),
    ),
  );
}
