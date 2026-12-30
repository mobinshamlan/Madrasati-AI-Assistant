import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { demoRecords } from "../src/lib/tammeni/browser-demo.ts";

const dataset = JSON.parse(readFileSync(new URL("../supabase/data/madrasati-dataset.json", import.meta.url), "utf8"));
const weekday = (day: string) => new Date(`${day}T00:00:00Z`).getUTCDay();

test("on the dataset's own day, its dates are unchanged", () => {
  const { exams, attendance } = demoRecords(dataset, "reem", "2026-10-28");
  assert.deepEqual(exams.map((e) => e.exam_date), ["2026-11-01", "2026-11-03", "2026-11-09"]);
  assert.equal(attendance.at(-1)!.day, "2026-10-28");
  assert.equal(attendance.at(-1)!.note, null);
});

test("later, dates move in whole weeks: same weekday, never a future absence, always an exam ahead", () => {
  for (let n = 0; n < 400; n += 1) {
    const today = new Date(Date.UTC(2026, 9, 28 + n)).toISOString().slice(0, 10);
    for (const id of ["reem", "nawaf"]) {
      const { exams, attendance } = demoRecords(dataset, id, today);
      assert.ok(attendance.every((a) => a.day <= today), `${id} ${today}`);
      assert.ok(exams.some((e) => e.exam_date >= today), `${id} ${today}`);
      assert.equal(weekday(attendance[0].day), 0);
    }
  }
});
