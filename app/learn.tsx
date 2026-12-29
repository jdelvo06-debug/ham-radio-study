"use client";
import { useStation } from "./station";
import { RouteLink } from "./route-link";
import { destination, labs } from "./paths";
import {
  ArrowRight,
  Check,
  ChevronRight,
  Flame,
  BookOpen,
  History,
  Target,
  Radio,
  GraduationCap,
  Activity,
} from "lucide-react";
import { modules, course, tools } from "./outline";
import { questions, seenIds, score, passed, groups, streak } from "./model";
import { Receiver } from "./labs";
import { start, misses, due } from "./session";
export function Dashboard() {
  const a = useStation();
  const { s, go } = a;
  const resume = a.timedOut ? "View expired exam" : "Resume exam";
  const next =
    course.find((g) => g.id === s.lesson && !s.done.includes(g.id)) ??
    course.find((g) => !s.done.includes(g.id)) ??
    course[0];
  const last = s.history.slice(0, 3),
    bad = misses(s),
    cards = due(s, a.now);
  const seen = seenIds(s),
    wins = seen.length - bad.length;
  const weakest = course
    .map((g) => ({
      ...g,
      count: bad.filter((id) => id.startsWith(g.id)).length,
    }))
    .sort((x, y) => y.count - x.count)[0];
  const readiness =
    last.length < 3
      ? "Building a baseline"
      : last.every(passed)
        ? "Three passes in a row"
        : "More practice recommended";
  const available = s.done.length < 35;
  return (
    <>
      <div className="hero">
        <div className="heroText">
          <code>
            <span className="dot" /> US TECHNICIAN &nbsp; / &nbsp; 2026–2030
          </code>
          <h1>
            {!seen.length && !s.done.length
              ? "Learn ham radio."
              : available
                ? "Keep learning."
                : "Course complete."}
          </h1>
          <p>
            Study for your first amateur radio license with 35 free lessons,
            four radio labs and unlimited practice exams. No account required.
          </p>
          <div className="actions">
            <RouteLink className="primary" href={"/course/" + next.id}>
              {!available
                ? "Review course"
                : s.done.length || seen.length || s.lesson !== groups[0]
                  ? "Resume course"
                  : "Start course"}{" "}
              <ArrowRight />
            </RouteLink>
            <RouteLink href="/exam">
              {s.draft ? resume : "Practice exam"}
            </RouteLink>
          </div>
        </div>
        <div className="hardware">
          <Receiver {...a} />
          <RouteLink className="link lablink" href={labs[0]}>
            <Radio /> Open Radio Lab <ChevronRight />
          </RouteLink>
        </div>
      </div>
      <div className="strip">
        {[
          [BookOpen, s.done.length + " / 35", "Lessons complete"],
          [Target, seen.length + " / " + questions.length, "Questions seen"],
          [
            GraduationCap,
            last.length
              ? Math.round(
                  (last.reduce((n, d) => n + score(d), 0) /
                    (35 * last.length)) *
                    100,
                ) + "%"
              : "—",
            "Recent exam average",
          ],
          [
            Flame,
            streak(s.dates) + (streak(s.dates) === 1 ? " day" : " days"),
            "Study streak",
          ],
        ].map(([Icon, n, label]) => (
          <div key={String(label)}>
            <Icon />
            <div>
              <b>{String(n)}</b>
              <small>{String(label)}</small>
            </div>
          </div>
        ))}
      </div>
      <div className="dash">
        <section>
          <div className="spread">
            <h2>Course progress</h2>
            <RouteLink className="link" href="/course">
              All lessons <ArrowRight />
            </RouteLink>
          </div>
          <div className="panel">
            {Object.entries(modules).map(([id, title]) => {
              const list = groups.filter((g) => g.startsWith(id)),
                count = list.filter((g) => s.done.includes(g)).length;
              return (
                <RouteLink
                  key={id}
                  className="mod"
                  href={
                    "/course/" +
                    (list.find((g) => !s.done.includes(g)) || list[0])
                  }
                >
                  <code>{id}</code>
                  <span>{title}</span>
                  <progress
                    aria-label={title}
                    value={count}
                    max={list.length}
                  />
                  <small>
                    {count}/{list.length}
                  </small>
                  <ChevronRight />
                </RouteLink>
              );
            })}
          </div>
        </section>
        <aside>
          <h2>Your study plan</h2>
          <section className="panel plan rows">
            {s.draft && (
              <RouteLink href="/exam">
                {resume}
                <ChevronRight />
              </RouteLink>
            )}
            {s.quiz && (
              <RouteLink href={destination("Study", s)}>
                Resume {s.quiz.mode}
                <ChevronRight />
              </RouteLink>
            )}
            <RouteLink href={"/course/" + next.id}>
              <span>
                <code>
                  {available ? "UP NEXT" : "REVISIT"} · {next.id}
                </code>
                <strong>{next.title}</strong>
              </span>
              <ChevronRight />
            </RouteLink>
            {bad.length > 0 && (
              <button onClick={() => start(a, bad, "Misses")}>
                Retry {bad.length} {bad.length === 1 ? "miss" : "misses"}
                <ChevronRight />
              </button>
            )}
            {cards.length > 0 && (
              <button onClick={() => start(a, cards, "Flashcards")}>
                Review {cards.length} due{" "}
                {cards.length === 1 ? "card" : "cards"}
                <ChevronRight />
              </button>
            )}
            <RouteLink href={labs[next.tool]}>
              Explore {tools[next.tool]}
              <ChevronRight />
            </RouteLink>
          </section>
          <section className="panel plan rows">
            <h3>
              <Activity /> Exam readiness
            </h3>
            <strong>{readiness}</strong>
            <p>
              Pass three consecutive practice exams at 26/35 or higher. Average
              uses up to three latest attempts.
            </p>
            <p>
              {wins} of {seen.length} seen were correct or recalled on the last
              try.
            </p>
            {bad.length > 0 && (
              <RouteLink href={"/course/" + weakest.id}>
                Focus on {weakest.id} · {weakest.count} missed
              </RouteLink>
            )}
          </section>
          <section className="panel plan rows">
            <h3>
              <History /> Exam history
            </h3>
            {s.history.length ? (
              s.history.map((d, i) => (
                <RouteLink
                  key={i}
                  href="/exam/results"
                  onNavigate={(event) => {
                    event.preventDefault();
                    go("Results", { review: i });
                  }}
                >
                  {new Date(d.start).toLocaleDateString()} ·{" "}
                  {passed(d) ? "Pass" : "Retry"} · {score(d)}/35{" "}
                  <ChevronRight />
                </RouteLink>
              ))
            ) : (
              <p>Your first result will appear here.</p>
            )}
          </section>
        </aside>
      </div>
    </>
  );
}
export function Course() {
  const { s } = useStation();
  return (
    <div className="narrow">
      <h1>Technician course</h1>
      <p>10 modules · {s.done.length} of 35 lessons complete</p>
      {Object.entries(modules).map(([id, title]) => (
        <section key={id} className="panel plan rows">
          <h2>
            {id} &nbsp; {title}
          </h2>
          {course
            .filter((g) => g.id.startsWith(id))
            .map((g) => (
              <RouteLink key={g.id} href={"/course/" + g.id}>
                <span>
                  {g.id} &nbsp; {g.title}
                </span>
                {s.done.includes(g.id) ? (
                  <Check aria-label="Completed" />
                ) : (
                  <ChevronRight />
                )}
              </RouteLink>
            ))}
        </section>
      ))}
    </div>
  );
}
