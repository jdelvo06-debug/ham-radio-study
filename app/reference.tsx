import { useState } from "react";
import { Actions } from "./model";
import { RouteLink } from "./route-link";
import type pool from "./questions.json";
import { Prompt } from "./prompt";
import { start } from "./session";

const terms =
  `AC · alternating current|T5A|Periodically reverses direction. Frequency counts cycles per second.
AGC · automatic gain control|T4B|Adjusts receiver gain to keep strong signals from sounding excessively loud.
AM · amplitude modulation|T8A|Information varies the carrier amplitude. Conventional AM sends both sidebands and a carrier.
APRS · Automatic Packet Reporting System|T8D|Packet radio for sharing positions, weather and short messages.
ARQ · automatic repeat request|T8D|Requests another copy of data received with errors.
ARES · Amateur Radio Emergency Service|T2C|ARRL program of licensed volunteers registered for public service communications. RACES has separate civil defense requirements.
Band plan|T2A|Voluntary guidance for sharing spectrum within legal limits.
Bandwidth|T8A|Width occupied by a signal or passed by a filter. The entire emission must stay inside your segment.
Capacitor|T6A|Stores energy in an electric field. Capacitance is measured in farads.
Coax · coaxial cable|T9B|Shielded feed line with concentric conductors. 50 Ω is common for transmitting.
CQ|T2A|General call inviting any station to reply. Listen first.
CTCSS · continuous tone-coded squelch system|T2B|A low audio tone opens a matching receiver or repeater. It provides no privacy.
CW · continuous wave|T8A|Keying a carrier on and off can send Morse code in very little bandwidth.
dB · decibel|T5B|A logarithmic ratio. Double the power is about +3 dB. Half is about −3 dB.
DC · direct current|T5A|Flows in one direction, as from a battery into a load.
DCS · digital coded squelch|T2B|Uses a digital sequence to open a receiver instead of a CTCSS tone. Neither system makes speech private.
Dipole|T9A|Two conducting arms, often a quarter wavelength each, fed at the center.
DMR · Digital Mobile Radio|T2B|Digital voice standard. Match the repeater color code, then use the designated time slot and talkgroup.
Doppler shift|T8B|Relative motion changes received frequency. An approaching satellite sounds higher.
DTMF · dual-tone multi-frequency|T2B|Two simultaneous audio tones identify a keypad digit.
Duty cycle|T0C|Fraction of an interval spent transmitting. At constant power multiply by this fraction for average output.
EchoLink|T8C|Links validated amateur operators via internet voice. A computer or phone can connect directly, unlike a radio-only IRLP endpoint.
EIRP · equivalent isotropically radiated power|T1B|Power including feed loss and antenna gain relative to an isotropic source.
ERP · effective radiated power|T1B|Radiated power referenced to a half-wave dipole instead of an isotropic source.
FCC · Federal Communications Commission|T1A|US regulator that issues amateur licenses and sets Part 97 rules.
FM · frequency modulation|T8A|Audio varies carrier frequency. Excessive deviation can spill into adjacent channels.
FRN · FCC Registration Number|T1C|Identifies you in FCC systems. Your call sign identifies your station on air.
FT8|T8D|Weak-signal digital mode with short structured messages and synchronized time slots.
Gain|T9A|More signal in a direction relative to a reference. Antennas redistribute energy.
Harmonic|T7B|A multiple of a fundamental frequency. The second harmonic of 146 MHz is 292 MHz.
HF · high frequency|T3B|3–30 MHz. Technician access is limited to parts of four bands.
Hz · hertz|T3B|One cycle per second. A kHz is a thousand Hz, a MHz a million.
Impedance|T7C|Opposition to alternating current, including resistance and reactance. Measured in ohms.
Inductor|T6A|A coil storing magnetic energy. Inductance is measured in henrys.
Ionosphere|T3C|Charged upper atmosphere that can return signals to Earth far beyond the horizon.
IRLP · Internet Radio Linking Project|T8C|Carries audio over the internet between radio nodes. Operators access the link by radio.
ITU · International Telecommunication Union|T1B|Coordinates international spectrum use. The station location determines its region.
LSB / USB · lower / upper sideband|T8A|Voice spectrum below or above the suppressed carrier. Leave space on that side of the dial.
MPE · maximum permissible exposure|T0C|RF exposure limits depend on frequency and who can access the field.
Offset|T2A|Transmit frequency minus receive frequency on a repeater channel.
Ohm’s law|T5D|Voltage equals current times resistance. Divide volts by ohms to get amperes.
PEP · peak envelope power|T1B|Average power over one RF cycle at the crest of the modulation envelope.
PTT · push to talk|T2A|Switches a transceiver from receive to transmit.
QRM / QRN|T2B|Interference from other stations versus natural noise.
QSL / QSO / QSY|T2B|Confirm receipt, a two-way contact, and change frequency, respectively.
RACES · Radio Amateur Civil Emergency Service|T2C|Civil defense communications under §97.407 require enrollment and station registration with a civil defense organization. ARES membership alone is insufficient.
Repeater|T2A|Receives on one frequency and retransmits on another to extend coverage.
RF · radio frequency|T0C|Electromagnetic energy used for wireless communication. Strong fields can heat tissue.
RFI · radio frequency interference|T7B|Unwanted RF energy disrupting reception or electronics.
RIT · receiver incremental tuning|T4B|Fine adjustment of receive frequency without moving transmit frequency.
RTTY · radioteletype|T8D|Text communication commonly using two frequency states called mark and space.
Simplex|T2A|Direct contacts on the same frequency without a repeater.
Squelch|T4B|Mutes receiver audio until a signal meets a threshold.
SSB · single sideband|T8A|Sends one sideband, typically with suppressed carrier, using about 3 kHz for speech.
SWR · standing wave ratio|T7C|Measures mismatch on a transmission line. A 1 to 1 match alone says little about radiation efficiency.
UHF · ultra high frequency|T3B|300 MHz to 3 GHz. Includes the 70 cm band.
VE / VEC · volunteer examiner / coordinator|T1A|Examiners administer tests. Coordinators organize the exam process.
VFO · variable frequency oscillator|T4B|A tunable frequency source. VFO mode lets you tune instead of choosing a memory.
VHF · very high frequency|T3B|30–300 MHz. Includes 6 m and 2 m.
Wavelength|T3B|Distance traveled in one cycle. In free space divide 300 by MHz for approximate meters.
WSJT-X|T8D|Software supporting FT8 and other digital modes for weak signals, meteor scatter and moonbounce. FT8 is one mode within the program.`
    .split("\n")
    .map((row) => row.split("|"));

// Keep free text in this document only. A history entry holds an opaque key,
// leaving the URL, shared progress and freshly loaded pages free of queries.
type SearchView = {
  index: boolean;
  query: string;
  limit: number;
  expanded: string[];
};
const searches = new Map<string, SearchView>();
export function Lookup({
  a,
  index,
  questions = [],
}: {
  a: Actions;
  index: boolean;
  questions?: typeof pool;
}) {
  const [view, setView] = useState<SearchView>(() => {
    const saved =
      typeof window !== "undefined"
        ? searches.get(history.state?.studySearch)
        : undefined;
    return saved?.index === index
      ? saved
      : { index, query: "", limit: 15, expanded: [] };
  });
  const { query, limit, expanded } = view;
  function update(change: Partial<SearchView>) {
    const next = { ...view, ...change };
    setView(next);
    let id = history.state?.studySearch;
    if (!searches.has(id) || searches.get(id)?.index !== index) {
      id = crypto.randomUUID();
      history.replaceState({ ...history.state, studySearch: id }, "");
    }
    searches.set(id, next);
    if (searches.size > 64) searches.delete(searches.keys().next().value!);
  }
  const match = (text: string) =>
    text.toLowerCase().includes(query.trim().toLowerCase());
  const list = index
    ? questions.filter((q) => match([q.id, q.question, ...q.options].join(" ")))
    : [];
  const words = index ? [] : terms.filter((row) => match(row.join(" ")));
  return (
    <section>
      <h2>{index ? "Question index" : "Radio glossary"}</h2>
      <label>
        {index
          ? "Search by ID, question or choice"
          : "Search terms, acronyms and definitions"}
        <input
          type="search"
          value={query}
          onChange={(e) => {
            update({ query: e.target.value, limit: 15 });
          }}
        />
      </label>
      <p role="status">
        {list.length + words.length === 1
          ? "1 match"
          : (list.length + words.length || "No") + " matches"}
      </p>
      {words.map(([term, lesson, text]) => (
        <article className="panel plan" key={term}>
          <h3>{term}</h3>
          <p>{text}</p>
          <RouteLink className="link" href={"/course/" + lesson}>
            Open lesson {lesson}
          </RouteLink>
        </article>
      ))}
      {list.slice(0, limit).map((q) => (
        <details
          key={q.id}
          className="panel review"
          open={expanded.includes(q.id)}
          onToggle={(e) => {
            if (
              !e.currentTarget.isConnected ||
              e.currentTarget.open === expanded.includes(q.id)
            )
              return;
            update({
              expanded: e.currentTarget.open
                ? [...expanded, q.id]
                : expanded.filter((id) => id !== q.id),
            });
          }}
        >
          <summary>
            <code>{q.id}</code> · {q.question}
          </summary>
          <Prompt question={q} graded heading={null} />
          <div className="actions">
            <RouteLink href={"/course/" + q.id.slice(0, 3)}>
              Open lesson {q.id.slice(0, 3)}
            </RouteLink>
            <button onClick={() => start(a, [q.id])}>
              Practice this question
            </button>
          </div>
        </details>
      ))}
      {list.length > limit && (
        <button onClick={() => update({ limit: limit + 15 })}>
          Show more questions
        </button>
      )}
    </section>
  );
}

const basic = "CW, MCW, phone, image, RTTY, data",
  extended = basic + ", test, SS";
const hf = [
  ["80 m", "3.525–3.600", "Morse CW only"],
  ["40 m", "7.025–7.125", "Morse CW only"],
  ["15 m", "21.025–21.200", "Morse CW only"],
  ["10 m", "28.000–28.300", "CW, RTTY and data¹"],
  ["10 m", "28.300–28.500", "Morse CW, SSB phone (J3E or R3E only)"],
];
const vhf = [
  ["6 m", "50.000–50.100", "CW only"],
  ["6 m", "50.100–51.000", basic],
  ["6 m", "51.000–54.000", basic + ", test"],
  ["2 m", "144.000–144.100", "CW only"],
  ["2 m", "144.100–148.000", basic + ", test"],
  ["1.25 m", "219–220", "Fixed digital forwarding only · 50 W PEP"],
  ["1.25 m", "222–225", extended],
  ["70 cm", "420–450", extended + " · Line A and power zones"],
  ["33 cm", "902–928", extended + " + pulse · restricted zones"],
  ["23 cm", "1240–1300", extended],
  ["13 cm", "2300–2310 and 2390–2450", extended + " + pulse"],
];
const microwave = [
  ["5 cm", "5.650–5.925", extended + " + pulse"],
  ["3 cm", "10.0–10.5", extended],
  ["1.2 cm", "24.00–24.25", extended + " + pulse"],
  ["6 mm", "47.0–47.2", extended + " + pulse"],
  ["4 mm", "76–81", extended + " + pulse · 316 W peak EIRP cap"],
  ["2.5 mm", "122.25–123.00", extended + " + pulse"],
  ["2 mm", "134–141", extended + " + pulse"],
  ["1 mm", "241–250", extended + " + pulse"],
  ["Higher", "Above 275", extended + " + pulse"],
];
function Bands({ rows, unit = "MHz" }: { rows: string[][]; unit?: string }) {
  return (
    <dl className="bands">
      {rows.map(([band, freq, modes]) => (
        <div key={freq}>
          <dt>
            <strong>{band}</strong>{" "}
            <code>
              {freq} {unit}
            </code>
          </dt>
          <dd>{modes}</dd>
        </div>
      ))}
    </dl>
  );
}
export function Privileges() {
  return (
    <section>
      <h2>US Technician privileges</h2>
      <p>
        For FCC-regulated stations in ITU Region 2, including the 50 states,
        Puerto Rico and US Virgin Islands. Check your location before
        transmitting. Keep the entire signal inside the segment and use the
        minimum power needed.
      </p>
      <article className="panel plan">
        <h3>HF · 200 W PEP maximum</h3>
        <Bands rows={hf} />
        <small>
          Same HF segments in all three ITU regions. ¹ Use §97.309(a) specified
          codes and at most 2.8 kHz for 10 m RTTY or data. No Technician FM on
          10 m.
        </small>
      </article>
      <article className="panel plan">
        <h3>VHF and UHF</h3>
        <p>
          General ceiling of 1,500 W peak envelope power (PEP), subject to lower
          limits below. Spread spectrum (SS) is limited to 10 W PEP wherever
          permitted. See §97.311 for additional restrictions.
        </p>
        <p>
          MCW means modulated CW. Brief experimental tests have separate rules
          in §97.305(b).
        </p>
        <Bands rows={vhf} />
        <details>
          <summary>219 MHz notice and digital limits</summary>
          <p>
            219–220 MHz is for fixed point-to-point digital message forwarding
            stations only. Send written location notice to ARRL at least 30 days
            before use. Within 640 km of a relevant AMTS coast station also
            notify its licensee in writing at least 30 days ahead. Within 80 km
            obtain written approval too. Observe §97.303(l) sharing and the 100
            kHz bandwidth limit.
          </p>
          <p>
            For RTTY, data or multiplex on 6 and 2 m see §97.307(f)(5) for 19.6
            kilobaud and 20 kHz limits. On 222–225 MHz and 70 cm see (f)(6) for
            56 kilobaud and 100 kHz. Check code and emission designator rules in
            (f)(7)–(8), (12)–(13) and §97.309 as applicable.
          </p>
        </details>
        <details>
          <summary>70 cm · Line A, power and satellites</summary>
          <p>
            No transmitting on 420–430 MHz north of Line A (§97.3). Protect land
            mobile near Buffalo, Cleveland and Detroit within 80.5 km as
            specified in §97.303(m). In §2.106(c)(270)(i) areas the usual cap is
            50 W PEP unless specifically authorized.
          </p>
          <p>
            Special §97.313(f) rule for Earth or telecommand stations on 435–438
            MHz · maximum 611 W ERP (1 kW EIRP), with the lower half-power point
            more than 10° above the horizon.
          </p>
        </details>
        <details>
          <summary>33 cm · exclusions and White Sands</summary>
          <p>
            Only within the US and its Region 2 insular areas. No transmission
            in the TX/NM rectangle 31°41′–34°30′ N, 104°11′–107°30′ W. Outside
            the rectangle the 50 W PEP limit extends 150 miles (about 241.4 km)
            from those White Sands boundaries under §2.106(c)(275), US275.
            Section 97.313(g) states 241 km. The cap still applies at 241.2 km.
          </p>
          <p>
            In CO/WY at 39°–42° N, 103°–108° W, exclude 902.4–902.6,
            904.3–904.7, 925.3–925.7 and 927.3–927.7 MHz.
          </p>
        </details>
      </article>
      <details className="panel plan">
        <summary>Microwave and higher · GHz</summary>
        <p>
          The same general PEP and SS limits apply. Check §97.303 for
          radiolocation, satellite, radio astronomy and passive service
          protections.
        </p>
        <Bands rows={microwave} unit="GHz" />
      </details>
      <details className="panel plan">
        <summary>Regional differences and sharing</summary>
        <p>
          In Regions 1 and 3 use 430–440 MHz and 5.650–5.850 GHz. Neither has
          1.25 m or 33 cm. Region 1 also lacks 6 m and stops at 146 MHz on 2 m.
          Region 3 retains 50–54 and 144–148 MHz. See Appendix 1 and §97.303(k)
          for other US areas and sharing.
        </p>
        <p>
          Secondary users must protect primary operations and accept
          interference from them. Check §97.303 and §2.106, particularly for
          radar, navigation, satellites and industrial equipment. Special
          station types have additional limits. Technician privileges combine
          §97.301(a) and (e). The Novice 25 W and 5 W limits do not apply to
          Technicians.
        </p>
      </details>
      <article className="panel plan">
        <h3>Operating conventions · voluntary</h3>
        <p>
          Common FM simplex meeting points in MHz include 52.525 on 6 m, 146.520
          on 2 m and 446.000 on 70 cm. Typical repeater offsets are ±600 kHz on
          2 m and ±5 MHz on 70 cm. Check local coordination and listen first.
        </p>
      </article>
      <h3>Check the rules</h3>
      <div className="actions">
        {[
          "97.3",
          "97.301",
          "97.303",
          "97.305",
          "97.307",
          "97.309",
          "97.311",
          "97.313",
          "2.106",
        ].map((s) => (
          <a
            key={s}
            href={"https://www.ecfr.gov/current/title-47/section-" + s}
            target="_blank"
            rel="noopener noreferrer"
          >
            §{s} ↗
          </a>
        ))}
        <a
          target="_blank"
          rel="noopener noreferrer"
          href="https://www.arrl.org/band-plan"
        >
          ARRL band plan ↗
        </a>
      </div>
    </section>
  );
}
