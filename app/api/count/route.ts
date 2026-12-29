import { counter } from "./database";
import { counterConfig } from "../../count-config";
import { site } from "../../site";

// Bound database bursts without recording an address or browser identifier.
// This limit applies per warm instance, not across the whole deployment.
let minute = 0;
let requests = 0;

// The hosting proxy can omit Content-Length on an empty POST. Require
// immediate EOF even when the sender claims zero bytes. Never buffer a body.
async function emptyBody(request: Request) {
  // NextRequestAdapter omits the body when the connection already closed.
  if (request.signal.aborted || request.bodyUsed) return false;
  if (!request.body) return true;
  if (request.body.locked) return false;
  const reader = request.body.getReader();
  const cancel = () => {
    // Cancellation may itself stall. Do not wait on the underlying source.
    void reader.cancel().catch(() => {});
  };
  request.signal.addEventListener("abort", cancel, { once: true });
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      reader.read().then(({ done }) => done),
      new Promise<false>((resolve) => {
        timer = setTimeout(() => resolve(false), 500);
      }),
    ]);
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
    request.signal.removeEventListener("abort", cancel);
    if (!request.signal.aborted) cancel();
    reader.releaseLock();
  }
}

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
    (headers.has("content-length") && headers.get("content-length") !== "0") ||
    (kind !== "arrival" && kind !== "page") ||
    !(await emptyBody(request)) ||
    // A cancelled read can resolve with done=true, just like normal EOF.
    request.signal.aborted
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
