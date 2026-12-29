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
import { dailyPlan } from "./plan";
import { questions, score, passed, groups, streak, day } from "./model";
import { Receiver } from "./labs";
import { start } from "./session";
export function Dashboard() {
  const a = useStation();
  const { s, go } = a;
  const resume = a.timedOut ? "View expired exam" : "Resume exam";
  const {
    next,
    weak,
    set,
    bad,
    seen,
    passes,
    last,
    covered,
    readiness,
    cards,
    wins,
  } = dailyPlan(s, a.now);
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
            eight radio labs and unlimited practice exams. No account required.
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
          <h2>Today’s study plan</h2>
          <section className="panel plan rows">
            {a.now > 0 && (
              <code>
                {s.dates.includes(day()) ? "STUDIED TODAY" : "TODAY"} ·{" "}
                {new Date(a.now).toLocaleDateString(undefined, {
                  weekday: "short",
                  month: "short",
                  day: "numeric",
                })}
              </code>
            )}
            <p>
              {s.draft
                ? "Finish your open exam first."
                : s.quiz
                  ? "Resume your set before starting another."
                  : bad.length
                    ? "Start with " +
                      weak[0].id +
                      " · " +
                      weak[0].title +
                      ". That group has the most missed questions."
                    : !seen.length
                      ? "Read one lesson and try five questions."
                      : cards.length
                        ? "Refresh due cards before new material."
                        : available
                          ? "Continue the course and sample unseen questions."
                          : "Check your progress with a practice exam."}
            </p>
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
            {!s.draft && !s.quiz && set.length > 0 && (
              <button onClick={() => start(a, set)}>
                Daily practice · {set.length} <ChevronRight />
              </button>
            )}
            {!s.draft && !s.quiz && (!available || !set.length) && (
              <RouteLink href="/exam">
                Take a full practice exam <ChevronRight />
              </RouteLink>
            )}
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
              {last.length
                ? last.map((d) => score(d) + "/35").join(" · ") +
                  " (latest first). " +
                  passes +
                  " of " +
                  last.length +
                  " passed. "
                : ""}
              Aim for three consecutive scores of at least 26/35. Only the
              latest three exams with active questions count here. Practice
              cannot guarantee a pass.
            </p>
            <p>
              {seen.length
                ? covered +
                  " of 35 groups attempted · " +
                  wins +
                  " of " +
                  seen.length +
                  " questions correct or recalled on the last try."
                : "Try a short set to see topic coverage here."}{" "}
              Lesson completion and flashcards don’t count as exam passes.
            </p>
            {weak.slice(0, 3).map((g) => (
              <RouteLink key={g.id} href={"/course/" + g.id}>
                Focus on {g.id} · {g.count} missed <ChevronRight />
              </RouteLink>
            ))}
            <details>
              <summary>How the plan works</summary>
              <p>
                Daily practice picks up to five active questions, starting with
                the group with the most questions missed on their latest try,
                then other misses, due reviews and unseen questions. Missed
                cards appear in Retry. The plan refreshes as you study.
              </p>
            </details>
          </section>
          <RouteLink className="link" href="/settings">
            Download for offline study
          </RouteLink>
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
