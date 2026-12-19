"use client";
import { useEffect, useEffectEvent, useState } from "react";
import { Bookmark, ArrowRight } from "lucide-react";
import {
  Actions,
  State,
  bank,
  groups,
  available,
  active,
  record,
  draw,
  missingGroup,
  expired,
  finish,
  score,
  passed,
  correct,
} from "./model";
import { modules, course } from "./outline";
import { useStation } from "./station";
import { RouteLink } from "./route-link";
import { flashcards } from "./paths";
import { usePathname } from "next/navigation";
import { Countdown } from "./countdown";
import { start } from "./session";
// Request the bank only for active study. A rejected import is retried by
// calling import again, rather than remounting a cached rejected lazy component.
function useQuestion(enabled: boolean, onReady?: () => void) {
  const [loaded, set] = useState<typeof import("./question") | null>(null);
  const [failed, fail] = useState(false);
  const [attempt, retry] = useState(0);
  const ready = useEffectEvent(() => onReady?.());
  useEffect(() => {
    if (!enabled) return;
    let active = true;
    import("./question").then(
      (module) => {
        if (active) {
          set(module);
          ready();
        }
      },
      () => {
        if (active) fail(true);
      },
    );
    return () => {
      active = false;
    };
  }, [enabled, attempt]);
  const status = failed ? (
    <section className="panel plan">
      <p role="alert">
        Questions couldn’t load. Check the connection and try again. Existing
        exam timers keep running.
      </p>
      <div className="actions">
        <button
          onClick={() => {
            fail(false);
            retry((n) => n + 1);
          }}
        >
          Retry questions
        </button>
        <RouteLink href="/settings">Progress backups</RouteLink>
      </div>
    </section>
  ) : (
    <p role="status">Opening questions…</p>
  );
  return { Prompt: loaded?.default, status };
}
export function Study() {
  const a = useStation();
  const isDeck = usePathname() === flashcards;
  const matching = !!a.s.quiz && (a.s.quiz.mode === "Flashcards") === isDeck;
  const { Prompt, status } = useQuestion(matching);
  if (!matching)
    return (
      <section className="panel plan">
        <h1>{isDeck ? "Flashcards" : "Practice session"}</h1>
        <p>
          No matching session is active in this browser. Choose a topic and set
          size in Practice, or resume your saved set there.
        </p>
        <RouteLink href="/practice">Open practice</RouteLink>
      </section>
    );
  if (!Prompt)
    return (
      <>
        <h1>{isDeck ? "Flashcards" : "Practice session"}</h1>
        {status}
      </>
    );
  const { s, go, save } = a,
    d = s.quiz!;
  const id = d.ids[d.pos],
    card = d.mode === "Flashcards",
    saved = s.marks.includes(id),
    last = d.pos === d.ids.length - 1;
  function advance(next: State, ok = false) {
    const total = d.right + Number(ok);
    const missed = card && !ok ? [...d.missed, id] : d.missed;
    if (last) {
      go("Practice", { ...next, quiz: null });
      a.complete({
        total: d.ids.length,
        right: total,
        card,
        missed,
        unknown: d.ids.length - total - missed.length,
      });
      return;
    }
    go("Study", {
      ...next,
      quiz: {
        ...d,
        missed,
        pos: d.pos + 1,
        pick: null,
        right: total,
        flipped: false,
      },
    });
  }
  return (
    <div className="narrow">
      <h1>{d.mode}</h1>
      <section className="panel spacious">
        <div className="spread">
          <code>
            {id} · {d.pos + 1} / {d.ids.length} · {d.right}{" "}
            {card ? "recalled" : "correct"}
          </code>
          <button
            aria-pressed={saved}
            onClick={() =>
              save({
                marks: saved
                  ? s.marks.filter((x) => x !== id)
                  : [...s.marks, id],
              })
            }
          >
            <Bookmark /> {saved ? "Saved" : "Bookmark"}
          </button>
        </div>
        <Prompt
          id={id}
          pick={d.pick}
          graded={!!d.pick || d.flipped}
          choose={
            card
              ? undefined
              : (pick) => {
                  const ok = bank[id].correctAnswer === pick;
                  save({
                    ...record(s, id, ok),
                    quiz: {
                      ...d,
                      missed: ok ? d.missed : [...d.missed, id],
                      pick,
                      right: d.right + Number(ok),
                    },
                  });
                }
          }
        />
        <div className="actions">
          {card ? (
            d.flipped ? (
              <>
                <button onClick={() => advance(record(s, id, false))}>
                  Again
                </button>
                <button
                  className="primary"
                  onClick={() => advance(record(s, id, true), true)}
                >
                  I knew it
                </button>
              </>
            ) : (
              <button
                className="primary"
                onClick={() => save({ quiz: { ...d, flipped: true } })}
              >
                Reveal answer
              </button>
            )
          ) : (
            d.pick && (
              <button className="primary" onClick={() => advance(s)}>
                {last ? "Finish practice" : "Next question"}
                <ArrowRight />
              </button>
            )
          )}
          <RouteLink href="/practice">Pause session</RouteLink>
        </div>
      </section>
    </div>
  );
}
export function ExamView() {
  const a = useStation();
  const { s, save, go } = a,
    d = s.draft,
    missing = missingGroup();
  const [starting, begin] = useState(false);
  const { Prompt, status } = useQuestion(
    (!!d && !a.timedOut) || starting,
    () => {
      if (starting && !d) {
        begin(false);
        const draft = draw(s.minutes);
        if (draft) go("Exam", { draft });
      }
    },
  );
  if (a.timedOut)
    return (
      <section className="panel plan">
        <h1>Exam time ended</h1>
        <p role="status">
          Answers are closed. Only answers saved before the deadline count. If
          another tab has newer progress, export this tab from Settings before
          reloading.
        </p>
        <RouteLink href="/settings">Progress backups</RouteLink>
      </section>
    );
  if (starting || (d && !Prompt))
    return (
      <>
        <h1>Practice exam</h1>
        {status}
      </>
    );
  if (!d || !Prompt)
    return (
      <div className="narrow">
        <h1>Practice exam</h1>
        <section key="setup" className="panel spacious">
          <h2>35 questions · 26 to pass</h2>
          <p>
            One random question from every group. Change answers freely before
            submitting. Skipped questions count as misses. Feedback appears
            after submission.
          </p>
          <label>
            Practice timer
            <select
              value={s.minutes}
              onChange={(e) =>
                save({ minutes: Number(e.target.value) as State["minutes"] })
              }
            >
              {[0, 30, 45, 60, 1].map((n) => (
                <option key={n} value={n}>
                  {n === 1
                    ? "1 minute · quick simulation"
                    : n
                      ? n + " minutes"
                      : "Untimed"}
                </option>
              ))}
            </select>
          </label>
          <p>
            Your draft saves automatically when browser storage is available.
            The timer keeps running away from this page and submits at expiry or
            when you return. If your clock moves more than five minutes before
            the start, the timed draft closes to protect the result.
          </p>
          <button
            className="primary"
            disabled={!!missing}
            onClick={() => begin(true)}
          >
            Start exam
          </button>
          {missing && (
            <p role="status">
              Exam unavailable. Group {missing} has no active questions. You can
              still practice other groups.
            </p>
          )}
        </section>
      </div>
    );
  const id = d.ids[d.pos],
    count = Object.keys(d.answers).length;
  const change = (delta: Partial<typeof d>, move = false) => {
    if (expired(d)) return go("Results", finish(s));
    const draft = { ...d, ...delta };
    if (move) go("Exam", { draft });
    else save({ draft, dates: active(s) });
  };
  return (
    <div className="narrow">
      <h1>Practice exam</h1>
      <section key="active" className="panel spacious">
        <div className="spread">
          <code>
            Question {d.pos + 1} / 35 · {count} answered
          </code>
          <b role="timer">{d.end ? <Countdown draft={d} /> : "Untimed"}</b>
        </div>
        <Prompt
          id={id}
          pick={d.answers[id]}
          graded={false}
          choose={(v) => change({ answers: { ...d.answers, [id]: v } })}
        />
        <div className="actions">
          <button
            disabled={!d.pos}
            onClick={() => change({ pos: d.pos - 1 }, true)}
          >
            Previous
          </button>
          <button
            disabled={d.pos === 34}
            onClick={() => change({ pos: d.pos + 1 }, true)}
          >
            Next
          </button>
          <button
            className="primary"
            onClick={() => {
              a.ask(
                "Submit this exam? " +
                  (35 - count) +
                  " unanswered " +
                  (count === 34
                    ? "question counts as a miss."
                    : "questions count as misses."),
                "Confirm submission",
                () => go("Results", finish(s)),
              );
            }}
          >
            Submit exam
          </button>
        </div>
        <div className="jump">
          {d.ids.map((x, i) => (
            <button
              key={x}
              aria-label={
                "Question " +
                (i + 1) +
                (d.answers[x] ? " answered" : " unanswered")
              }
              className={d.answers[x] ? "answered" : ""}
              aria-current={i === d.pos}
              onClick={() => change({ pos: i }, true)}
            >
              {i + 1}
            </button>
          ))}
        </div>
        <button
          className="danger"
          onClick={() =>
            a.ask(
              "Discard this exam and all draft answers?",
              "Confirm discard",
              () => go("Exam", { draft: null }),
            )
          }
        >
          Discard draft
        </button>
      </section>
    </div>
  );
}
export function Results() {
  const a = useStation();
  if (!a.s.history.length)
    return (
      <section className="panel plan">
        <h1 tabIndex={-1}>Exam results</h1>
        <p>
          No completed exams in this browser yet. Submit a practice exam to see
          your score and topic breakdown.
        </p>
        <RouteLink href="/exam">Open exam</RouteLink>
      </section>
    );
  return <Score key={a.s.history[a.s.review].start} {...a} />;
}
function Score(a: Actions & { now: number }) {
  const { s } = a,
    d = s.history[s.review],
    wrong = d.ids.filter((id) => !correct(d, id)),
    retry = wrong.filter(available);
  const [only, setOnly] = useState(false);
  const { Prompt, status } = useQuestion(true);
  return (
    <div className="narrow">
      <h1 tabIndex={-1}>
        {passed(d) ? "Passed" : "Keep practicing"} · {score(d)} / 35
      </h1>
      <p>
        Started {new Date(d.start).toLocaleString()} ·{" "}
        {Math.round((score(d) / 35) * 100)}% correct ·{" "}
        {35 - Object.keys(d.answers).length} skipped
      </p>
      <div className="actions">
        <button
          className="primary"
          disabled={!retry.length}
          onClick={() => start(a, retry, "Exam review")}
        >
          Practice{" "}
          {retry.length === 1
            ? "this miss"
            : "these " + retry.length + " misses"}
        </button>
        <RouteLink href="/exam">
          {s.draft
            ? expired(s.draft, a.now)
              ? "View expired exam"
              : "Resume draft"
            : "New exam"}
        </RouteLink>
        <button aria-pressed={only} onClick={() => setOnly(!only)}>
          Misses only
        </button>
      </div>
      <h2>Topic scores</h2>
      <dl className="scores">
        {Object.entries(modules).map(([m, title]) => {
          const ids = d.ids.filter((id) => id.startsWith(m));
          return (
            <div key={m}>
              <dt>
                <code>{m}</code> {title}
              </dt>
              <dd>
                {ids.filter((id) => correct(d, id)).length}/{ids.length}
              </dd>
            </div>
          );
        })}
      </dl>
      <h2>Question review</h2>
      {!Prompt
        ? status
        : (only ? wrong : d.ids).map((id) => (
            <details className="panel review" key={id}>
              <summary>
                <b
                  className={
                    correct(d, id)
                      ? "positive"
                      : d.answers[id]
                        ? "negative"
                        : "blank"
                  }
                >
                  {correct(d, id)
                    ? "Correct"
                    : d.answers[id]
                      ? "Missed"
                      : "Skipped"}
                </b>
                {!available(id) && " · Withdrawn"} · {id} ·{" "}
                {course[groups.indexOf(id.slice(0, 3))].title}
              </summary>
              <Prompt heading="h3" id={id} pick={d.answers[id]} graded />
              <RouteLink href={"/course/" + id.slice(0, 3)}>
                Revisit lesson
              </RouteLink>
            </details>
          ))}
    </div>
  );
}
