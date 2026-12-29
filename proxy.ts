import { publicSite } from "./app/site";
import crypto from "node:crypto";
import { course } from "./app/outline";
import { NextRequest, NextResponse } from "next/server";
export function proxy(request: NextRequest) {
  if (
    process.env.VERCEL &&
    ((!publicSite && process.env.VERCEL_ENV !== "preview") ||
      !process.env.STUDY_ORIGIN ||
      request.headers.get("host") !== new URL(process.env.STUDY_ORIGIN).host)
  ) {
    return new NextResponse("Private preview", {
      status: 403,
      headers: { "Cache-Control": "no-store" },
    });
  }
  const nonce = crypto.randomBytes(18).toString("base64");
  const dev = process.env.NODE_ENV === "development";
  const policy = [
    "default-src 'self'",
    "script-src 'nonce-" +
      nonce +
      "' 'strict-dynamic'" +
      (dev ? " 'unsafe-eval'" : ""),
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "worker-src 'self'",
    "object-src 'none'",
    "base-uri 'none'",
    "frame-ancestors 'none'",
    "form-action 'self'",
  ].join("; ");
  const headers = new Headers(request.headers);
  headers.set("Content-Security-Policy", policy);
  headers.set("x-nonce", nonce);
  // Reject unknown groups before the dynamic route starts to stream. A
  // notFound() during metadata rendering can otherwise return script-only HTML.
  const pathname = request.nextUrl.pathname;
  const missing =
    pathname.startsWith("/course/") &&
    !course.some(({ id }) => pathname === "/course/" + id);
  const response = missing
    ? NextResponse.rewrite(new URL("/missing-lesson", request.url), {
        status: 404,
        request: { headers },
      })
    : NextResponse.next({ request: { headers } });
  response.headers.set("Content-Security-Policy", policy);
  if (
    !publicSite ||
    missing ||
    /^\/(api|auth|account|settings|exam\/results|practice\/(session|flashcards))(\/|$)/.test(
      pathname,
    )
  )
    response.headers.set("X-Robots-Tag", "noindex");
  const asset =
    /^\/(?:t[123]\.jpg|study-pack\/(?:app\.js|style\.css|icon-(?:192|512)\.png))$/.test(
      pathname,
    );
  if (asset || pathname === "/study-sw.js")
    response.headers.set("X-Robots-Tag", "noindex");
  response.headers.set(
    "Cache-Control",
    asset ? "public, max-age=0, must-revalidate" : "private, no-store",
  );
  // Explicit opt-in for a future TLS host. Never infer authorization from a forwarded header.
  if (
    !dev &&
    request.nextUrl.protocol === "https:" &&
    request.nextUrl.hostname === process.env.STUDY_HTTPS_HOST
  )
    response.headers.set("Strict-Transport-Security", "max-age=31536000");
  return response;
}

export const config = { matcher: "/((?!_next/static/|_next/image/).*)" };
