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
  // An empty POST can arrive through the host without Content-Length.
  function streamed(
    body: ReadableStream<Uint8Array> | null,
    length?: string,
    extra: Record<string, string> = {},
  ) {
    return POST(
      new Request(site + "/api/count", {
        method: "POST",
        headers: {
          host: "hamradiostudy.org",
          origin: site,
          "sec-fetch-site": "same-origin",
          "x-study-view": "page",
          ...(length === undefined ? {} : { "content-length": length }),
          ...extra,
        },
        body,
        duplex: "half",
      } as RequestInit),
    );
  }
  const empty = () => new ReadableStream<Uint8Array>({
    start(controller) { controller.close(); },
  });
  const payload = () => new ReadableStream<Uint8Array>({
    start(controller) { controller.enqueue(Uint8Array.of(1)); },
  });
  assert.equal((await streamed(null)).status, 204);
  assert.equal((await streamed(empty())).status, 204);
  assert.equal((await streamed(empty(), "0")).status, 204);
  assert.deepEqual(calls, [true, false, false, false, false]);
  for (const length of ["", "00", "+0", "0, 0", "bogus", "1"])
    assert.equal((await streamed(empty(), length)).status, 403);
  for (const length of [undefined, "0"]) {
    assert.equal((await streamed(payload(), length)).status, 403);
    const broken = new ReadableStream<Uint8Array>({
      start(controller) { controller.error(new Error("fixture")); },
    });
    assert.equal((await streamed(broken, length)).status, 403);
  }
  let cancelled = false;
  const stalled = new ReadableStream<Uint8Array>({
    cancel() { cancelled = true; },
  });
  assert.equal((await streamed(stalled)).status, 403);
  assert.equal(cancelled, true);
  for (const key of ["dnt", "sec-gpc", "cookie", "authorization", "referer", "transfer-encoding"])
    assert.equal((await streamed(empty(), undefined, { [key]: "1" })).status, 403);
  assert.equal(calls.length, 5);

  // Use the installed adapter with a controlled stream so EOF and disconnect
  // can be scheduled deterministically, without a real socket or database.
  const { NextRequestAdapter } = load(
    "next/dist/server/web/spec-extension/adapters/next-request",
  );
  for (const length of [undefined, "0"]) {
    for (const phase of ["before", "reading", "eof", "complete"]) {
      await t.test(`adapter: ${phase}, length ${length ?? "absent"}`, async () => {
        const abort = new AbortController();
        let stream!: ReadableStreamDefaultController<Uint8Array>;
        let cancelled = false;
        const body = new ReadableStream<Uint8Array>({
          start(controller) { stream = controller; },
          cancel() { cancelled = true; },
        });
        if (phase === "before") {
          stream.enqueue(Uint8Array.of(1));
          abort.abort();
        }
        const request: Request = NextRequestAdapter.fromNodeNextRequest(
          {
            method: "POST",
            url: site + "/api/count",
            headers: {
              host: "hamradiostudy.org",
              origin: site,
              "sec-fetch-site": "same-origin",
              "x-study-view": "page",
              ...(length === undefined ? {} : { "content-length": length }),
            },
            body,
          },
          abort.signal,
        );
        assert.equal(request.body === null, phase === "before");
        const before = calls.length;
        const pending = POST(request);
        if (phase !== "before") assert.ok(request.body?.locked);
        if (phase === "reading") {
          abort.abort();
          // A late EOF must not make an aborted read look successful.
          if (!cancelled) stream.close();
        } else if (phase !== "before") {
          stream.close();
          if (phase === "eof") abort.abort();
        }
        const result = await pending;
        const valid = phase === "complete";
        assert.equal(calls.length - before, valid ? 1 : 0);
        assert.equal(result.status, valid ? 204 : 403);
        assert.ok(!request.body?.locked);
        if (phase === "reading") assert.ok(cancelled);
      });
    }
  }
  const beforeBurst = calls.length;
  t.mock.method(Date, "now", () => 60000);
  for (let i = 0; i < 120; i++) assert.equal(await send(), 204);
  assert.equal(await send(), 429);
  assert.equal(calls.length, beforeBurst + 120);
});
