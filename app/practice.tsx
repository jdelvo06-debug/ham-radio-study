"use client";
import { useState } from "react";
import { available, practiceIds } from "./model";
import { modules, course } from "./outline";
import { useStation } from "./station";
import { RouteLink } from "./route-link";
import { destination } from "./paths";
import { start, due, misses } from "./session";
export function Practice() {
  const a = useStation();
  const { s } = a;
  const [topic, setTopic] = useState("");
  const [unseen, setUnseen] = useState(false),
    [weak, setWeak] = useState(false),
    [size, setSize] = useState("All"),
    [custom, setCustom] = useState("10");
  const ids = practiceIds(s, topic, unseen, weak),
    marks = s.marks.filter(available);
  const wanted =
    size === "All"
      ? ids.length
      : size === "Custom"
        ? Number(custom)
        : Number(size);
  const valid =
    size !== "Custom" ||
    (/^\d+$/.test(custom) && wanted >= 1 && wanted <= ids.length);
  const count = valid ? Math.min(wanted, ids.length) : 0;
  const summary = a.summary;
  const bad = misses(s),
    cards = due(s, a.now);
  return (
    <>
      <h1>Practice</h1>
      {summary && !s.quiz && (
        <section className="panel plan">
          <h2>
            Session complete · {summary.right} / {summary.total}{" "}
            {summary.card ? "recalled" : "correct"}
          </h2>
          {summary.unknown > 0 && (
            <p>
              {summary.unknown} earlier{" "}
              {summary.unknown === 1 ? "miss has" : "misses have"} no saved
              question details.
            </p>
          )}
          {summary.missed.length > 0 && (
            <>
              <p>Missed · {summary.missed.join(", ")}</p>
              <div className="actions">
                <button
                  className="primary"
                  onClick={() => start(a, summary.missed, "Misses")}
                >
                  Retry missed questions
                </button>
                {[...new Set(summary.missed.map((id) => id.slice(0, 3)))].map(
                  (group) => (
                    <RouteLink key={group} href={"/course/" + group}>
                      Review {group}
                    </RouteLink>
                  ),
                )}
              </div>
            </>
          )}
        </section>
      )}
      {s.quiz && (
        <RouteLink className="primary" href={destination("Study", s)}>
          Resume {s.quiz.mode} · {s.quiz.pos + 1}/{s.quiz.ids.length}
        </RouteLink>
      )}
      <section className="panel spacious">
        <h2>Build a session</h2>
        <p>
          Choose a module or lesson. Answer at your pace, with feedback after
          each choice.
        </p>
        <label>
          Topic
          <select value={topic} onChange={(e) => setTopic(e.target.value)}>
            <option value="">Full question pool</option>
            {Object.entries(modules).map(([m, t]) => (
              <optgroup label={t} key={m}>
                <option value={m}>
                  {m} · All {t}
                </option>
                {course
                  .filter((g) => g.id.startsWith(m))
                  .map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.id} · {g.title}
                    </option>
                  ))}
              </optgroup>
            ))}
          </select>
        </label>
        <div className="filters">
          <label>
            Set size
            <select value={size} onChange={(e) => setSize(e.target.value)}>
              {["10", "25", "35", "All", "Custom"].map((n) => (
                <option key={n}>{n}</option>
              ))}
            </select>
          </label>
          {size === "Custom" && (
            <label>
              Question count
              <input
                inputMode="numeric"
                value={custom}
                aria-invalid={!valid}
                onChange={(e) => setCustom(e.target.value)}
              />
            </label>
          )}
          <label>
            <input
              type="checkbox"
              checked={unseen}
              onChange={(e) => setUnseen(e.target.checked)}
            />{" "}
            Unseen only
          </label>
          <label>
            <input
              type="checkbox"
              checked={weak}
              onChange={(e) => setWeak(e.target.checked)}
            />{" "}
            Weakest lessons
          </label>
        </div>
        {weak && (
          <small>
            Lessons with the most questions missed on the latest try in this
            topic, including ties. Unseen applies after ranking.
          </small>
        )}
        <p role="status">
          {!ids.length
            ? "No matches. Change the topic or clear a filter."
            : !valid
              ? "Enter a whole number from 1 to " + ids.length + "."
              : count + " of " + ids.length + " available · no repeats"}
        </p>
        <div className="actions">
          <button
            className="primary"
            disabled={!count}
            onClick={() => start(a, ids, "Practice", count)}
          >
            Practice {count} {count === 1 ? "question" : "questions"}
          </button>
          <button
            disabled={!count}
            onClick={() => start(a, ids, "Flashcards", count)}
          >
            Flashcards · {count}
          </button>
        </div>
      </section>
      <section className="panel spacious">
        <h2>Targeted review</h2>
        <p>
          Review your latest misses or saved questions across all topics. Cards
          repeat after 10 minutes for a miss, then 1, 3, 7, 14 and 30 days as
          you recall them.
        </p>
        <div className="actions">
          <button
            disabled={!bad.length}
            onClick={() => start(a, bad, "Misses")}
          >
            Misses · {bad.length}
          </button>
          <button
            disabled={!marks.length}
            onClick={() => start(a, marks, "Bookmarks")}
          >
            Bookmarks · {marks.length}
          </button>
          <button
            disabled={!cards.length}
            onClick={() => start(a, cards, "Flashcards")}
          >
            Due cards · {cards.length}
          </button>
        </div>
      </section>
    </>
  );
}
