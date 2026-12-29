"use client";
import { useStation } from "./station";
import { DownloadPanel } from "./offline";
import { Appearance } from "./theme";
import { Download } from "lucide-react";
import { useState, useRef, useLayoutEffect } from "react";
import { Actions, schema, fresh, day, expired } from "./model";

import { RouteLink } from "./route-link";
import { External } from "./external";
export function Resources() {
  return (
    <div className="narrow">
      <h1>Resources</h1>
      <section className="panel plan">
        <h2>Get licensed in the US</h2>
        <ol>
          <li>
            Choose a Volunteer Examiner session. Check identification,
            registration, accommodations and current fee instructions with the
            team.
          </li>
          <li>
            Obtain your FCC Registration Number through CORES before testing.
            Use an email address you monitor.
          </li>
          <li>
            Pass Element 2 with at least 26 correct answers out of 35. Follow
            official FCC instructions about any application fee.
          </li>
          <li>
            Verify your new grant and call sign in the FCC database before
            operating independently. If FCC search is blocked, the optional ARRL
            lookup may help but can lag. Verify the actual FCC grant before
            independent operation. Keep your contact details current.
          </li>
        </ol>
        <External
          items={[
            [
              "Find an exam",
              "https://www.arrl.org/find-an-amateur-radio-license-exam-session",
            ],
            ["FCC CORES", "https://apps.fcc.gov/cores/userLogin.do"],
            [
              "FCC license search",
              "https://wireless2.fcc.gov/UlsApp/UlsSearch/searchLicense.jsp",
            ],
            ["ARRL lookup", "https://www.arrl.org/fcc/search"],
            ["Current fees", "https://www.arrl.org/fcc-application-fee"],
          ]}
        />
      </section>
      <section className="panel plan">
        <h2>Source library</h2>
        <p>
          US Technician pool, July 1, 2026 through June 30, 2030. Includes the
          February 19 corrections. Question text and diagrams come from NCVEC.
          Explanations and simulations are independent study aids.
        </p>
        <External
          items={[
            [
              "NCVEC pool",
              "https://www.ncvec.org/index.php/2026-2030-technician-question-pool",
            ],
            [
              "FCC Part 97",
              "https://www.ecfr.gov/current/title-47/chapter-I/subchapter-D/part-97",
            ],
            ["ARRL band plan", "https://www.arrl.org/band-plan"],
            [
              "RF exposure calculator",
              "https://www.arrl.org/rf-exposure-calculator",
            ],
            ["Electrical safety", "https://www.arrl.org/electrical-safety"],
          ]}
        />
      </section>
      <Privacy />
    </div>
  );
}
function Privacy() {
  return (
    <section className="panel plan">
      <h2>Privacy & accessibility</h2>
      <p>
        Guest study progress stays in this browser unless you export or import
        it. Signed-in progress syncs except for unfinished exams. Clearing site
        data, changing address or using private browsing can remove or separate
        progress. Optional public page counts include guests when enabled. See{" "}
        <RouteLink href="/privacy">Privacy and opt-out</RouteLink>. External
        sites open in new tabs and have their own policies.
      </p>
      <p>
        Use Tab and Enter for controls and arrow keys for sliders. Each exam
        figure has a text description and a zoom view. System reduced motion is
        respected.
      </p>
      <p>
        Independent study aid with no FCC, NCVEC or ARRL affiliation. Results do
        not guarantee a pass. Verify current rules before operating and seek
        qualified help for electrical and antenna work.
      </p>
    </section>
  );
}
function download(data: Actions["s"], name = "study-buddy") {
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(data)], { type: "application/json" }),
  );
  const el = document.createElement("a");
  el.href = url;
  el.download = name + "-" + day() + ".json";
  el.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
export function Settings() {
  const { s, save, latest, warning, signed } = useStation();
  const [message, set] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const [replacement, replace] = useState<Actions["s"] | null>(null);
  const confirmation = useRef<Actions["s"] | null>(null);
  useLayoutEffect(() => {
    if (confirmation.current && confirmation.current !== s) {
      confirmation.current = null;
      dialog.current?.close();
    }
  }, [s]);
  function request(data: Actions["s"] | null) {
    confirmation.current = s;
    replace(data);
    dialog.current?.showModal();
  }
  function apply() {
    if (!dialog.current?.open || confirmation.current !== s) return;
    confirmation.current = null;
    dialog.current?.close();
    const ok = save({ ...(replacement ?? fresh()), page: "Settings" }, true);
    if (!ok && s.draft && expired(s.draft)) return;
    const action = replacement ? "Restore" : "Reset";
    set(
      ok
        ? replacement
          ? "Backup loaded."
          : "Study session reset."
        : action + " blocked. Export this tab before reloading.",
    );
  }
  return (
    <div className="narrow">
      <h1>Settings</h1>
      <DownloadPanel />
      <section className="panel plan">
        <Appearance />
      </section>
      <section className="panel plan">
        <label>
          <input
            type="checkbox"
            checked={s.large}
            onChange={(e) => save({ large: e.target.checked })}
          />{" "}
          Larger study text
        </label>
      </section>
      <section className="panel plan">
        <h2>Progress backup</h2>
        {signed && (
          <p>
            Reset and restore also replace your synced account progress when
            online. Export first.
          </p>
        )}
        <p>
          Save lessons, practice, cards, exam drafts, history and settings in a
          web version 1 file. A running timer keeps its original deadline.
          Website backups work across phone and desktop browsers. Backups from
          the native mobile app are incompatible.
        </p>
        <button
          onClick={() => {
            const data = latest();
            if (!data) {
              set(
                "Saved copy unavailable. Export this tab to recover its current progress.",
              );
              return;
            }
            download(data);
            set(
              data === s
                ? "Exported this session."
                : "Exported newer saved progress. This tab has a separate copy.",
            );
          }}
        >
          <Download /> Export backup
        </button>
        {warning && (
          <button onClick={() => download(s, "recovery")}>
            <Download /> Export this tab only
          </button>
        )}
        <label>
          Restore web backup
          <input
            type="file"
            accept=".json,application/json"
            onChange={async (e) => {
              const file = e.target.files?.[0];
              e.target.value = "";
              if (!file) return;
              try {
                const data = schema.parse(JSON.parse(await file.text()));
                request(data);
              } catch {
                set(
                  "Invalid or incompatible backup. Your progress is unchanged.",
                );
              }
            }}
          />
        </label>
        <p role="status">{message}</p>
        <button className="danger" onClick={() => request(null)}>
          Reset all progress
        </button>
        <dialog
          ref={dialog}
          className="confirm"
          aria-labelledby="replace-title"
        >
          <h2 id="replace-title">
            {signed
              ? "Replace account progress?"
              : replacement
                ? "Replace local progress?"
                : "Erase all progress?"}
          </h2>
          <p>
            This replaces your lessons, exams, bookmarks and settings. Cancel
            and export a backup first if you need one.
          </p>
          {replacement?.draft?.end ? (
            <p>
              A timed exam past its deadline will be graded immediately on
              restore.
            </p>
          ) : null}
          {warning && <p role="alert">{warning}</p>}
          <div className="actions">
            <button onClick={() => dialog.current?.close()}>Cancel</button>
            <button className="danger" onClick={apply}>
              {replacement ? "Confirm restore" : "Confirm reset"}
            </button>
          </div>
        </dialog>
      </section>
      <Privacy />
    </div>
  );
}
