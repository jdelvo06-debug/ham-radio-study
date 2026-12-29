"use client";
import { useEffect, useState } from "react";
const key = "study-appearance";
export function Appearance() {
  const [theme, select] = useState("system"),
    [warning, warn] = useState(false);
  useEffect(() => {
    const restore = () => {
      try {
        const raw = localStorage.getItem(key);
        const value = raw === "light" || raw === "dark" ? raw : "system";
        document.documentElement.dataset.theme = value;
        select(value);
      } catch {
        warn(true);
      }
    };
    const changed = (event: StorageEvent) => {
      if (!event.key || event.key === key) restore();
    };
    restore();
    window.addEventListener("storage", changed);
    return () => window.removeEventListener("storage", changed);
  }, []);
  return (
    <>
      <label>
        Appearance
        <select
          value={theme}
          onChange={(e) => {
            const value = e.target.value;
            select(value);
            document.documentElement.dataset.theme = value;
            try {
              localStorage.setItem(key, value);
              warn(false);
            } catch {
              warn(true);
            }
          }}
        >
          <option value="system">Automatic · follow system</option>
          <option value="light">Light</option>
          <option value="dark">Dark</option>
        </select>
      </label>
      {warning && (
        <small role="status">
          Theme applies only to this tab while storage is unavailable.
        </small>
      )}
    </>
  );
}
