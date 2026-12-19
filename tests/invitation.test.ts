import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { createHash, randomBytes } from "node:crypto";

const load = createRequire(import.meta.url);
test("protected preview rejects other verified accounts after public launch", async (t) => {
  const origin = "https://preview.invalid";
  Object.assign(process.env, {
    STUDY_URL: "https://provider.invalid",
    STUDY_KEY: "fixture",
    STUDY_ORIGIN: origin,
    STUDY_INVITE: createHash("sha256")
      .update("invited@example.invalid")
      .digest("hex"),
    VERCEL_ENV: "preview",
  });
  let calls = 0;
  const token =
    "fixture." +
    Buffer.from(
      JSON.stringify({ sub: "fixture", email: "another@example.invalid" }),
    ).toString("base64url") +
    ".fixture";
  t.mock.method(globalThis, "fetch", async (url: string) => {
    calls++;
    return Response.json(
      url.endsWith("is_member")
        ? true
        : { access_token: token, refresh_token: "fixture" },
    );
  });
  t.mock.method(load("next/headers"), "cookies", async () => ({
    get: () => undefined,
    set: assert.fail,
  }));
  const { account } = load("../app/api/account/server.ts");
  async function run(email: string) {
    const body = JSON.stringify({
      action: "login",
      email,
      password: randomBytes(24).toString("hex"),
    });
    return account(
      new Request(origin + "/api/account", {
        method: "POST",
        headers: {
          origin,
          host: "preview.invalid",
          "content-length": String(body.length),
          "content-type": "application/json",
        },
        body,
      }),
    );
  }
  assert.equal((await run("another@example.invalid")).status, 403);
  assert.equal(calls, 0);
  assert.equal((await run("invited@example.invalid")).status, 401);
  assert.equal(calls, 2);
  assert.equal(load("../app/robots.ts").default().rules.disallow, "/");
});
