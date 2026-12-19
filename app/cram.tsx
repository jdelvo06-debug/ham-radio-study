"use client";
import { Lookup, Privileges } from "./reference";
import { modules } from "./outline";
import { sheets, tabs } from "./paths";
import { usePathname } from "next/navigation";
import { RouteLink } from "./route-link";
import { useStation } from "./station";
const facts = [
  "Wait for the FCC grant. Ordinary ID at least every 10 minutes and at the end. Technician HF maximum 200 W PEP. Use minimum necessary power. 10 m SSB phone at 28.300–28.500 MHz. Keep the whole signal inside.",
  "146.520 MHz is the US 2 m FM simplex calling frequency. Typical offsets are ±600 kHz on 2 m and ±5 MHz on 70 cm. CTCSS opens a gate. QSY changes frequency.",
  "Wavelength in meters ≈ 300 / MHz. VHF spans 30–300 MHz. Multipath can cancel a signal. Sporadic E occurs in the ionosphere, ducting in the troposphere.",
  "Squelch mutes weak signals. RIT shifts receive only. Match filter width to mode. Battery hours ≈ usable amp-hours / average amps.",
  "E = I × R. DC watts = volts × amps. Series shares current, parallel shares voltage. Double power ≈ +3 dB. Ten times power = +10 dB.",
  "Capacitor stores electric field energy, inductor magnetic. Diode stripe usually marks cathode. A transistor can switch or amplify. A relay controls contacts.",
  "Sensitivity finds weak signals. Selectivity separates nearby ones. SWR 1:1 indicates a match. Voltmeter in parallel, ammeter in series. Isolate and safely de-energize before resistance checks.",
  "CW ≈ 150 Hz, SSB ≈ 3 kHz, typical VHF FM voice 10–15 kHz. Approaching satellite raises received frequency. U/V means 70 cm up and 2 m down.",
  "Dipole length in feet ≈ 468 / MHz. Halve for each arm. A horizontal dipole favors broadside. Coax loss generally rises with frequency.",
  "Never bypass protection. Stored charge can kill. Keep structures far from power lines even if they fall. Duty cycle = on time / total time. Recheck RF exposure after changes.",
];
export function Cram({
  questions,
}: {
  questions?: typeof import("./questions.json");
}) {
  const a = useStation();
  const tab = tabs[sheets.indexOf(usePathname())];
  return (
    <div className="narrow">
      <h1>Cram sheet</h1>
      <div className="actions">
        {tabs.map((t) => (
          <RouteLink
            key={t}
            aria-current={tab === t}
            href={sheets[tabs.indexOf(t)]}
          >
            {t}
          </RouteLink>
        ))}
      </div>
      {tab === "Band privileges" ? (
        <Privileges />
      ) : tab !== "Quick review" ? (
        <Lookup
          questions={questions}
          key={tab}
          a={a}
          index={tab === "Question index"}
        />
      ) : (
        Object.entries(modules).map(([m, name], i) => (
          <section key={m} className="panel plan">
            <h2>
              {m} · {name}
            </h2>
            <p>{facts[i]}</p>
            <RouteLink className="link" href={"/course/" + m + "A"}>
              Open module
            </RouteLink>
          </section>
        ))
      )}
    </div>
  );
}
