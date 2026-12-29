"use client";

import { useEffect, useState } from "react";
import { countPreference, optOutKey } from "./traffic";

export function CountChoice() {
  const [preference, setPreference] = useState<string>("checking");
  useEffect(() => {
    function update() {
      setPreference(countPreference());
    }
    update();
    window.addEventListener("storage", update);
    return () => window.removeEventListener("storage", update);
  }, []);
  function change() {
    try {
      if (preference === "off") localStorage.removeItem(optOutKey);
      else localStorage.setItem(optOutKey, "1");
      setPreference(countPreference());
    } catch {
      setPreference("failed");
    }
  }
  return (
    <>
      <p role="status">
        {preference === "signal"
          ? "Your browser privacy signal blocks public counts."
          : preference === "blocked"
            ? "Storage is unavailable. Counts are off."
            : preference === "failed"
              ? "Could not save this change. Turn on Do Not Track or Global Privacy Control to block counts."
              : preference === "off"
                ? "You opted out in this browser."
                : preference === "on"
                  ? "This browser allows public counts."
                  : "Checking your preference…"}
      </p>
      {(preference === "on" || preference === "off") && (
        <button type="button" onClick={change}>
          {preference === "off"
            ? "Allow public page counts"
            : "Opt out of public page counts"}
        </button>
      )}
    </>
  );
}
