import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { randomBytes } from "node:crypto";

const load = createRequire(import.meta.url);
const origin = "https://hamradiostudy.org";
const email = "learner@example.invalid";
const password = randomBytes(24).toString("hex");
const host = new URL(origin).host;
const calls: string[] = [];
const send = (action: string, source = origin) => {
  const body = JSON.stringify({ action, email, password });
  return new Request(origin + "/api/account", {
    method: "POST",
    headers: {
      origin: source,
      host,
      "content-type": "application/json",
      "content-length": String(body.length),
    },
    body,
  });
};

test("production registration reaches only the configured provider and respects request limits", async (t) => {
  Object.assign(process.env, {
    STUDY_URL: "https://provider.invalid",
    STUDY_KEY: "fixture",
    STUDY_ORIGIN: origin,
    VERCEL_ENV: "production",
  });
  delete process.env.STUDY_INVITE;
  delete process.env.STUDY_GOOGLE;
  t.mock.method(globalThis, "fetch", async (url: string) => {
    calls.push(url);
    return Response.json({});
  });
  const { account } = load("../app/api/account/server.ts");
  assert.equal(
    (await account(send("signup", "https://other.invalid"))).status,
    403,
  );
  assert.equal((await account(send("google"))).status, 503);
  assert.equal(calls.length, 0);
  for (let i = 0; i < 12; i++)
    assert.equal((await account(send("signup"))).status, 200);
  assert.equal((await account(send("signup"))).status, 429);
  assert.deepEqual(
    calls,
    Array(12).fill("https://provider.invalid/auth/v1/signup"),
  );
  const urls = load("../app/sitemap.ts")
    .default()
    .map((r: { url: string }) => r.url);
  assert.equal(new Set(urls).size, urls.length);
  assert.equal(
    urls.filter((url: string) => url.startsWith(origin + "/course/")).length,
    35,
  );
  assert.ok(
    !urls.some((url: string) => /account|results|settings|session|flashcards/.test(url)),
  );
  assert.equal(
    load("../app/robots.ts").default().sitemap,
    origin + "/sitemap.xml",
  );
});
