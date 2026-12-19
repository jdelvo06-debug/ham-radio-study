"use client";
import { useState } from "react";
import { call } from "./client";
import { key } from "./storage";
export default function Recovery({ retry }: { retry: () => void }) {
  const [status, report] = useState("");
  async function rescue() {
    try {
      let raw: string | null;
      try {
        const { scope, guest } = await call("recovery");
        if (guest) raw = localStorage.getItem(key);
        else {
          if (!/^[0-9a-f]{64}$/.test(scope)) throw Error();
          const copy = localStorage.getItem(key + "." + scope);
          raw = copy ? JSON.stringify(JSON.parse(copy).state) : null;
        }
      } catch {
        return report(
          "Reconnect and sign in before downloading account progress.",
        );
      }
      if (!raw) return report("No saved progress found in this browser.");
      const url = URL.createObjectURL(
        new Blob([raw], { type: "application/json" }),
      );
      const a = document.createElement("a");
      a.href = url;
      a.download = "study-buddy-recovery.json";
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 30000);
      report(
        "Download requested. Keep the file safe until you verify it in Settings.",
      );
    } catch {
      report(
        "Couldn’t read browser storage. Leave this tab open and check browser permissions.",
      );
    }
  }
  return (
    <section className="panel plan narrow">
      <code>HAM RADIO / STUDY BUDDY</code>
      <h1>Study station interrupted</h1>
      <p>
        Try this page again. You can download the last saved copy before
        reloading. Changes held only in memory may be lost. Keep your browser
        data until you verify your backup.
      </p>
      <div className="actions">
        <button className="primary" onClick={retry}>
          Try again
        </button>
        <button onClick={rescue}>Download saved progress</button>
        <button onClick={() => location.reload()}>Reload page</button>
        {/* A full navigation also recovers a failed root layout. */}
        {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
        <a href="/">Back to dashboard</a>
      </div>
      <p role="status">{status}</p>
    </section>
  );
}
