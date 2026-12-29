import { counter } from "./database";
import { counterConfig } from "../../count-config";
import { site } from "../../site";

// Bound database bursts without recording an address or browser identifier.
// This limit applies per warm instance, not across the whole deployment.
let minute = 0;
let requests = 0;

export async function POST(request: Request) {
  const headers = request.headers;
  const kind = headers.get("x-study-view");
  const config = counterConfig();
  if (
    !config ||
    headers.get("host") !== new URL(site).host ||
    headers.get("origin") !== site ||
    headers.get("sec-fetch-site") !== "same-origin" ||
    new URL(request.url).search ||
    headers.has("referer") ||
    headers.has("cookie") ||
    headers.has("authorization") ||
    headers.get("dnt") === "1" ||
    headers.get("sec-gpc") === "1" ||
    headers.has("transfer-encoding") ||
    headers.get("content-length") !== "0" ||
    (kind !== "arrival" && kind !== "page")
  )
    return new Response(null, { status: 403 });

  const current = Math.floor(Date.now() / 60000);
  if (current !== minute) {
    minute = current;
    requests = 0;
  }
  if (++requests > 120) return new Response(null, { status: 429 });

  try {
    await counter.increment(config, kind === "arrival");
    return new Response(null, { status: 204 });
  } catch {
    // Counts are optional. No request logging, retry or effect on study.
  }
  return new Response(null, { status: 503 });
}
