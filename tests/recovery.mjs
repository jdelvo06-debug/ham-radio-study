import { ready, click } from "./navigation.mjs";
import { chromium, firefox } from "playwright";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const url = process.env.PREVIEW || "http://127.0.0.1:3187";
const b = await chromium.launch({ channel: "chrome" });
const key = "study-buddy.web.tech.1";
const state = (p) =>
  p.evaluate((k) => JSON.parse(localStorage.getItem(k)), key);

const settings = async (p) => {
  await p.goto(url);
  await ready(p);
  await click(p, "Settings");
};
const download = async (p, name = "Export backup") => {
  const wait = p.waitForEvent("download");
  await click(p, name);
  return JSON.parse(readFileSync(await (await wait).path()));
};
const upload = (p, backup) =>
  p.locator("input[type=file]").setInputFiles({
    name: "transfer.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(backup)),
  });
let ff;
try {
  const c = await b.newContext();
  c.setDefaultTimeout(6000);
  const older = await c.newPage();
  await settings(older);
  const newer = await c.newPage();
  await newer.goto(url);
  await ready(newer);
  const initial = await state(older);
  const legacy = {
    ...initial,
    checks: { T1A: "C" },
    done: ["T1A"],
    lesson: "T1B",
  };
  delete legacy.labOrigin;
  for (const old of [
    legacy,
    { ...legacy, checks: {}, done: [], lesson: "T1A" },
  ]) {
    const p = await b.newPage();
    p.setDefaultTimeout(5000);
    await settings(p);
    await p.evaluate(
      ([key, data]) => localStorage.setItem(key, JSON.stringify(data)),
      [key, old],
    );
    await p.reload();
    await p.getByText("Progress backup").waitFor();
    assert.equal(await p.locator("p.warning").count(), 0);
    const migrated = await download(p);
    assert.equal(migrated.labOrigin, null);
    assert.deepEqual(migrated.checks, old.done.length ? { T1A01: "C" } : {});
    assert.deepEqual(migrated.done, old.done);
    await click(p, "Reset all progress");
    await click(p, "Confirm reset");
    await upload(p, old);
    await click(p, "Confirm restore");
    assert.deepEqual(await state(p), migrated);
    await upload(p, { ...old, checks: { T1A: "A", T1A01: "B" } });
    await p.getByText(/Invalid or incompatible/).waitFor();
    assert.deepEqual(await state(p), migrated);
    await p.close();
  }
  console.log(
    "Early web v1 blank/completed startup, export, import and mixed-shape rejection PASS",
  );
  await click(newer, "Dashboard");
  await click(newer, "Start course");
  await click(newer, "Complete & continue");
  await older
    .locator(".warning")
    .filter({ hasText: /Saved progress changed elsewhere/ })
    .waitFor();
  const latest = await download(older);
  assert.deepEqual(latest.done, ["T1A"]);
  assert.deepEqual((await download(older, "Export this tab only")).done, []);
  older.on("dialog", (d) => d.accept());
  await click(older, "Reset all progress");
  await click(older, "Confirm reset");
  await older.getByText(/Reset blocked/).waitFor();
  await upload(older, initial);
  await click(older, "Confirm restore");
  await older.getByText(/Restore blocked/).waitFor();
  assert.deepEqual(await state(newer), latest);
  console.log(
    "Two tabs PASS newer export, stale recovery, blocked destructive reset and restore",
  );
  for (const action of ["reset", "restore"]) {
    const ctx = await b.newContext();
    const p = await ctx.newPage();
    await settings(p);
    const other = await ctx.newPage();
    await other.goto(url + "/settings");
    await ready(other);
    if (action === "reset") await click(p, "Reset all progress");
    else await upload(p, latest);
    await p.locator("dialog[open]").waitFor();
    await other.locator("input[type=checkbox]").check({ timeout: 3000 });
    assert.ok((await state(other)).large);
    await click(p, "Confirm " + action);
    await p.getByText(/blocked. Export this tab/).waitFor({ timeout: 3000 });
    assert.equal((await state(p)).large, true);
    assert.deepEqual((await state(p)).done, []);
    await ctx.close();
    console.log("New write while " + action + " confirmation open PASS");
  }
  ff = await firefox.launch();
  const firefoxContext = await ff.newContext();
  const f = await firefoxContext.newPage();
  f.setDefaultTimeout(5000);
  f.on("dialog", (d) => d.accept());
  await settings(f);
  await upload(f, latest);
  await click(f, "Confirm restore");
  await f.getByText(/Backup loaded/).waitFor();
  await f.reload();
  await ready(f);
  assert.deepEqual((await state(f)).done, ["T1A"]);
  assert.equal((await state(f)).lesson, "T1B");
  console.log("Chrome export to Firefox restore and refresh PASS");
  await upload(f, legacy);
  await click(f, "Confirm restore");
  await f.reload();
  await ready(f);
  assert.equal((await state(f)).checks.T1A01, "C");
  const otherFirefox = await f.context().newPage();
  await settings(otherFirefox);
  await click(f, "Reset all progress");
  await otherFirefox.getByRole("checkbox").check();
  await click(f, "Confirm reset");
  await f.getByText(/Reset blocked/).waitFor();
  assert.ok((await state(f)).large);
  assert.equal((await state(f)).checks.T1A01, "C");
  console.log("Firefox legacy import, reload, second-tab protection PASS");
  const memory = await b.newPage();
  await memory.addInitScript(() => {
    Storage.prototype.setItem = () => {
      throw Error("quota");
    };
  });
  await memory.goto(url);
  await click(memory, "Start course");
  await click(memory, "Complete & continue");
  await click(memory, "Settings");
  assert.deepEqual((await download(memory, "Export this tab only")).done, [
    "T1A",
  ]);
  console.log("Quota recovery download PASS");
  const exam = await b.newPage();
  exam.setDefaultTimeout(6000);
  await exam.goto(url);
  await click(exam, "Practice exam");
  await exam.locator("select").selectOption("1");
  await click(exam, "Start exam");
  const draft = (await state(exam)).draft;
  await exam.evaluate((end) => {
    const real = Date.now;
    const delta = end - real() - 2000;
    Date.now = () => real() + delta;
  }, draft.end);
  await click(exam, "Discard draft");
  await exam.getByText("Confirm discard").waitFor();
  await exam.waitForSelector("h1:focus");
  assert.equal((await state(exam)).history.length, 1);
  await exam.addInitScript(() => {
    const real = Date.now;
    Date.now = () => real() - 360000;
  });
  await exam.reload();
  await ready(exam);
  assert.equal((await state(exam)).history.length, 1);
  assert.equal(await exam.locator("p[role=alert]").count(), 0);
  console.log(
    "Expiration during nonblocking discard dialog, results focus and six-minute clock rollback PASS",
  );
  const cards = await b.newPage();
  await cards.clock.install();
  await cards.goto(url);
  await cards.locator("nav").getByText("Flashcards", { exact: true }).click();
  await cards.getByText(/Flashcards · 409/).click();
  await click(cards, "Reveal answer");
  await click(cards, "Again");
  await click(cards, "Pause session");
  await ready(cards);
  assert.equal(await cards.getByText(/Due cards · 0/).count(), 1);
  await cards.clock.fastForward(602000);
  await cards.getByText(/Due cards · 1/).waitFor({ timeout: 3000 });
  console.log("10 minute spaced retry becomes available PASS");
} finally {
  await ff?.close();
  await b.close();
}
