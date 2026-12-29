import { groups, type State } from "./model";
export const paths = {
  Dashboard: "/",
  Course: "/course",
  Lesson: "/course/",
  Practice: "/practice",
  Study: "/practice/session",
  Exam: "/exam",
  Results: "/exam/results",
  "Radio Lab": "/labs",
  "Cram sheet": "/cram",
  Resources: "/resources",
  Settings: "/settings",
};
export const labs = [
  "/labs",
  "/labs/ohms-law",
  "/labs/wavelength",
  "/labs/circuit-explorer",
  "/labs/repeater",
  "/labs/antenna",
  "/labs/swr",
  "/labs/multipath",
];
export const sheets = [
  "/cram",
  "/cram/bands",
  "/cram/glossary",
  "/cram/questions",
];
export const tabs = [
  "Quick review",
  "Band privileges",
  "Glossary",
  "Question index",
];
export const flashcards = "/practice/flashcards";
export const studyPaths = [
  ...Object.values(paths).filter((p) => p !== paths.Lesson),
  ...groups.map((g) => paths.Lesson + g),
  ...labs,
  ...sheets,
  flashcards,
];
export function destination(page: State["page"], state: State) {
  if (page === "Lesson") return paths.Lesson + state.lesson;
  if (page === "Radio Lab") return labs[state.lab];
  if (page === "Study" && state.quiz?.mode === "Flashcards") return flashcards;
  return paths[page];
}
// Project only public route fields onto a validated local snapshot. Empty
// sessions/results must never turn into an invalid v1 backup.
export function project(s: State, path: string): State {
  const lesson = path.slice(paths.Lesson.length);
  if (path.startsWith(paths.Lesson) && groups.includes(lesson))
    return {
      ...s,
      page: "Lesson",
      lesson,
      offset: s.lesson === lesson ? s.offset : 0,
    };
  const lab = labs.indexOf(path);
  if (lab >= 0)
    // The URL selects all eight tools. Keep the last v1 selection in saves.
    return { ...s, page: "Radio Lab", lab: lab < 4 ? lab : s.lab };
  if (sheets.includes(path)) return { ...s, page: "Cram sheet" };
  if (path === flashcards || path === paths.Study)
    return { ...s, page: s.quiz ? "Study" : "Practice" };
  if (path === paths.Results && !s.history.length)
    return { ...s, page: "Exam" };
  const page = (Object.keys(paths) as State["page"][]).find(
    (p) => paths[p] === path,
  );
  return { ...s, page: page ?? "Dashboard" };
}
