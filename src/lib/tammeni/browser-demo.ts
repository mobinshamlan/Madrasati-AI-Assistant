// The demo without its database. When the server cannot sign the fictional parent in, the visitor gets
// the same two children from the bundled dataset, and their choices stay in this browser only.
// Nothing is sent anywhere, and no real account or permission is involved.
import { addDays, riyadhDay } from "./evaluate.ts";
import { PREFERENCE_COLUMNS, type PreferencesRow } from "./preferences-row.ts";

const ACTIVE_KEY = "tammeni:browser-demo";
const PREFERENCES_KEY = "tammeni:browser-demo:preferences:";
const CHILDREN = ["reem", "nawaf"];
/** The dataset's own "today". Its dates move forward from here in whole weeks, so weekdays still match. */
const DATASET_DAY = "2026-10-28";

type Dataset = {
  students: {
    id: string;
    name: string;
    firstName: string;
    grade: string;
    stage: string;
    classroom: string;
    school: string;
    attendance: {
      termLabel: string;
      schoolDays: number;
      present: number;
      absent: number;
      late: number;
      excused: number;
      week: { day: string; date: string; status: string; note?: string }[];
    };
    exams: { subject: string; kind: string; hijri: string; period: string }[];
    grades: { subject: string; assessment: string; score: number; outOf: number; date: string }[];
    announcements: { title: string; body: string; date: string; tag: string }[];
  }[];
};

// ---------- the session marker ----------

export function browserDemoActive(): boolean {
  try {
    return window.localStorage.getItem(ACTIVE_KEY) === "1";
  } catch {
    return false;
  }
}

/** False when this browser blocks storage, so the caller can show its own error. */
export function setBrowserDemo(active: boolean): boolean {
  try {
    if (active) window.localStorage.setItem(ACTIVE_KEY, "1");
    else window.localStorage.removeItem(ACTIVE_KEY);
    return true;
  } catch {
    return false;
  }
}

// ---------- the children and their records, shaped like the database rows ----------

const hijriFormat = new Intl.DateTimeFormat("en-u-ca-islamic-umalqura-nu-latn", { timeZone: "UTC", day: "2-digit", month: "2-digit", year: "numeric" });
function hijriOf(day: string) {
  const p = Object.fromEntries(hijriFormat.formatToParts(new Date(`${day}T00:00:00Z`)).map((x) => [x.type, x.value]));
  return `${p.day}/${p.month}/${parseInt(p.year, 10)}`;
}

/** Moves a dataset date ("21/05/1448") to the same weekday near today. */
function mover(today: string) {
  const days = (Date.parse(today) - Date.parse(DATASET_DAY)) / 86_400_000;
  const shift = Math.max(0, Math.floor(days / 7) * 7);
  const known = new Map<string, string>();
  for (let n = -60; n <= 60; n++) {
    const day = addDays(DATASET_DAY, n);
    known.set(hijriOf(day), addDays(day, shift));
  }
  return (hijri: string) => {
    const day = known.get(hijri);
    if (!day) throw new Error(`Unknown dataset date: ${hijri}`);
    return day;
  };
}

export function demoRecords(dataset: Dataset, id: string, today: string) {
  const student = dataset.students.find((s) => s.id === id);
  if (!student) throw new Error(`Unknown demo student: ${id}`);
  const move = mover(today);
  const { termLabel, schoolDays, present, absent, late, excused, week } = student.attendance;
  const year = termLabel.match(/\d{4}/)?.[0];
  return {
    terms: [{ term_label: termLabel, school_days: schoolDays, present, absent, late, excused }],
    attendance: week.map((w) => ({
      day: move(`${w.date}/${year}`),
      status: w.status,
      // "اليوم" was only true on the dataset's own day.
      note: w.note && w.note !== "اليوم" ? w.note : null,
      hijri_text: null as string | null,
      origin: "import",
    })),
    exams: student.exams.map((e) => ({
      subject: e.subject,
      kind: e.kind,
      exam_date: move(e.hijri),
      start_time: null as string | null,
      period_label: e.period as string | null,
      hijri_text: null as string | null,
      status: "scheduled",
      origin: "import",
    })),
    grades: student.grades.map((g) => ({
      subject: g.subject,
      assessment: g.assessment,
      score: g.score,
      out_of: g.outOf,
      published_on: move(g.date),
      hijri_text: null as string | null,
      origin: "import",
    })),
    announcements: student.announcements.map((n) => ({
      title: n.title,
      body: n.body.replace(/\d{2}\/\d{2}\/\d{4}/g, (date) => hijriOf(move(date))),
      tag: n.tag as string | null,
      display_date: hijriOf(move(n.date)) as string | null,
    })),
  };
}

// Loaded only when the browser demo is used.
const loadDataset = async () => (await import("../../../supabase/data/madrasati-dataset.json")).default as Dataset;

export async function browserDemoStudents() {
  const { students } = await loadDataset();
  return CHILDREN.map((id) => students.find((s) => s.id === id)!).map((s) => ({
    dbId: s.id,
    id: s.id,
    name: s.name,
    firstName: s.firstName,
    grade: s.grade,
    stage: s.stage,
    classroom: s.classroom,
    school: s.school,
  }));
}

export async function browserDemoRecords(id: string) {
  return demoRecords(await loadDataset(), id, riyadhDay(new Date()));
}

// ---------- the choices, kept in this browser ----------

export function readBrowserPreferences(id: string): PreferencesRow | null {
  const raw = window.localStorage.getItem(PREFERENCES_KEY + id);
  if (!raw) return null;
  try {
    const row = JSON.parse(raw) as Record<string, unknown> | null;
    // A half-written or older record counts as "nothing saved yet".
    return row && PREFERENCE_COLUMNS.split(", ").every((column) => column in row) ? (row as PreferencesRow) : null;
  } catch {
    return null;
  }
}

export function writeBrowserPreferences(id: string, row: Omit<PreferencesRow, "updated_at"> | null): boolean {
  try {
    if (row) window.localStorage.setItem(PREFERENCES_KEY + id, JSON.stringify({ ...row, updated_at: new Date().toISOString() }));
    else window.localStorage.removeItem(PREFERENCES_KEY + id);
    return true;
  } catch {
    return false;
  }
}
