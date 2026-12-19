import { createHash, randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { publicSite } from "../../site";
import { schema } from "../../model";

const base = process.env.STUDY_URL;
const key = process.env.STUDY_KEY;
export const origin = process.env.STUDY_ORIGIN;
const secure = origin?.startsWith("https://");
const options = { httpOnly: true, secure, sameSite: "lax" as const, path: "/" };
export const prefix = secure ? "__Host-study-" : "study-";
const digest = (s: string) => createHash("sha256").update(s).digest();
const reply = (data: object = {}, status = 200) =>
  NextResponse.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
class Failure extends Error {
  constructor(public status: number) {
    super("Request failed");
  }
}
async function request(
  path: string,
  body?: object,
  token?: string,
  method = body ? "POST" : "GET",
) {
  if (!base || !key) throw new Failure(503);
  const r = await fetch(base + path, {
    method,
    headers: {
      apikey: key,
      "content-type": "application/json",
      ...(token ? { authorization: "Bearer " + token } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
    cache: "no-store",
    redirect: "error",
    signal: AbortSignal.timeout(12000),
  });
  if (!r.ok)
    throw new Failure(
      r.status === 429
        ? 429
        : r.status >= 500
          ? 503
          : r.status === 401
            ? 401
            : 403,
    );
  return r.status === 204 ? null : r.json();
}
type Tokens = { access_token: string; refresh_token: string };
async function session(pair?: Tokens) {
  const jar = await cookies();
  const signingIn = !!pair;
  if (!signingIn && !jar.has(prefix + "active")) throw new Failure(401);
  let access = pair?.access_token ?? jar.get(prefix + "access")?.value;
  const refresh = jar.get(prefix + "refresh")?.value;
  if (!pair && !access && refresh) {
    try {
      pair = await request("/auth/v1/token?grant_type=refresh_token", {
        refresh_token: refresh,
      });
      access = pair?.access_token;
    } catch (error) {
      if (error instanceof Failure && error.status === 403)
        throw new Failure(401);
      throw error;
    }
  }
  if (!access) throw new Failure(401);
  const member = await request("/rest/v1/rpc/is_member", {}, access);
  if (member !== true) throw new Failure(401);
  const { sub, email } = JSON.parse(
    Buffer.from(access.split(".")[1], "base64url").toString(),
  );
  // PostgREST has authenticated this token and checked live membership.
  // The preview shares Auth with production, including the OAuth callback.
  if (
    !publicSite &&
    (typeof email !== "string" ||
      digest(email.trim().toLowerCase()).toString("hex") !==
        process.env.STUDY_INVITE)
  )
    throw new Failure(401);
  const scope = digest(base + ":" + sub).toString("hex");
  // Refresh never reinstates the login marker cleared by sign-out.
  if (signingIn)
    jar.set(prefix + "active", "1", { ...options, maxAge: 60 * 60 * 24 * 14 });
  if (pair) {
    jar.set(prefix + "access", access, { ...options, maxAge: 3300 });
    jar.set(prefix + "refresh", pair.refresh_token, {
      ...options,
      maxAge: 60 * 60 * 24 * 14,
    });
  }
  return { access, scope };
}
async function signOut() {
  const jar = await cookies();
  const access = jar.get(prefix + "access")?.value;
  const refresh = jar.get(prefix + "refresh")?.value;
  let revoked = !access && !refresh;
  if (access) {
    try {
      await request("/auth/v1/logout?scope=local", {}, access);
      revoked = true;
    } catch {
      /* Try the refresh credential below. */
    }
  }
  if (!revoked && refresh) {
    try {
      const pair = await request("/auth/v1/token?grant_type=refresh_token", {
        refresh_token: refresh,
      });
      await request("/auth/v1/logout?scope=local", {}, pair.access_token);
      revoked = true;
    } catch {
      /* Clear the local marker even when the provider is unavailable. */
    }
  }
  for (const k of ["access", "refresh", "pkce", "active"])
    jar.set(prefix + k, "", { ...options, maxAge: 0 });
  return reply({ revoked });
}
export async function callback(req: Request) {
  if (
    !origin ||
    !base ||
    process.env.STUDY_GOOGLE !== "enabled" ||
    req.headers.get("host") !== new URL(origin).host
  )
    return reply({}, 403);
  const jar = await cookies(),
    verifier = jar.get(prefix + "pkce")?.value;
  jar.set(prefix + "pkce", "", { ...options, maxAge: 0 });
  const code = new URL(req.url).searchParams.get("code");
  if (code && verifier) {
    try {
      await session(
        await request("/auth/v1/token?grant_type=pkce", {
          auth_code: code,
          code_verifier: verifier,
        }),
      );
      return NextResponse.redirect(origin + "/account#signed-in", 303);
    } catch {
      /* No provider errors or codes in the redirect. */
    }
  }
  return NextResponse.redirect(origin + "/account#failed", 303);
}
// Bound per-process bursts in addition to project-wide Auth quotas.
const bursts = new Map<string, number[]>();
function limit(action: string) {
  if (bursts.size > 4096) bursts.clear();
  const now = Date.now(),
    calls = (bursts.get(action) ?? []).filter((t) => now - t < 60000);
  if (calls.length >= 12) throw new Failure(429);
  bursts.set(action, [...calls, now]);
}
export async function account(req: Request) {
  try {
    if (
      req.headers.get("x-study-recovery") === "1" &&
      !(await cookies()).has(prefix + "active")
    )
      return reply({ guest: true });
    if (!origin || !key || !base || (!publicSite && !process.env.STUDY_INVITE))
      return reply({}, 503);
    if (
      req.headers.get("origin") !== origin ||
      req.headers.get("host") !== new URL(origin).host ||
      req.headers.get("content-type") !== "application/json"
    )
      return reply({}, 403);
    const length = Number(req.headers.get("content-length"));
    if (!length || length > 2000000) return reply({}, 413);
    const { action, email, password, code, scope, expected, snapshot } =
      await req.json();
    const caller = digest(
      process.env.VERCEL
        ? req.headers.get("x-vercel-forwarded-for") || "preview"
        : "local",
    ).toString("hex");
    if (action === "logout") return await signOut();
    if (action === "google") {
      if (process.env.STUDY_GOOGLE !== "enabled") return reply({}, 503);
      limit(caller + action);
      const verifier = randomBytes(48).toString("base64url");
      (await cookies()).set(prefix + "pkce", verifier, {
        ...options,
        maxAge: 600,
      });
      const params = new URLSearchParams({
        provider: "google",
        redirect_to: origin + "/auth/callback",
        code_challenge: digest(verifier).toString("base64url"),
        code_challenge_method: "s256",
      });
      return reply({ url: base + "/auth/v1/authorize?" + params });
    }
    if (
      ["login", "signup", "recover", "verify", "reset", "resend"].includes(
        action,
      )
    ) {
      limit(caller + action);
      if (typeof email !== "string" || email.length > 254)
        return reply({}, 400);
      const address = email.trim().toLowerCase();
      if (
        ["login", "signup", "reset"].includes(action) &&
        (typeof password !== "string" ||
          password.length < 12 ||
          password.length > 72 ||
          Buffer.byteLength(password) > 72)
      )
        return reply({}, 400);
      if (
        ["verify", "reset"].includes(action) &&
        (typeof code !== "string" || !/^\d{8}$/.test(code))
      )
        return reply({}, 400);
      if (
        !publicSite &&
        digest(address).toString("hex") !== process.env.STUDY_INVITE
      )
        return reply(
          {},
          ["signup", "resend", "recover"].includes(action) ? 200 : 403,
        );
      if (action === "signup" || action === "resend" || action === "recover") {
        await request("/auth/v1/" + action, {
          email: address,
          ...(action === "signup"
            ? { password }
            : action === "resend"
              ? { type: "signup" }
              : {}),
        });
        return reply();
      }
      const pair =
        action === "login"
          ? await request("/auth/v1/token?grant_type=password", {
              email: address,
              password,
            })
          : await request("/auth/v1/verify", {
              email: address,
              token: code,
              type: action === "reset" ? "recovery" : "signup",
            });
      if (action === "reset")
        await request("/auth/v1/user", { password }, pair.access_token, "PUT");
      await session(pair);
      return reply();
    }
    const auth = await session();
    if (action === "session") return reply({ scope: auth.scope });
    if (scope !== auth.scope) return reply({}, 401);
    if (action === "pull") {
      const [row] = await request(
        "/rest/v1/study_progress?select=revision,data",
        undefined,
        auth.access,
      );
      return reply(row ?? { revision: 0, data: null });
    }
    if (action === "push" && Number.isSafeInteger(expected) && expected >= 0) {
      const parsed = schema.safeParse(snapshot);
      if (!parsed.success || parsed.data.draft || parsed.data.archivedExams)
        return reply({}, 400);
      const revision = await request(
        "/rest/v1/rpc/commit_progress",
        { expected, snapshot: parsed.data },
        auth.access,
      );
      return revision ? reply({ revision }) : reply({}, 409);
    }
    return reply({}, 400);
  } catch (e) {
    return reply({}, e instanceof Failure ? e.status : 503);
  }
}
