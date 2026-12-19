import { useEffect, useState } from "react";
import { clockText, type Exam } from "./model";
export function Countdown({ draft }: { draft: Exam }) {
  const [now, tick] = useState(Date.now);
  useEffect(() => {
    const refresh = () => tick(Date.now());
    const timer = setInterval(refresh, 1000);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, []);
  return <>{clockText(draft, now)}</>;
}
