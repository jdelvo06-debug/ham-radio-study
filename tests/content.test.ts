import test from "node:test";
import assert from "node:assert/strict";
import { teaching, followup } from "../app/notes";
import { bank } from "../app/bank";
import { groups, fresh, record, schema } from "../app/model";
import { course } from "../app/course";
test("first and follow-up checks belong to each lesson and contextual notes cover the full review list", () => {
  const targets =
    "T1A06 07 09,T1B07 08 12,T1C04 06,T1D01 03 04 06 07 09 11,T1F01 06 11,T2B03 06 08 12,T2C08,T3A02 07 12,T3C07,T4A10 11 12,T4B11,T6A10 11,T6D03,T7B08 09,T7C10 11,T7D08 09,T8A02 04 10,T8B06,T8D04 10 12,T9A09,T9B07 10,T0A03 08,T0B05 07 08,T0C02"
      .split(",")
      .flatMap((row) =>
        row
          .slice(3)
          .split(" ")
          .map((suffix) => row.slice(0, 3) + suffix),
      );
  const noted = teaching.flatMap((t) => t.ids);
  assert.equal(targets.length, 56);
  for (const id of targets) assert.ok(noted.includes(id), id);
  for (const id of noted) assert.ok(bank[id]);
  for (const group of groups) {
    assert.ok(bank[group + "01"]);
    assert.ok(followup(group).startsWith(group));
    assert.notEqual(followup(group), group + "01");
  }
});
test("operational limits, schematic shapes and calculations stay explicit", () => {
  const topics: Record<string, string[]> = {
    T1D: ["ITU", "97.211", "1 W", "97.113(b)"],
    T1F: ["both station calls", "inspection", "control point", "eligibility"],
    T4A: ["55.2 W", "12 A", "manual"],
    T8D: ["IEEE 802.11", "WSJT-X"],
    T0C: ["30 minutes", "6 minutes", "training", "non-household"],
    T7B: ["146 MHz", "292 MHz"],
    T7C: ["25 Ω", "larger by smaller"],
    T7D: ["second case"],
    T8B: ["436.008", "V/U"],
    T9B: ["10^(−1/10)"],
  };
  for (const [id, phrases] of Object.entries(topics)) {
    const text =
      JSON.stringify(course.find((g) => g.id === id)) +
      teaching
        .filter((t) => t.group === id)
        .map((t) => t.text)
        .join(" ");
    for (const phrase of phrases) assert.ok(text.includes(phrase), phrase);
  }
  for (const [id, phrase] of Object.entries({
    T1D09: "97.113(b)",
    T1E02: "97.209",
    T1F07: "both calls",
    T6C04: "domed",
    T6C06: "curved",
    T6C10: "horizontal",
    T9B08: "reflected wave",
    T0A06: "verify",
    T0B07: "rescue",
    T0C08: "all accessible",
    T2C09: "unavailable",
    T0B06: "voltage",
  }))
    assert.ok(bank[id].explanation.includes(phrase), id);
  assert.equal(bank.T1D09.ref, "[97.113(5)(b)]");
});
test("due intervals and saturation remain serializable", () => {
  let state = fresh();
  for (const days of [0, 1, 3, 7, 14, 30, 30]) {
    if (state.stats.T1A01) state.stats.T1A01.due = Date.now();
    const before = Date.now();
    state = record(state, "T1A01", days !== 0);
    const expected = days ? days * 86400000 : 600000;
    const due = state.stats.T1A01.due;
    assert.ok(before + expected <= due && due <= Date.now() + expected);
  }
  state.stats.T1A01.tries = 1000000000;
  assert.ok(schema.safeParse(record(state, "T1A01", true)).success);
});
test("space and model commands and the purpose of a dummy load precede checks", () => {
  assert.ok(
    teaching.some(
      (n) =>
        n.group === "T1D" && n.text.includes("space stations or model craft"),
    ),
  );
  assert.ok(
    course.some((g) => g.id === "T7C" && g.second.includes("avoid radiating")),
  );
});
import { plates } from "../app/illustrations";
test("T0A hot and neutral stay separate until the load", () => {
  assert.ok(plates.T0A.lines.includes("M239 39H355M355 95H117"));
  assert.ok(plates.T0A.accent.includes("M355 39H393"));
  assert.ok(plates.T0A.accent.endsWith("V95H355"));
});

test("compact route catalog matches every scoring key, withdrawal and lesson", async () => {
  const { course: lessons, pool } = await import("../app/outline");
  const { course } = await import("../app/course");
  assert.deepEqual(
    lessons,
    course.map(({ id, title, tool }) => ({ id, title, tool })),
  );
  assert.deepEqual(
    pool,
    Object.values(bank).map(({ id, correctAnswer, ...row }) => ({
      id,
      correctAnswer,
      ...("withdrawn" in row && row.withdrawn ? { withdrawn: true } : {}),
    })),
  );
});
