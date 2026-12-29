import { Equipment, instruments } from "./equipment";
import type { plates } from "./illustrations";
import { ReactNode, useRef } from "react";
function Chart({
  children,
  label,
  id,
}: {
  id: string;
  children: ReactNode;
  label: string;
}) {
  const zoom = useRef<HTMLDialogElement>(null);
  const drawing = (
    <div className="plate">
      <Equipment id={id} />
      <svg
        viewBox="0 0 460 164"
        aria-hidden="true"
        stroke="currentColor"
        fill="none"
        strokeWidth="2"
        strokeLinejoin="round"
      >
        {children}
      </svg>
    </div>
  );
  return (
    <figure className="chart">
      {drawing}
      <figcaption>
        <strong>{instruments[id][1]}</strong> ·{" "}
        {instruments[id].slice(2).join(" and ").toLowerCase()}. {label}
      </figcaption>
      <button
        className="link"
        onClick={() => {
          zoom.current?.showModal();
          zoom.current?.querySelector<HTMLElement>(".zoom")?.focus();
        }}
      >
        Enlarge diagram
      </button>
      <dialog
        onClick={(e) => {
          if (e.target === e.currentTarget) e.currentTarget.close();
        }}
        ref={zoom}
        aria-label="Enlarged lesson diagram"
      >
        <button onClick={() => zoom.current?.close()}>Close</button>
        <div
          className="zoom"
          tabIndex={0}
          role="region"
          aria-label="Scrollable diagram"
        >
          {drawing}
        </div>
        <p>
          {instruments[id].slice(2).join(" and ")}. {label}
        </p>
      </dialog>
    </figure>
  );
}
function trace(cycles: number, y: number, height = 24, offset = 0) {
  return Array.from(
    { length: 401 },
    (_, i) =>
      i +
      30 +
      "," +
      (
        y -
        height * Math.sin(((cycles * i) / 400 + offset) * Math.PI * 2)
      ).toFixed(1),
  ).join(" ");
}
export function Diagram({
  id,
  plate,
}: {
  id: string;
  plate?: (typeof plates)[string];
}) {
  if (plate)
    return (
      <Chart id={id} label={plate.caption}>
        <path d={plate.lines} />
        <path stroke="var(--amber)" strokeWidth={3} d={plate.accent} />
        {plate.text.map(([x, y, t]) => (
          <text textAnchor="middle" key={x + "-" + y} x={x} y={y}>
            {t}
          </text>
        ))}
      </Chart>
    );
  if (id === "T1B")
    return (
      <Chart
        id={id}
        label="US Technician 10 m HF privileges across ITU regions. The two segments share CW. Check occupied bandwidth at each edge."
      >
        <path
          d="M30 76H270"
          strokeWidth="38"
          stroke="light-dark(#bde8f5,#216075)"
        />
        <path
          d="M270 76H430"
          strokeWidth="38"
          stroke="light-dark(#ffe0a4,#895218)"
        />
        <path d="M30 45v65M270 45v65M430 45v65" />
        <text x="30" y="135">
          28.000
        </text>
        <text x="240" y="135">
          28.300
        </text>
        <text x="377" y="135">
          28.500
        </text>
        <text x="65" y="81">
          CW · RTTY · data
        </text>
        <text x="290" y="81">
          CW · SSB
        </text>
        <text x="210" y="29">
          MHz
        </text>
      </Chart>
    );
  if (id === "T2A" || id === "T2B")
    return (
      <Chart
        id={id}
        label="The repeater receives your signal on 144.710 MHz and sends it back out on 145.310 MHz. The two channels are 600 kHz apart."
      >
        <path d="M20 130H440M190 130L230 24L270 130M204 92L257 92L214 67H246L204 92M222 46H238M45 130V83M415 130V83M33 88L45 102L57 88M403 88L415 102L427 88" />
        <path
          d="M54 79L194 30L184 44M194 30L175 26M266 30L406 79L396 65M406 79L387 83"
          stroke="var(--amber)"
        />
        <text x="66" y="27">
          144.710
        </text>
        <text x="330" y="27">
          145.310
        </text>
        <text x="25" y="153">
          You
        </text>
        <text x="186" y="153">
          Repeater
        </text>
        <text x="349" y="153">
          Listener
        </text>
      </Chart>
    );
  if (["T3A", "T3B"].includes(id)) {
    const phase = id === "T3A";
    return (
      <Chart
        id={id}
        label={
          phase
            ? "Same frequency, opposite phase. With equal amplitudes the two waves cancel when added."
            : "The same time window shows two cycles above and four below. Doubling the frequency halves the period."
        }
      >
        <path
          d="M30 47H430M30 119H430"
          stroke="#566977"
          strokeDasharray="4 4"
        />
        <polyline points={trace(2, 47)} />
        <polyline
          points={trace(phase ? 2 : 4, 119, 24, phase ? 0.5 : 0)}
          stroke="var(--amber)"
        />
      </Chart>
    );
  }
  if (id === "T5A" || id === "T5D" || id === "T7D")
    return (
      <Chart
        id={id}
        label="An ideal ammeter (A) is in the single current path. A voltmeter (V) spans the resistor. The load sees 12 V and carries 2 A."
      >
        <path d="M69 67V27H170M216 27H280L287 16L301 38L315 16L329 38L343 16L350 27H400V136H69V83M49 67H89M59 83H79M257 27V92H292M338 92H373V27" />
        <circle cx="193" cy="27" r="23" />
        <circle cx="315" cy="92" r="23" />
        <text x="187" y="33">
          A
        </text>
        <text x="309" y="98">
          V
        </text>
        <text x="96" y="79">
          12 V
        </text>
        <text x="299" y="58">
          6 Ω
        </text>
      </Chart>
    );
  if (id === "T9A")
    return (
      <Chart
        id={id}
        label="Top view of an ideal half-wave dipole. Its strongest directions are perpendicular to the wire. The ends are nulls."
      >
        <ellipse cx="224" cy="45" rx="70" ry="36" />
        <ellipse cx="224" cy="119" rx="70" ry="36" />
        <path d="M40 82H217M231 82H410" stroke="var(--amber)" strokeWidth="6" />
        <text x="20" y="69">
          Null
        </text>
        <text x="386" y="69">
          Null
        </text>
        <text x="180" y="49">
          Broadside
        </text>
        <text x="180" y="123">
          Broadside
        </text>
      </Chart>
    );
  if (id === "T0C")
    return (
      <Chart
        id={id}
        label="Public exposure example · 6 minutes on in 30 minutes gives 20% duty cycle. A 40 W carrier averages 8 W. This alone cannot establish safe exposure."
      >
        <path
          d="M30 110V42H110V110H430"
          stroke="var(--amber)"
          strokeWidth="4"
        />
        <path d="M30 96H430" strokeDasharray="6 5" />
        <text x="43" y="32">
          40 W
        </text>
        <text x="255" y="84">
          8 W average
        </text>
        <text x="24" y="138">
          0
        </text>
        <text x="104" y="138">
          6
        </text>
        <text x="373" y="138">
          30 min
        </text>
      </Chart>
    );
  if (id === "T6C")
    return (
      <Chart
        id={id}
        label="Compare the parts above with their symbols. Parallel plates represent a capacitor. A row of loops represents an inductor."
      >
        <path d="M36 76H119M119 42V110M147 42V110M147 76H224M250 76h15a14 14 0 0 1 28 0a14 14 0 0 1 28 0a14 14 0 0 1 28 0a14 14 0 0 1 28 0H423" />
        <text x="86" y="141">
          Capacitor
        </text>
        <text x="286" y="141">
          Inductor
        </text>
      </Chart>
    );
  return null;
}
