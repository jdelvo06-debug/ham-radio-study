"use client";
import { useState } from "react";
import { dipole, match, pathsAt, repeater } from "./radio-model";

export function Listen({
  level,
  muted = false,
  hz = 550,
}: {
  level: number;
  muted?: boolean;
  hz?: number;
}) {
  const [error, fail] = useState(false);
  function play() {
    try {
      const ctx = new AudioContext(),
        gain = ctx.createGain(),
        tone = ctx.createOscillator(),
        noise = ctx.createBufferSource();
      const buffer = ctx.createBuffer(
        1,
        Math.floor(ctx.sampleRate * 0.45),
        ctx.sampleRate,
      );
      const samples = buffer.getChannelData(0);
      for (let i = 0; i < samples.length; i++)
        samples[i] = (Math.random() * 2 - 1) * (1 - level / 100);
      noise.buffer = buffer;
      noise.connect(gain);
      const amplitude = ctx.createGain();
      amplitude.gain.value = level / 100;
      tone.frequency.value = hz;
      tone.connect(amplitude).connect(gain);
      gain.gain.value = 0.06;
      gain.gain.setTargetAtTime(0, ctx.currentTime + 0.32, 0.025);
      gain.connect(ctx.destination);
      tone.onended = () => void ctx.close();
      noise.start();
      tone.start();
      tone.stop(ctx.currentTime + 0.46);
    } catch {
      fail(true);
    }
  }
  return (
    <div>
      <button disabled={muted} onClick={play}>
        {muted
          ? "Squelch closed · silent"
          : "Listen once · " + hz + " Hz" + (level < 100 ? " + static" : "")}
      </button>
      <small>
        {error ? " Audio unavailable." : " Sound off until pressed."} Stronger
        signals give a clearer tone.
      </small>
    </div>
  );
}

function Range({
  name,
  value,
  set,
  min,
  max,
  step = 1,
  unit,
}: {
  name: string;
  value: number;
  set: (n: number) => void;
  min: number;
  max: number;
  step?: number;
  unit: string;
}) {
  return (
    <label>
      {name} ·{" "}
      <b>
        {value}
        {unit}
      </b>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        aria-valuetext={value + unit}
        onChange={(e) => set(+e.target.value)}
      />
    </label>
  );
}
function Choice({
  name,
  value,
  set,
  values,
  unit,
  off,
}: {
  name: string;
  value: number;
  set: (n: number) => void;
  values: number[];
  unit: string;
  off?: string;
}) {
  return (
    <label>
      {name}
      <select value={value} onChange={(e) => set(+e.target.value)}>
        {values.map((n) => (
          <option value={n} key={n}>
            {n === 0
              ? off
              : unit === "MHz"
                ? (n / 1000).toFixed(3) + " MHz"
                : (unit === "kHz" && n > 0 ? "+" : "") + n + " " + unit}
          </option>
        ))}
      </select>
    </label>
  );
}
function Signal({ power }: { power: number }) {
  return (
    <div className="power">
      <progress
        max={1}
        value={power}
        aria-label="Relative received power"
        aria-valuetext={(power * 100).toFixed(2) + "%"}
      />{" "}
      {(power * 100).toFixed(2)}% power
    </div>
  );
}
function Aim({ wire, bearing }: { wire: number; bearing: number }) {
  const point = (deg: number, r: number) =>
    [
      150 + r * Math.sin((deg * Math.PI) / 180),
      125 - r * Math.cos((deg * Math.PI) / 180),
    ]
      .map((n) => n.toFixed(2))
      .join(",");
  return (
    <svg
      viewBox="0 0 300 250"
      role="img"
      aria-label={
        "Top view. Wire at " +
        wire +
        " degrees. Station at " +
        bearing +
        " degrees. The two lobes point across the wire."
      }
    >
      {[32, 64, 96].map((r) => (
        <circle key={r} cx="150" cy="125" r={r} opacity=".3" />
      ))}
      <path d="M150 22V228M47 125H253" opacity=".4" />
      <polygon
        points={Array.from({ length: 181 }, (_, i) =>
          point(2 * i, 96 * dipole(wire, 2 * i)),
        ).join(" ")}
        fill="currentColor"
        fillOpacity=".2"
      />
      <path
        d={"M150 125L" + point(bearing, 101)}
        strokeDasharray="4 3"
        stroke="var(--fg)"
      />
      <circle
        cx={point(bearing, 101).split(",")[0]}
        cy={point(bearing, 101).split(",")[1]}
        r={5}
        fill="var(--fg)"
      />
      <path
        d="M75 125H145M155 125H225"
        transform={"rotate(" + (wire - 90) + " 150 125)"}
        stroke="var(--amber)"
        style={{ strokeWidth: 5 }}
      />
      <text x="150" y="16">
        N
      </text>
      <text x="150" y="247">
        S
      </text>
      <text x="30" y="130">
        W
      </text>
      <text x="270" y="130">
        E
      </text>
    </svg>
  );
}
function Meter({ ratio }: { ratio: number }) {
  const angle = (n: number) => -60 + (120 * (n - 1)) / (n + 1);
  return (
    <svg
      viewBox="0 0 300 170"
      role="img"
      aria-label={"Standing wave ratio " + ratio.toFixed(2) + " to one"}
    >
      <path d="M55 95A110 110 0 0 1 245 95" />
      {[1, 1.5, 2, 3, 5, 10, Infinity].map((n) => {
        const a = n === Infinity ? 60 : angle(n);
        return (
          <g key={n} transform={"rotate(" + a + " 150 150)"}>
            <path d="M150 40V49" />
            <text x="150" y="29" transform={"rotate(" + -a + " 150 25)"}>
              {n === Infinity ? "∞" : n}
            </text>
          </g>
        );
      })}
      <text x="150" y="106">
        SWR
      </text>
      <path
        stroke="var(--amber)"
        d="M150 150V43"
        transform={"rotate(" + angle(ratio) + " 150 150)"}
        style={{ strokeWidth: 3 }}
      />
      <circle cx={150} cy={150} r={7} fill="currentColor" />
    </svg>
  );
}
export function FieldLab({ lab }: { lab: number }) {
  const [guide, toggle] = useState(true),
    [step, next] = useState(0),
    [reset, restart] = useState(0);
  return (
    <>
      <div className="actions">
        <button aria-pressed={guide} onClick={() => toggle(true)}>
          Guided challenge
        </button>
        <button aria-pressed={!guide} onClick={() => toggle(false)}>
          Free play
        </button>
        <button
          onClick={() => {
            restart(reset + 1);
            next(0);
          }}
        >
          Reset lab
        </button>
      </div>
      <Bench key={reset} lab={lab} step={step} next={next} guide={guide} />
      <small>
        Simulation only · no radio transmission. Controls reset when you leave.
      </small>
    </>
  );
}
function Bench({
  lab,
  guide,
  step,
  next,
}: {
  lab: number;
  guide: boolean;
  step: number;
  next: (n: number) => void;
}) {
  const [rx, tune] = useState(145250),
    [shift, offset] = useState(0),
    [tone, encode] = useState(0);
  const [wire, turn] = useState(30),
    [bearing, move] = useState(60);
  const [line, cable] = useState(50),
    [load, adjust] = useState(100),
    [watts, setPower] = useState(10);
  const [x, walk] = useState(3);
  const { tx, listening, access } = repeater(rx, shift, tone),
    power = dipole(wire, bearing),
    { ratio, reflected } = match(line, load, watts),
    ray = pathsAt(x);
  const mhz = (n: number) => (n / 1000).toFixed(3);
  const tasks = [
    [
      [
        "Tune to the hill repeater output at 145.310 MHz.",
        listening,
        "Your receiver listens to the repeater output.",
      ],
      [
        "Set your transmit frequency to 144.710 MHz and send 100 Hz CTCSS.",
        listening && access,
        "Subtract 600 kHz from the output and select the access tone.",
      ],
    ],
    [
      [
        "Turn the wire for maximum reception (over 99%).",
        power > 0.99,
        "The wire should be across the station bearing.",
      ],
      [
        "Find a null (under 1%).",
        power < 0.01,
        "Point either end along the station bearing.",
      ],
    ],
    [
      [
        "Match the load to the line for 1:1.",
        ratio === 1,
        "Set the resistance equal to the line impedance.",
      ],
      [
        "Find 2:1 SWR.",
        Math.abs(ratio - 2) < 0.001,
        "Double or halve the line impedance at the load.",
      ],
    ],
    [
      [
        "Walk to a deep fade (under 2%).",
        ray.power < 0.02,
        "Look for an extra half cycle or one and a half cycles.",
      ],
      [
        "Recover a strong signal (over 98%).",
        ray.power > 0.98,
        "Look for a whole number of extra cycles.",
      ],
    ],
  ] as const;
  const [goal, ok, hint] = tasks[lab - 4][step];
  return (
    <>
      {guide && (
        <div className="mission">
          <code>CHALLENGE {step + 1} / 2</code>
          <h3>{goal}</h3>
          <div role="status">
            {ok ? (step ? "Both complete. " : "Target reached. ") : "Hint · "}
            {hint}
          </div>
          {ok && (
            <button onClick={() => next(1 - step)}>
              {step ? "Repeat challenges" : "Next challenge"}
            </button>
          )}
        </div>
      )}
      <div className="split bench">
        {lab === 4 ? (
          <>
            <div className="instrument">
              <code>HILL SITE · FM</code>
              <p>
                Output 145.310 MHz
                <br />
                Input 144.710 MHz
                <br />
                Access 100 Hz CTCSS
              </p>
              <div className="radioRead">
                RX ← {mhz(rx)}
                <br />
                TX → {mhz(tx)}
              </div>
              <output>
                {listening ? "Output tuned" : "Off channel"} ·{" "}
                {access
                  ? "Input accepted"
                  : tx !== 144710
                    ? "Wrong input"
                    : "Tone required"}
                {access && listening ? " · Two-way link" : ""}
              </output>
              {tone > 0 && <Listen hz={tone} level={100} />}
            </div>
            <div>
              <Choice
                name="Receive frequency"
                value={rx}
                set={tune}
                values={[145250, 145310, 145350]}
                unit="MHz"
              />
              <Choice
                name="Transmit offset"
                value={shift}
                set={offset}
                values={[-600, 0, 600]}
                unit="kHz"
                off="Simplex"
              />
              <Choice
                name="Access tone"
                value={tone}
                set={encode}
                values={[0, 88.5, 100, 123]}
                unit="Hz"
                off="Off"
              />
              <p>
                Your transmitter uses the receive frequency plus the signed
                offset. The simulated repeater opens only for its input and
                tone.
              </p>
            </div>
          </>
        ) : lab === 5 ? (
          <>
            <div className="instrument">
              <Aim wire={wire} bearing={bearing} />
              <Signal power={power} />
            </div>
            <div>
              <Range
                name="Wire bearing"
                value={wire}
                set={turn}
                min={0}
                max={359}
                unit="°"
              />
              <Range
                name="Station bearing"
                value={bearing}
                set={move}
                min={0}
                max={359}
                unit="°"
              />
              <output>
                {(power * 100).toFixed(2)}% ·{" "}
                {power > 0.99
                  ? "Broadside peak"
                  : power < 0.01
                    ? "Near a null"
                    : "Partial reception"}
              </output>
              <p>
                Top view, clockwise from north. The solid bar is the wire. The
                dashed line points to the station. Lobe radius shows relative
                power for an ideal short dipole, sin² of the angle between them.
                Polarization and terrain are ignored.
              </p>
            </div>
          </>
        ) : lab === 6 ? (
          <>
            <div className="instrument">
              <Meter ratio={ratio} />
              <div className="radioRead">{ratio.toFixed(2)} : 1</div>
              <output>
                Forward {watts} W<br />
                Reflected {reflected.toFixed(2)} W<br />
                Delivered {(watts - reflected).toFixed(2)} W
              </output>
            </div>
            <div>
              <Choice
                name="Line impedance"
                value={line}
                set={cable}
                values={[50, 75]}
                unit="Ω"
              />
              <Range
                name="Load resistance"
                value={load}
                set={adjust}
                min={5}
                max={200}
                step={5}
                unit=" Ω"
              />
              <Range
                name="Forward power"
                value={watts}
                set={setPower}
                min={1}
                max={50}
                unit=" W"
              />
              <p>
                Lossless line and resistive load. SWR is the larger resistance
                or impedance divided by the smaller. Reflected fraction = [(load
                − line) / (load + line)]².
              </p>
            </div>
          </>
        ) : (
          <>
            <div className="instrument">
              <svg
                viewBox="0 0 320 175"
                role="img"
                aria-label="Top view. A direct ray reaches the receiver alongside a longer path bouncing off the wall."
              >
                <path d="M15 38H305" stroke="var(--fg)" />
                <text x="160" y="24">
                  Reflecting wall
                </text>
                <path d={"M30 104L" + (30 + 22 * x) + " 104"} />
                <path
                  d={
                    "M30 104L" + (30 + 11 * x) + " 38L" + (30 + 22 * x) + " 104"
                  }
                  stroke="var(--amber)"
                  strokeDasharray="6 3"
                />
                <circle cx={30} cy={104} r={5} fill="currentColor" />
                <circle cx={30 + 22 * x} cy={104} r={5} fill="currentColor" />
                <text x="30" y="134">
                  TX
                </text>
                <text x={30 + 22 * x} y="155">
                  RX
                </text>
              </svg>
              <Signal power={ray.power} />
            </div>
            <div>
              <Range
                name="Receiver position"
                value={x}
                set={walk}
                min={1}
                max={12}
                step={0.1}
                unit=" m"
              />
              <output>
                Direct {x.toFixed(1)} m · reflected {ray.bounce.toFixed(2)} m
                <br />
                Difference {ray.turns.toFixed(2)} cycles ·{" "}
                {(ray.power * 100).toFixed(2)}% power
              </output>
              <Listen level={ray.power * 100} />
              <p>
                Each end is 3 m from the wall. At a 2 m wavelength, a 1 m path
                difference puts these waves in opposition. We keep amplitudes
                equal and ignore phase shifts on reflection to show cancellation
                clearly.
              </p>
            </div>
          </>
        )}
      </div>
    </>
  );
}
