"use client";
import { useStation } from "./station";
import { RouteLink } from "./route-link";
import { labs } from "./paths";
import { teaching, followup } from "./notes";
import { ArrowRight, Radio } from "lucide-react";
import { lessonChecks, groups, active, record, available } from "./model";
import type pool from "./questions.json";
import type { course } from "./course";
import type { plates } from "./illustrations";
import { modules, tools } from "./outline";
import { Diagram } from "./diagrams";
import { Prompt, Figure } from "./prompt";
import { start } from "./session";
export function Lesson({
  g,
  rows,
  plate,
}: {
  g: (typeof course)[number];
  rows: typeof pool;
  plate?: (typeof plates)[string];
}) {
  const a = useStation();
  const bank = Object.fromEntries(rows.map((q) => [q.id, q]));
  const { s, go, save } = a,
    i = groups.indexOf(g.id),
    ids = rows.map((q) => q.id).filter(available),
    checks = lessonChecks(ids, followup(g.id));
  const next = groups[i + 1];
  return (
    <article className="narrow">
      <RouteLink className="link" href="/course">
        Course / {modules[g.id.slice(0, 2) as keyof typeof modules]}
      </RouteLink>
      <h1>{g.title}</h1>
      <code>
        {g.id} &nbsp; / &nbsp; LESSON {i + 1} OF 35
      </code>
      <p>{g.first}</p>
      {["T1A", "T2C", "T4A", "T6D", "T7A", "T8D", "T9B"].includes(g.id) && (
        <div className="flow">
          {g.flow.map((step, j) => (
            <span key={step}>
              {j > 0 && <ArrowRight />}
              {step}
            </span>
          ))}
        </div>
      )}
      <p>{g.second}</p>
      <Diagram plate={plate} id={g.id} />
      {g.id === "T6C" && (
        <section>
          <h2>Official schematics</h2>
          <div className="schematics">
            {[1, 2, 3].map((n) => (
              <div key={n}>
                <h3>Figure T-{n}</h3>
                <Figure src={"/t" + n + ".jpg"} />
              </div>
            ))}
          </div>
        </section>
      )}
      <section className="panel plan">
        <h2>Worked example</h2>
        <p>{g.example}</p>
        {g.id === "T0C" && (
          <div className="actions">
            <a
              target="_blank"
              rel="noopener noreferrer"
              href="https://www.arrl.org/rf-exposure-calculator"
            >
              ARRL RF exposure calculator ↗
            </a>
          </div>
        )}
        <RouteLink href={labs[g.tool]}>
          <Radio /> Try {tools[g.tool]}
        </RouteLink>
        {(
          [
            [4, "T2A T2B T4B T1F"],
            [5, "T9A T3B T8C"],
            [6, "T9B T7C T4A T5C"],
            [7, "T3A T3C T8D"],
          ] as const
        ).map(
          ([index, ids]) =>
            ids.split(" ").includes(g.id) && (
              <RouteLink key={index} href={labs[index]}>
                <Radio /> Open {tools[index]}
              </RouteLink>
            ),
        )}
      </section>
      <h2>Details to remember</h2>
      <div className="notes">
        {teaching
          .filter((n) => n.group === g.id)
          .map((n) => (
            <section key={n.heading}>
              <h3>{n.heading}</h3>
              <p>{n.text}</p>
            </section>
          ))}
      </div>
      <h2>Knowledge checks</h2>
      {checks.map((id, index) => {
        const pick = s.checks[id];
        return (
          <section key={id} className="panel spacious">
            <code>
              {index ? "FOLLOW-UP" : "KNOWLEDGE CHECK"} · {id}
            </code>
            <Prompt
              heading="h3"
              question={bank[id]}
              pick={pick}
              graded={!!pick}
              choose={(value) =>
                save({
                  ...record(s, id, value === bank[id].correctAnswer),
                  checks: { ...s.checks, [id]: value },
                })
              }
            />
            {pick && (
              <button
                onClick={() => {
                  const checks = { ...s.checks };
                  delete checks[id];
                  save({ checks });
                }}
              >
                Try again
              </button>
            )}
          </section>
        );
      })}
      <div className="actions">
        <button
          className="primary"
          onClick={() =>
            go(next ? "Lesson" : "Dashboard", {
              dates: active(s),
              lesson: next || g.id,
              done: [...new Set([...s.done, g.id])],
            })
          }
        >
          {next ? "Complete & continue" : "Finish course"} <ArrowRight />
        </button>
        <button disabled={!ids.length} onClick={() => start(a, ids)}>
          Practice {g.id} · {ids.length}
        </button>
        {i > 0 && (
          <RouteLink href={"/course/" + groups[i - 1]}>
            Previous lesson
          </RouteLink>
        )}
      </div>
      <h2>Explore this group</h2>
      {ids
        .filter((x) => !checks.includes(x))
        .map((x) => (
          <details key={x} className="panel review">
            <summary>
              {x} · {bank[x].question}
            </summary>
            <Prompt question={bank[x]} graded heading={null} />
          </details>
        ))}
    </article>
  );
}
