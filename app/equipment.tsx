// Companion drawings are original teaching aids. Keep the exam JPEGs separate.
export const instruments: Record<string, [string, string, string, string]> = {
  T1A: ["space", "Orbital station", "Solar array", "Radio antenna"],
  T1B: ["radio", "28.400 USB", "Mode display", "Tuning dial"],
  T1C: ["log", "License record", "Call sign", "Expiration date"],
  T1D: ["space", "Telemetry link", "Solar array", "Downlink"],
  T1E: ["radio", "REMOTE", "Control link", "Local dial"],
  T1F: ["log", "Contact log", "Call sign", "ID time"],
  T2A: ["radio", "145.310 RX", "Receive channel", "Tuning dial"],
  T2B: ["radio", "100 Hz TONE", "Access tone", "Tuning dial"],
  T2C: ["log", "Net roster", "Station", "Traffic"],
  T3A: ["scope", "PATHS", "Opposing waves", "Time base"],
  T3B: ["scope", "CYCLES", "Wave trace", "Time base"],
  T3C: ["aerial", "Skywave", "Wire element", "Feed point"],
  T4A: ["radio", "13.8 V DC", "Supply voltage", "Tuning dial"],
  T4B: ["radio", "SQL  28", "Squelch setting", "Tuning dial"],
  T5A: ["meter", "2.00 A", "Current reading", "Selector"],
  T5B: ["meter", "20.0 W", "Power reading", "Selector"],
  T5C: ["coil", "Reactive parts", "Capacitor", "Inductor"],
  T5D: ["meter", "12.0 V", "Voltage reading", "Selector"],
  T6A: ["switch", "Toggle switch", "Lever", "Contacts"],
  T6B: ["diode", "Rectifier diode", "Anode lead", "Cathode band"],
  T6C: ["coil", "Physical parts", "Capacitor", "Inductor"],
  T6D: ["scope", "RECTIFIED", "Pulses", "Time base"],
  T7A: ["radio", "146.520 FM", "Receive channel", "Tuning dial"],
  T7B: ["scope", "HARMONICS", "Spectrum peaks", "Span control"],
  T7C: ["meter", "1.00 SWR", "Standing wave ratio", "Selector"],
  T7D: ["meter", "12.0 V", "DC voltage", "Selector"],
  T8A: ["radio", "3 kHz SSB", "Filter width", "Tuning dial"],
  T8B: ["space", "Doppler shift", "Solar array", "Radio antenna"],
  T8C: ["aerial", "Direction finding", "Wire element", "Feed point"],
  T8D: ["radio", "DMR SLOT 1", "Time slot", "Tuning dial"],
  T9A: ["aerial", "Half-wave dipole", "Wire element", "Feed point"],
  T9B: ["coax", "Coaxial cable", "Shield braid", "Center wire"],
  T0A: ["fuse", "Cartridge fuse", "End cap", "Fuse element"],
  T0B: ["aerial", "Site planning", "Wire element", "Feed point"],
  T0C: ["meter", "8.00 W", "Average power", "Selector"],
};
function Dial({ x, y, r }: { x: number; y: number; r: number }) {
  return (
    <g transform={`translate(${x} ${y})`}>
      <circle r={r + 5} fill="#0a1218" />
      <circle r={r} fill="#515c67" stroke="#bdcad2" strokeDasharray="2 2" />
      <circle r={r - 5} fill="#313d48" />
      <path
        stroke="#ffca71"
        strokeWidth="4"
        d={`M-3 -3L${-r * 0.62} ${-r * 0.62}`}
      />
    </g>
  );
}
export function Equipment({ id }: { id: string }) {
  const [type, name, left, right] = instruments[id];
  const radio = type === "radio",
    meter = type === "meter",
    scope = type === "scope";
  const [a, b, c, d] = (
    {
      space: [132, 72, 231, 128],
      coil: [133, 82, 319, 86],
      diode: [132, 82, 292, 86],
      fuse: [132, 82, 264, 96],
      switch: [162, 46, 304, 102],
      coax: [158, 77, 363, 97],
      aerial: [130, 65, 230, 75],
      log: [149, 96, 309, 96],
    } as Record<string, number[]>
  )[type] ?? [164, 69, 326, 78];
  return (
    <svg
      className="equipment"
      viewBox="0 0 460 151"
      aria-hidden="true"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinejoin="round"
    >
      <g strokeLinecap="round">
        {(radio || meter || scope) && (
          <>
            <rect
              x="54"
              y="37"
              width="352"
              height="103"
              rx="13"
              fill="#263340"
              stroke="#758493"
            />
            <rect
              x="62"
              y="43"
              width="336"
              height="89"
              rx="9"
              fill="#344553"
              stroke="#536471"
            />
            {[72, 388].map((x) => (
              <g key={x}>
                {[54, 121].map((y) => (
                  <circle
                    key={y}
                    cx={x}
                    cy={y}
                    r="3"
                    fill="#101c23"
                    stroke="#909ba3"
                  />
                ))}
              </g>
            ))}
            <rect
              x="87"
              y="53"
              width="174"
              height={scope ? 69 : 45}
              rx="4"
              fill="#081d24"
              stroke="#142630"
            />
            {scope ? (
              <g stroke="#69e6fa">
                <path
                  d="M90 87H258M132 54V120M174 54V120M216 54V120"
                  opacity=".42"
                  strokeDasharray="2 4"
                />
                {id === "T7B" ? (
                  <path d="M94 114H131L135 62L139 114H183L187 87L191 114H235L239 100L243 114H255" />
                ) : (
                  <>
                    <path
                      d={
                        id === "T6D"
                          ? "M94 112q20 -95 40 0q20 -95 40 0q20 -95 40 0q20 -95 40 0"
                          : "M94 87q20 -46 40 0t40 0t40 0t40 0"
                      }
                    />
                    {id === "T3A" && (
                      <path
                        d="M94 87q20 46 40 0t40 0t40 0t40 0"
                        stroke="#ffc264"
                      />
                    )}
                  </>
                )}
              </g>
            ) : (
              <>
                <text x="174" y="83" style={{ fill: "#85f2ff", fontSize: 21 }}>
                  {name}
                </text>
                {radio ? (
                  Array.from({ length: 6 }, (_, i) => (
                    <rect
                      key={i}
                      x={89 + 29 * i}
                      y="107"
                      width="24"
                      height="12"
                      rx="3"
                      fill={i === 1 ? "#ffc264" : "#17222b"}
                      stroke="#70818e"
                    />
                  ))
                ) : (
                  <>
                    {[103, 146, 189].map((x, i) => (
                      <circle
                        key={x}
                        cx={x}
                        cy="113"
                        r="8"
                        stroke={i === 0 ? "#ec7867" : "#9aa8b6"}
                        fill="#111922"
                      />
                    ))}
                  </>
                )}
              </>
            )}
            <Dial x={326} y={87} r={32} />
          </>
        )}
        {type === "space" && (
          <g transform="rotate(8 230 82)">
            {[60, 279].map((x) => (
              <g key={x}>
                <rect fill="#174866" x={x} y={56} width={121} height={50} />
                {Array.from({ length: 6 }, (_, i) => (
                  <path
                    key={i}
                    d={`M${x + 10 + 20 * i} 57v48`}
                    stroke="#81c9e7"
                  />
                ))}
              </g>
            ))}
            <path d="M181 81H279" strokeWidth="7" />
            <rect
              x="198"
              y="43"
              width="64"
              height="74"
              fill="#ac6b18"
              stroke="#edc074"
            />
            <path d="M213 110q20 44 45 0Z" fill="#d9e6ee" stroke="#738896" />
            <path d="M235 113v30m-10-5h20" />
          </g>
        )}
        {type === "log" && (
          <>
            <rect
              x="62"
              y="41"
              width="336"
              height="93"
              rx="6"
              fill="var(--card)"
            />
            <path
              d="M75 77H385M75 102H385M75 123H385M230 77V123"
              opacity=".5"
            />
            <text x="230" y="66">
              {name}
            </text>
            <path
              d="M90 94h106m60 0h100M90 115h106m60 0h100"
              strokeDasharray="4 5"
            />
          </>
        )}
        {type === "aerial" && (
          <>
            <path d="M31 65H221M239 65H429" strokeWidth="6" />
            <path
              d="M32 54V127M428 54V127M230 79v59"
              stroke="var(--dim)"
              strokeWidth="5"
            />
            <rect
              x="216"
              y="58"
              width="28"
              height="26"
              rx="4"
              fill="var(--card)"
            />
            <path
              d="M194 54q36 -25 72 0M194 95q36 25 72 0"
              strokeDasharray="5 5"
            />
          </>
        )}
        {type === "coil" && (
          <>
            <path d="M120 104v30M146 104v30" />
            <rect
              x="95"
              y="49"
              width="76"
              height="64"
              fill="#186581"
              stroke="#91d0dd"
              rx="14"
            />
            <ellipse
              cx="133"
              cy="54"
              rx="34"
              ry="8"
              fill="#a8bbc5"
              stroke="#708693"
            />
            <path d="M238 86h166" />
            {Array.from({ length: 8 }, (_, i) => (
              <ellipse
                key={i}
                cx={268 + i * 14}
                cy={85}
                rx="12"
                ry="31"
                transform={`rotate(-16 ${268 + i * 14} 85)`}
                stroke="#b96a22"
                strokeWidth="5"
              />
            ))}
          </>
        )}
        {type === "switch" && (
          <>
            <path d="M126 83L170 40" strokeWidth="13" stroke="var(--dim)" />
            <rect
              x="98"
              y="76"
              width="215"
              height="44"
              rx="6"
              fill="#344553"
              stroke="#7e97a7"
            />
            <path
              d="M254 105v30M300 105v30"
              stroke="var(--amber)"
              strokeWidth="8"
            />
          </>
        )}
        {type === "coax" && (
          <>
            <path d="M48 86H398" stroke="#bd7625" strokeWidth="10" />
            <path d="M48 86H322" stroke="#bacbd6" strokeWidth="28" />
            <path d="M48 86H254" stroke="#657482" strokeWidth="45" />
            {Array.from({ length: 10 }, (_, i) => (
              <path
                key={i}
                stroke="#cee2ed"
                d={`M${131 + 11 * i} 65l19 42m-19 0l19 -42`}
              />
            ))}
            <rect
              x="42"
              y="57"
              width="93"
              height="58"
              rx="4"
              fill="#23313b"
              stroke="#75899c"
            />
          </>
        )}
        {(type === "diode" || type === "fuse") && (
          <>
            <path d="M50 85H410" stroke="var(--dim)" strokeWidth="6" />
            {type === "diode" ? (
              <>
                <rect
                  x="149"
                  y="56"
                  width="162"
                  height="58"
                  rx="8"
                  fill="#253544"
                  stroke="#8094a3"
                />
                <path d="M289 57v56" stroke="#e3e9ec" strokeWidth="15" />
              </>
            ) : (
              <>
                <rect x="109" y="58" width="242" height="54" rx="7" />
                <path
                  stroke="var(--dim)"
                  strokeWidth="42"
                  d="M132 60V110M328 60V110"
                />
                <path d="M154 85H306" stroke="var(--amber)" />
              </>
            )}
          </>
        )}
      </g>
      {[
        [114, a, b],
        [346, c, d],
      ].map(([x, u, v], i) => (
        <g key={x}>
          <path
            d={`M${x} 26V31L${u} 40V${v - 12}`}
            stroke="var(--amber)"
            strokeDasharray="2 4"
          />
          <circle
            cx={u}
            cy={v - 11}
            r="3"
            fill="var(--amber)"
            stroke="var(--bg)"
          />
          <text x={x} y="19">
            {i ? right : left}
          </text>
        </g>
      ))}
    </svg>
  );
}
