import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const load = createRequire(import.meta.url);

test("only opted-in production forwards a single aggregate boolean", async (t) => {
  const site = "https://hamradiostudy.org";
  Object.assign(process.env, {
    VERCEL_ENV: "production",
    STUDY_ORIGIN: site,
    STUDY_URL: "https://aaaaaaaaaaaaaaaaaaaa.supabase.co",
    STUDY_COUNT_HOST: "aws-0-fixture.pooler.supabase.com",
    STUDY_COUNT_PASSWORD: "fixture",
    STUDY_KEY: "fixture",
    STUDY_COUNTS: "",
  });
  const { POST } = load("../app/api/count/route.ts");
  const calls: boolean[] = [];
  const database = load("../app/api/count/database.ts").counter;
  t.mock.method(
    database,
    "increment",
    async (config: object, arrival: boolean) => {
      assert.deepEqual(config, {
        host: "aws-0-fixture.pooler.supabase.com",
        username: "study_counter.aaaaaaaaaaaaaaaaaaaa",
        password: "fixture",
      });
      calls.push(arrival);
    },
  );
  async function send(extra: Record<string, string> = {}, query = "") {
    const res = await POST(
      new Request(site + "/api/count" + query, {
        method: "POST",
        headers: {
          host: "hamradiostudy.org",
          origin: site,
          "sec-fetch-site": "same-origin",
          "x-study-view": "arrival",
          "content-length": "0",
          ...extra,
        },
      }),
    );
    return res.status;
  }
  assert.equal(await send(), 403);
  process.env.STUDY_COUNTS = "enabled";
  process.env.STUDY_COUNT_PASSWORD = "";
  assert.equal(await send(), 403);
  process.env.STUDY_COUNT_PASSWORD = "fixture";
  for (const [key, value] of Object.entries({
    host: "preview.invalid",
    origin: "https://other.invalid",
    "sec-fetch-site": "cross-site",
    referer: site + "/account",
    cookie: "fixture",
    authorization: "fixture",
    "x-study-view": "unsafe",
    dnt: "1",
    "sec-gpc": "1",
    "content-length": "1",
    "transfer-encoding": "chunked",
  }))
    assert.equal(await send({ [key]: value }), 403, key);
  assert.equal(await send({}, "?fixture"), 403);
  assert.deepEqual(calls, []);
  assert.equal(await send(), 204);
  assert.equal(await send({ "x-study-view": "page" }), 204);
  assert.deepEqual(calls, [true, false]);
  t.mock.method(Date, "now", () => 60000);
  for (let i = 0; i < 120; i++) assert.equal(await send(), 204);
  assert.equal(await send(), 429);
  assert.equal(calls.length, 122);
});
