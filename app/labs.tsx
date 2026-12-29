"use client";
import { usePathname } from "next/navigation";
import { FieldLab, Listen } from "./field-lab";
import { useStation } from "./station";
import { RouteLink } from "./route-link";
import { destination, labs } from "./paths";
import { memo, useId, useState } from "react";
import { RadioTower, RotateCcw } from "lucide-react";
import { tools } from "./outline";
import { Actions, signal, ohms, wave } from "./model";

const path = Array.from({ length: 601 }, (_, i) => {
  const noise =
    (Math.sin(i * 781.2) + Math.cos(i * 34.81) + Math.cos(i * i * 13.55)) * 2.9;
  const level = signal(146400 + i * 0.4);
  return (
    i + "," + (87 - noise - level * (0.84 + 0.17 * Math.cos(i * 27))).toFixed(1)
  );
}).join(" ");
const Spectrum = memo(function Spectrum({ freq }: { freq: number }) {
  const x = (freq - 146400) * 2.5;
  return (
    <svg viewBox="0 0 600 105" aria-hidden="true" className="spectrum">
      <defs>
        <linearGradient id="glow" x2="0" y2="1">
          <stop stopColor="#7bffff" />
          <stop offset=".45" stopColor="#06ddff" stopOpacity=".64" />
          <stop offset="1" stopColor="#0274ff" stopOpacity=".08" />
        </linearGradient>
        <pattern id="grid" width="30" height="21" patternUnits="userSpaceOnUse">
          <path d="M30 0H0V21" stroke="#165363" fill="none" strokeWidth="1.6" />
        </pattern>
      </defs>
      <rect width="600" height="105" fill="url(#grid)" />
      <polygon points={"0,105 " + path + " 600,105"} fill="url(#glow)" />
      <polyline points={path} fill="none" stroke="#59efff" strokeWidth="2" />
      <path stroke="#ffb449" strokeWidth="2" d={"M" + x + " 0v105"} />
      <path fill="#ffb449" d={"M" + (x - 7) + " 0h14l-7 9z"} />
    </svg>
  );
});
export function Receiver({ s, save }: Actions) {
  const power = signal(s.freq),
    open = power >= s.gate;
  return (
    <div className="rig" role="region" aria-label="Simulated receiver">
      {[0, 1, 2, 3].map((i) => (
        <i key={i} className={"bolt b" + i} />
      ))}
      <div className="rigTop">
        <span>
          <span className="led" /> RX &nbsp; / &nbsp; FM
        </span>
        <span>2 M &nbsp; TRANSCEIVER</span>
      </div>
      <div className="face">
        <div className="display">
          <div className="readout">
            {(s.freq / 1000).toFixed(3)}
            <small>MHz</small>
          </div>
          <div
            className="meter"
            role="img"
            aria-label={"Signal strength " + power + "%"}
          >
            S{" "}
            {Array.from({ length: 28 }, (_, i) => (
              <i key={i} className={i < power * 0.28 ? "lit" : ""} />
            ))}
          </div>
          <Spectrum freq={s.freq} />
          <div className="ticks">
            <span>146.400</span>
            <span>146.520</span>
            <span>146.640</span>
          </div>
        </div>
        <div className="dial">
          <div className="grille" />
          <div className="knob">
            <div
              style={{
                transform: "rotate(" + (s.freq - 146520) * 1.16 + "deg)",
              }}
            />
            <input
              type="range"
              aria-label="Tune frequency"
              aria-valuetext={(s.freq / 1000).toFixed(3) + " MHz"}
              min={146400}
              max={146640}
              step={5}
              value={s.freq}
              onChange={(e) => save({ freq: +e.target.value })}
            />
          </div>
          <span>VFO</span>
        </div>
      </div>
      <div className="rigBottom">
        <button
          disabled={s.freq <= 146400}
          onClick={() => save({ freq: s.freq - 5 })}
        >
          − 5 kHz
        </button>
        <button
          disabled={s.freq >= 146640}
          onClick={() => save({ freq: s.freq + 5 })}
        >
          + 5 kHz
        </button>
        <span aria-live="polite">{open ? "RX OPEN" : "MUTED"}</span>
      </div>
    </div>
  );
}
function Slider({
  label,
  value,
  min,
  max,
  set,
  unit,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  set: (n: number) => void;
  unit: string;
}) {
  const id = useId();
  return (
    <div className="slider">
      <label htmlFor={id}>
        {label}{" "}
        <b>
          {value} {unit}
        </b>
      </label>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        value={value}
        aria-valuetext={value + " " + unit}
        onChange={(e) => set(+e.target.value)}
      />
    </div>
  );
}
const parts = [
  [
    "Battery",
    "Alternating long and short marks",
    "Supplies a potential difference. The long line marks positive.",
  ],
  [
    "Switch",
    "Two circles with a lifted arm",
    "Opens the path. In this position the lamp has no steady current.",
  ],
  [
    "Resistor",
    "Zigzag",
    "Limits current by converting electrical energy into heat.",
  ],
  [
    "Lamp",
    "Cross in a circle",
    "Converts electrical energy to light and heat when current flows.",
  ],
  [
    "Capacitor",
    "Two equal plates",
    "Stores energy in the electric field between the plates.",
  ],
  [
    "Inductor",
    "Series of loops",
    "Stores energy in a magnetic field and opposes changes in current.",
  ],
];
export function Circuit({ part }: { part: number }) {
  return (
    <svg
      role="img"
      aria-label={
        "Open series circuit with four numbered symbols and two separate examples. Selected " +
        (part + 1) +
        ", " +
        parts[part][1]
      }
      viewBox="0 0 400 235"
      className="circuit"
    >
      <g
        fill="none"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinejoin="round"
      >
        <path d="M45 83V42H100 M154 42H228 M288 42H350V78 M350 122V157H45V116" />
        {[
          "M21 83H69M33 94H57M21 105H69M33 116H57",
          "M104 42l45 -22M104 42a4 4 0 1 1-8 0a4 4 0 1 1 8 0M158 42a4 4 0 1 1-8 0a4 4 0 1 1 8 0",
          "M228 42l5 -12 10 24 10 -24 10 24 10 -24 10 24 5 -12",
          "M372 100a22 22 0 1 1-44 0a22 22 0 1 1 44 0M334 84l32 32M366 84l-32 32",
          "M60 204h42m0 -19v38m12 0v-38m0 19h42",
          "M225 204h23a10 10 0 0 1 20 0a10 10 0 0 1 20 0a10 10 0 0 1 20 0h24",
        ].map((d, i) => (
          <g key={i} stroke={part === i ? "#ffbc55" : "#5ce7ff"}>
            <path d={d} />
            <text
              x={[84, 119, 253, 300, 31, 196][i]}
              y={[106, 76, 83, 106, 210, 210][i]}
              strokeWidth="1"
              fill="currentColor"
            >
              {i + 1}
            </text>
          </g>
        ))}
      </g>
    </svg>
  );
}
function parseValue(raw: string, max: number) {
  const normalized = raw.trim().replace(",", ".");
  const n = Number(normalized);
  return /^(?:\d+\.?\d*|\.\d+)$/.test(normalized) && n >= 0.001 && n <= max
    ? n
    : NaN;
}
function Value({
  label,
  value,
  max,
  set,
}: {
  label: string;
  value: string;
  max: number;
  set: (s: string) => void;
}) {
  const hint = useId(),
    invalid = !parseValue(value, max);
  return (
    <label>
      {label}
      <input
        type="text"
        inputMode="decimal"
        value={value}
        onChange={(e) => set(e.target.value)}
        aria-invalid={invalid}
        aria-describedby={invalid ? hint : undefined}
      />
      {invalid && (
        <small id={hint} role="alert">
          Enter a number from 0.001 to {max}.
        </small>
      )}
    </label>
  );
}
const presets = [
  ["R", "90", "3", "30"],
  ["R", "12", "1.5", "8"],
  ["R", "12", "4", "3"],
  ["I", "120", "1.5", "80"],
  ["I", "200", "2", "100"],
  ["I", "240", "10", "24"],
  ["V", "1", "0.5", "2"],
  ["V", "10", "1", "10"],
  ["V", "20", "2", "10"],
];
function fmt(n: number, places = 3) {
  return n > 0 && n < 10 ** -places ? n.toPrecision(3) : n.toFixed(places);
}
function Electric({ s, save }: Actions) {
  const [mode, solve] = useState("I"),
    [v, setV] = useState(String(s.volts)),
    [r, setR] = useState(String(s.resistance)),
    [i, setI] = useState("2");
  const V = parseValue(v, 10000),
    R = parseValue(r, 1000000),
    I = parseValue(i, 1000);
  const [current, power] = ohms(V, R);
  const [formula, result, unit, watts] =
    mode === "I"
      ? (["I = V ÷ R", current, "A", power] as const)
      : mode === "R"
        ? (["R = V ÷ I", V / I, "Ω", V * I] as const)
        : (["V = I × R", I * R, "V", I * I * R] as const);
  return (
    <>
      <p>
        Choose the unknown in this ideal DC circuit. Voltage V is also written
        E. Try doubling resistance at constant voltage.
      </p>
      <div className="filters">
        <label>
          Solve for
          <select value={mode} onChange={(e) => solve(e.target.value)}>
            <option value="I">Current · I</option>
            <option value="V">Voltage · V</option>
            <option value="R">Resistance · R</option>
          </select>
        </label>
        <label>
          Exam examples
          <select
            value=""
            onChange={(e) => {
              const [m, v, i, r] = presets[+e.target.value];
              solve(m);
              setV(v);
              setI(i);
              setR(r);
            }}
          >
            <option disabled value="">
              Choose values
            </option>
            {presets.map(([m, v, i, r], n) => (
              <option key={n} value={n}>
                {m} ·{" "}
                {m === "V"
                  ? i + " A × " + r + " Ω"
                  : v + " V ÷ " + (m === "I" ? r + " Ω" : i + " A")}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="filters">
        {mode !== "V" && (
          <Value label="Voltage (V)" value={v} max={10000} set={setV} />
        )}
        {mode !== "I" && (
          <Value label="Current (A)" value={i} max={1000} set={setI} />
        )}
        {mode !== "R" && (
          <Value label="Resistance (Ω)" value={r} max={1000000} set={setR} />
        )}
      </div>
      <output>
        {Number.isFinite(result) ? (
          <>
            {formula} ≈ {fmt(result)} {unit}
            <br />P = V × I ≈ {fmt(watts, 2)} W
          </>
        ) : (
          "Check the values above."
        )}
      </output>
      {mode === "I" && (
        <details open>
          <summary>Quick sliders · saved separately</summary>
          <Slider
            label="Voltage"
            min={1}
            max={24}
            unit="V"
            value={s.volts}
            set={(volts) => {
              setV(String(volts));
              save({ volts });
            }}
          />
          <Slider
            label="Resistance"
            min={1}
            max={100}
            unit="Ω"
            value={s.resistance}
            set={(resistance) => {
              setR(String(resistance));
              save({ resistance });
            }}
          />
        </details>
      )}
      <p>
        Simulation only. Parts must handle the resulting heat. Exact inputs
        reset to saved sliders when leaving the lab.
      </p>
      <details open={s.labOrigin === "Lesson" && s.lesson === "T0C"}>
        <summary>Average power · 20% duty cycle</summary>
        <p>
          For a constant load on for 6 of 30 minutes and off otherwise, multiply
          watts by 0.20.{" "}
          {Number.isFinite(watts) &&
            "This load averages " + fmt(watts * 0.2, 2) + " W."}{" "}
          Try 20 V and 10 Ω to get 40 W on and 8 W average. DC input power
          cannot establish RF exposure compliance.
        </p>
      </details>
    </>
  );
}
function Antenna({ s, save }: Actions) {
  const [raw, set] = useState(String(s.mhz)),
    f = parseValue(raw, 10000);
  const [length, dipole, arm] = wave(f);
  return (
    <>
      <p>
        Double the frequency to halve each length. Try a band example or enter
        MHz.
      </p>
      <div className="actions">
        {[3.525, 7.1, 21.1, 28.4, 52.525, 146.52, 446].map((n) => (
          <button key={n} onClick={() => set(String(n))}>
            {n} MHz
          </button>
        ))}
      </div>
      <Value label="Frequency (MHz)" value={raw} max={10000} set={set} />
      {f ? (
        <>
          <output>
            Free-space wavelength ≈ 300 ÷ {f} = {fmt(length)} m<br />
            Wire dipole ≈ 468 ÷ {f} = {fmt(dipole, 2)} ft ·{" "}
            {fmt(dipole * 12, 2)} in
            <br />
            Each arm or approximate quarter-wave whip ≈ 234 ÷ {f} ={" "}
            {fmt(arm, 2)} ft · {fmt(arm * 12, 1)} in
          </output>
          <div className="arms">
            <span>{fmt(arm, 2)} ft</span>
            <RadioTower />
            <span>{fmt(arm, 2)} ft</span>
          </div>
        </>
      ) : (
        <output>Check the frequency above.</output>
      )}
      <Slider
        label="Frequency"
        min={1}
        max={500}
        unit="MHz"
        value={s.mhz}
        set={(mhz) => {
          set(String(mhz));
          save({ mhz });
        }}
      />
      <p>
        The slider saves whole MHz separately. Exact entries are temporary.
        Starting lengths include approximate end effects. Installation changes
        resonance. Calculator range implies no transmit privileges.
      </p>
    </>
  );
}
export function Labs() {
  const a = useStation();
  const { s, save } = a;

  const lab = labs.indexOf(usePathname());
  const strength = signal(s.freq);
  return (
    <>
      <h1>Radio Lab</h1>
      <div className="actions labsMenu">
        {tools.map((t, i) => (
          <RouteLink key={t} aria-current={lab === i} href={labs[i]}>
            {t}
          </RouteLink>
        ))}
      </div>
      <section className="panel spacious">
        <h2>{tools[lab]}</h2>
        {lab >= 4 ? (
          <FieldLab key={lab} lab={lab} />
        ) : lab === 0 ? (
          <div className="split">
            <Receiver {...a} />
            <div>
              <p>
                Drag across the dial or use arrow keys. Find the weaker peak
                near 146.455 MHz. Can you mute the noise floor while keeping
                that signal?
              </p>
              <Slider
                label="Squelch"
                min={0}
                max={100}
                unit="%"
                value={s.gate}
                set={(gate) => save({ gate })}
              />
              <output>
                Signal {strength}% ·{" "}
                {strength < s.gate
                  ? "Muted"
                  : strength <= 3
                    ? "Background noise"
                    : "Channel open"}
              </output>
              <p>Simulated signal levels. The receiver never transmits.</p>
              <Listen level={strength} muted={strength < s.gate} />
              <button onClick={() => save({ gate: 28, freq: 146520 })}>
                <RotateCcw /> Reset receiver
              </button>
            </div>
          </div>
        ) : lab === 1 ? (
          <Electric {...a} />
        ) : lab === 2 ? (
          <Antenna {...a} />
        ) : (
          <div className="split">
            <Circuit part={s.part} />
            <div>
              <p>
                Trace the open loop above the two isolated symbols. Choose a
                number to identify the part.
              </p>
              <div className="actions">
                {parts.map((p, i) => (
                  <button
                    key={p[0]}
                    aria-label={i + 1 + " " + p[1]}
                    aria-pressed={s.part === i}
                    onClick={() => save({ part: i })}
                  >
                    {i + 1}
                  </button>
                ))}
              </div>
              <output>
                {s.part + 1} · {parts[s.part][0]}
                <br />
                {parts[s.part][2]}
              </output>
            </div>
          </div>
        )}
      </section>
      <RouteLink href={destination(s.labOrigin ?? "Course", s)}>
        {s.labOrigin === "Lesson"
          ? "Return to " + s.lesson
          : s.labOrigin === "Dashboard"
            ? "Back to dashboard"
            : "Browse course"}
      </RouteLink>
    </>
  );
}
