import Image from "next/image";
import { useRef, useLayoutEffect, useState } from "react";
import { Check, X, ZoomIn } from "lucide-react";
import type pool from "./questions.json";
const descriptions: Record<string, string> = {
  "/t1.jpg":
    "Upper input passes through 1, a zigzag, to the middle bar of 2, a circle with two slanted branches and one outward arrow. Its upper branch leads through 3, a dome with an inner arch, to 4, alternating long and short bars. Lower returns and lower input use three slanted strokes, marked 5.",
  "/t2.jpg":
    "Left loop has 1, a circle with bars, 2, a small rectangle, and 3, two contacts with one raised arm. At 4 two coils face each other across two lines. The right side has 5, a triangle against a bar, and branches through 6, a straight and curved plate, and 7, a zigzag above 8, a triangle and bar with arrows pointing away. 9 is a zigzag with a movable arrow tapping it. 10 has a triangle and bent bar.",
  "/t3.jpg":
    "Input 1 passes through 2, paired plates crossed by a diagonal arrow, then through another similar pair to 4, an inverted triangular fork. Between the pairs a branch goes down through 3, loops with an adjustable tap, to the return.",
};
export function Figure({ src }: { src: string }) {
  const dialog = useRef<HTMLDialogElement>(null),
    region = useRef<HTMLDivElement>(null),
    trigger = useRef<HTMLButtonElement>(null);
  const [zoom, setZoom] = useState(false);
  const name = "Figure T-" + src[2];
  useLayoutEffect(() => {
    const pane = region.current;
    if (!pane) return;
    pane.scrollLeft = zoom ? (pane.scrollWidth - pane.clientWidth) / 2 : 0;
    pane.scrollTop = zoom ? (pane.scrollHeight - pane.clientHeight) / 2 : 0;
  }, [zoom]);
  return (
    <figure>
      <button
        ref={trigger}
        className="fig"
        onClick={() => {
          dialog.current?.showModal();
          region.current?.focus();
        }}
      >
        <Image src={src} alt={name} width={600} height={400} unoptimized />
        <span>
          <ZoomIn /> Enlarge figure
        </span>
      </button>
      <details>
        <summary>Symbol and connection description</summary>
        {descriptions[src]}
      </details>
      <dialog
        ref={dialog}
        aria-label={"Enlarged " + name}
        onClose={() => {
          setZoom(false);
          trigger.current?.focus();
        }}
        onClick={(e) => {
          if (e.currentTarget === e.target) e.currentTarget.close();
        }}
      >
        <div className="actions">
          <button onClick={() => dialog.current?.close()}>Close</button>
          <button
            onClick={() => {
              setZoom(!zoom);
              region.current?.focus();
            }}
          >
            {zoom ? "Fit figure" : "Zoom in"}
          </button>
          <small>{name} · Arrow keys pan when enlarged</small>
        </div>
        <div
          className={"zoom " + (zoom ? "magnified" : "fit")}
          ref={region}
          role="region"
          aria-label={"Scrollable " + name}
          tabIndex={0}
        >
          <Image
            src={src}
            alt={descriptions[src]}
            width={1800}
            height={1200}
            unoptimized
          />
        </div>
      </dialog>
    </figure>
  );
}
export function Prompt({
  question: q,
  pick,
  choose,
  graded,
  heading: Heading = "h2",
}: {
  heading?: "h2" | "h3" | null;
  question: (typeof pool)[number];
  pick?: string | null;
  choose?: (value: "A" | "B" | "C" | "D") => void;
  graded: boolean;
}) {
  const feedback = useRef<HTMLDivElement>(null);

  return (
    <div className="prompt">
      {Heading && <Heading>{q.question}</Heading>}
      {q.figure && <Figure src={q.figure} />}
      {q.options.map((opt, i) => {
        const letter = (["A", "B", "C", "D"] as const)[i],
          right = graded && q.correctAnswer === letter,
          wrong = graded && pick === letter && !right;
        const label = (
          <>
            <b>{letter}</b>
            <span>{opt}</span>
            {right ? (
              <Check aria-label="Correct" />
            ) : wrong ? (
              <X aria-label="Incorrect" />
            ) : null}
          </>
        );
        const cls = "option " + (right ? "right" : wrong ? "wrong" : "");
        return choose && !graded ? (
          <button
            key={opt}
            className={cls}
            aria-pressed={pick === letter}
            onClick={() => {
              choose(letter);
              requestAnimationFrame(() => feedback.current?.focus());
            }}
          >
            {label}
          </button>
        ) : (
          <div className={cls} key={letter}>
            {label}
          </div>
        );
      })}
      {graded && (
        <div role="status" ref={feedback} tabIndex={-1} className="feedback">
          <strong>
            {pick === q.correctAnswer
              ? "Correct"
              : pick
                ? "Your answer " + pick
                : "Answer"}{" "}
            · {q.correctAnswer}
          </strong>
          <p>{q.explanation}</p>
          {q.ref && <small>Pool reference {q.ref}</small>}
        </div>
      )}
    </div>
  );
}
