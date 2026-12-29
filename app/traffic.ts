import { course } from "./outline";
import { site } from "./site";

// No dynamic slugs, account flows, exam drafts, session screens or lookup text.
const pages = new Set([
  "/",
  "/course",
  ...course.map(({ id }) => "/course/" + id),
  "/labs",
  "/labs/ohms-law",
  "/labs/wavelength",
  "/labs/circuit-explorer",
  "/practice",
  "/cram",
  "/cram/bands",
  "/cram/questions",
  "/cram/glossary",
  "/resources",
]);

export const optOutKey = "study-public-counts-off";
export function countPreference() {
  if (
    navigator.doNotTrack === "1" ||
    ("globalPrivacyControl" in navigator && navigator.globalPrivacyControl)
  )
    return "signal";
  try {
    return localStorage.getItem(optOutKey) === null ? "on" : "off";
  } catch {
    return "blocked";
  }
}

export function countPublicPages() {
  let previous: string | undefined;
  return (path: string) => {
    if (path === previous) return;
    const first = previous === undefined;
    previous = path;
    if (
      !pages.has(path) ||
      location.origin !== site ||
      path !== location.pathname ||
      location.search ||
      location.hash ||
      window.top !== window ||
      navigator.webdriver ||
      countPreference() !== "on" ||
      /bot|spider|crawler|headless|lighthouse|playwright|preview/i.test(
        navigator.userAgent,
      )
    )
      return;

    const navigation = performance.getEntriesByType("navigation")[0] as
      PerformanceNavigationTiming | undefined;
    const arrival =
      first &&
      navigation?.type === "navigate" &&
      !document.referrer.startsWith(site + "/");
    // No retries, identifiers, tracking storage, request body or page URL.
    void fetch("/api/count", {
      method: "POST",
      headers: { "X-Study-View": arrival ? "arrival" : "page" },
      credentials: "omit",
      referrerPolicy: "no-referrer",
      cache: "no-store",
      redirect: "error",
      keepalive: true,
    }).catch(() => {});
  };
}
