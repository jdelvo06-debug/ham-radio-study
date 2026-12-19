import {
  type State,
  type Actions,
  type Mode,
  available,
  seenIds,
  shuffle,
} from "./model";
export function start(
  a: Actions,
  source: string[],
  mode: Mode = "Practice",
  limit = source.length,
) {
  const ids = shuffle([...new Set(source.filter(available))]).slice(0, limit);
  if (!ids.length) return;
  const begin = () => {
    a.complete(null);
    a.go("Study", {
      quiz: {
        ids,
        missed: [],
        mode,
        pos: 0,
        pick: null,
        right: 0,
        flipped: false,
      },
    });
  };
  if (a.s.quiz)
    a.ask(
      "Replace this session? Recorded answers stay in your progress.",
      "Replace session",
      begin,
    );
  else begin();
}
export const misses = (s: State) => seenIds(s).filter((id) => !s.stats[id].ok);
export const due = (s: State, now: number) =>
  seenIds(s).filter((id) => s.stats[id].due <= now);
