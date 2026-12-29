import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { relative } from "node:path";
import { build } from "esbuild";
import { chromium } from "playwright";
import { click, ready } from "./navigation.mjs";

const base = process.env.PREVIEW || "http://127.0.0.1:3190";
assert.match(base, /^http:\/\/127\.0\.0\.1:\d+$/);
const release = "195da07a9a7e84c93a2756f2b930d2dd159d6649";
const key = "study-buddy.web.tech.1";
const scope = "c".repeat(64);
const tools = JSON.parse(readFileSync("app/catalog.json")).tools;

// Bundle each reader with its own model, schema, sync code and catalog.
// No checkout, generated fixture files, shared module state or network needed.
async function reader(revision) {
  const bundle = await build({
    stdin: {
      contents:
        'export {schema,fresh} from "./app/model";export {read,local} from "./app/sync";',
      resolveDir: process.cwd(),
    },
    bundle: true,
    platform: "node",
    format: "esm",
    write: false,
    plugins: revision
      ? [
          {
            name: "released",
            setup(b) {
              b.onLoad(
                {
                  filter:
                    /\/app\/(model\.ts|sync\.ts|outline\.ts|catalog\.json)$/,
                },
                ({ path }) => ({
                  contents: execFileSync("git", [
                    "show",
                    revision + ":" + relative(process.cwd(), path),
                  ]),
                  loader: path.endsWith(".json") ? "json" : "ts",
                }),
              );
            },
          },
        ]
      : [],
  });
  return import(
    "data:text/javascript;base64," +
      Buffer.from(bundle.outputFiles[0].contents).toString("base64")
  );
}
const old = await reader(release),
  current = await reader();
const intermediate = { ...old.fresh(), lab: 7 };
assert.equal(old.schema.safeParse(intermediate).success, false);
assert.equal(current.schema.parse(intermediate).lab, 0);
const browser = await chromium.launch({ channel: "chrome" });
try {
  for (const signed of [false, true]) {
    const c = await browser.newContext();
    let remote = { revision: 0, data: null };
    if (signed) {
      await c.addCookies([
        { name: "study-active", value: "1", httpOnly: true, url: base },
      ]);
      await c.route("**/api/account", (r) => {
        const {
          action,
          scope: id,
          snapshot,
          expected,
        } = r.request().postDataJSON();
        if (action === "session") return r.fulfill({ json: { scope } });
        assert.equal(id, scope);
        if (action === "push") {
          assert.equal(expected, remote.revision);
          assert.deepEqual(old.schema.parse(snapshot), snapshot);
          remote = { revision: remote.revision + 1, data: snapshot };
        } else assert.equal(action, "pull");
        return r.fulfill({ json: remote });
      });
    }
    const p = await c.newPage();
    p.setDefaultTimeout(8000);
    const read = async () => {
      const raw = await p.evaluate(
        (k) => localStorage.getItem(k),
        signed ? key + "." + scope : key,
      );
      const parse = (r) =>
        signed ? r.read(raw) : r.schema.parse(JSON.parse(raw));
      const save = parse(current);
      assert.deepEqual(parse(old), save);
      return signed ? save.state : save;
    };
    await p.goto(base + "/labs/multipath");
    await ready(p);
    await p.getByRole("heading", { name: tools[7], exact: true }).waitFor();
    assert.equal((await read()).lab, 0);
    await p.reload();
    await ready(p);
    for (const i of tools.keys()) {
      await p.locator(".labsMenu a").nth(i).click();
      await p.getByRole("heading", { name: tools[i], exact: true }).waitFor();
      assert.equal(
        await p.locator(".labsMenu a").nth(i).getAttribute("aria-current"),
        "true",
      );
    }
    await p.goBack();
    await p.getByRole("heading", { name: tools[6], exact: true }).waitFor();
    await p.goForward();
    await p.getByRole("heading", { name: tools[7], exact: true }).waitFor();
    await click(p, "Dashboard");
    await click(p, "Daily practice · 5");
    await p.locator(".option").first().click();
    const quiz = (await read()).quiz;
    assert.ok(quiz.pick);
    await click(p, "Settings");
    await p.getByLabel("Larger study text").check();
    if (signed)
      await p.locator("nav .status").filter({ hasText: "Saved" }).waitFor();
    const save = await read();
    assert.equal(save.large, true);
    assert.equal(save.lab, 3);
    assert.deepEqual(save.quiz, quiz);
    const downloading = p.waitForEvent("download");
    await click(p, "Export backup");
    const backup = JSON.parse(readFileSync(await (await downloading).path()));
    for (const r of [old, current]) {
      // A synced snapshot uses Dashboard. An export reflects the current view.
      assert.deepEqual(r.schema.parse(backup), { ...save, page: "Settings" });
      if (signed) {
        const synced = r.local(remote.data, r.fresh());
        assert.deepEqual(synced.quiz, quiz);
        assert.deepEqual(synced.stats, save.stats);
        assert.equal(synced.lab, 3);
      }
    }
    await c.close();
    console.log(
      signed
        ? "Account queue, pushed snapshot and backup"
        : "Guest save and backup",
      "read by",
      release,
      "and working build, 8-route UI, selected legacy lab, answer and larger text preserved PASS",
    );
  }
} finally {
  await browser.close();
}
