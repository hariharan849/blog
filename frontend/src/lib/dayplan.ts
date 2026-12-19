import "server-only";
import { feedApi, feedConfigured } from "./feed";
import { kv, KEY_PREFIX } from "./kv";
import { getLessons } from "./posts";
import { getRoadmap } from "./roadmap";
import { getTodos } from "./todos";

/**
 * Daily goals and time blocking for /admin/today (private, Upstash Redis).
 *
 * Each morning (Vercel cron, after the 6 AM lesson run) the planner ranks the
 * newest Daily Dose items against the in-progress roadmap goals and open
 * todos, and proposes time blocks that fit the daily learning budget inside
 * the preferred time window. Blocks can also be added by hand ("block 45
 * minutes to learn X at 9 PM"). All blocks appear in a private calendar feed
 * (/api/calendar/<CALENDAR_FEED_TOKEN>.ics) that Google Calendar can subscribe to.
 */

export type BlockKind = "read" | "learn" | "build" | "other";
export type Block = {
  id: string;
  /** YYYY-MM-DD, IST */
  date: string;
  /** HH:MM, IST */
  start: string;
  minutes: number;
  title: string;
  kind: BlockKind;
  url?: string;
  note?: string;
  /** Proposed by the planner and not yet accepted. */
  suggested?: boolean;
  done?: boolean;
};

export type DailyGoal = { id: string; text: string; done: boolean };

export type PlanSettings = {
  /** Learning minutes per day the planner may fill. */
  budgetMinutes: number;
  /** Window the planner fills, HH:MM IST. */
  windowStart: string;
  windowEnd: string;
  /** 0 = Monday … 6 = Sunday */
  days: number[];
};

export type DayPlan = {
  date: string;
  goals: DailyGoal[];
  blocks: Block[];
  /** Links whose suggestions were dismissed, so re-planning doesn't bring them back. */
  dismissed?: string[];
};

export const DEFAULT_SETTINGS: PlanSettings = {
  budgetMinutes: 60,
  windowStart: "07:00",
  windowEnd: "09:00",
  days: [0, 1, 2, 3, 4, 5, 6],
};

const SETTINGS_KEY = `${KEY_PREFIX}plan:settings`;
const dayKey = (date: string) => `${KEY_PREFIX}plan:day:${date}`;
const IST_OFFSET_MS = 330 * 60_000;

export const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
export const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

export function todayIst(now = new Date()) {
  return new Date(now.getTime() + IST_OFFSET_MS).toISOString().slice(0, 10);
}

export const toMinutes = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));
export const fromMinutes = (m: number) =>
  `${String(Math.floor(m / 60) % 24).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;

export async function getSettings(): Promise<PlanSettings> {
  const s = await kv().get<PlanSettings>(SETTINGS_KEY);
  return { ...DEFAULT_SETTINGS, ...(s ?? {}) };
}

export async function saveSettings(s: PlanSettings) {
  await kv().set(SETTINGS_KEY, s);
}

export async function getDay(date: string): Promise<DayPlan> {
  const d = await kv().get<DayPlan>(dayKey(date));
  return d ?? { date, goals: [], blocks: [] };
}

export const addDays = (date: string, n: number) =>
  new Date(Date.parse(`${date}T00:00:00Z`) + n * 86400_000).toISOString().slice(0, 10);

/** Minutes of focused work planned (blocks other than "other"). */
export const plannedMinutes = (p: DayPlan) =>
  p.blocks.filter((b) => b.kind !== "other").reduce((n, b) => n + b.minutes, 0);

export async function saveDay(plan: DayPlan) {
  plan.blocks.sort((a, b) => a.start.localeCompare(b.start));
  // Keep a year of history; older days expire on their own.
  await kv().set(dayKey(plan.date), plan, { ex: 400 * 86400 });
}

export async function updateDay(date: string, change: (p: DayPlan) => DayPlan): Promise<DayPlan> {
  const next = change(await getDay(date));
  await saveDay(next);
  return next;
}

/** Plans for a range of dates (inclusive), for the calendar feed and the week view. */
export async function getDays(from: string, count: number): Promise<DayPlan[]> {
  const dates = Array.from({ length: count }, (_, i) => addDays(from, i));
  const values = await kv().mget<(DayPlan | null)[]>(...dates.map(dayKey));
  return dates.map((date, i) => values[i] ?? { date, goals: [], blocks: [] });
}

/* ---------- Planner ---------- */

export type Candidate = {
  title: string;
  url: string;
  source: string;
  minutes: number;
  score: number;
  reasons: string[];
};

const STOP = new Set(
  "a an and are as at be but by for from has have how i in into is it its my of on or so that the this to was what when with your you we our not can will about over more one new use using vs lesson lessons daily dose post article every morning test".split(
    " ",
  ),
);
export const words = (s: string) =>
  new Set(
    s
      .toLowerCase()
      .split(/[^a-z0-9+#]+/)
      .filter((w) => w.length > 2 && !STOP.has(w))
      .map((w) => (w.length > 4 && w.endsWith("s") ? w.slice(0, -1) : w)),
  );
export const overlap = (a: Set<string>, b: Set<string>) => [...a].filter((w) => b.has(w));

const roundTo15 = (m: number) => Math.min(60, Math.max(15, Math.ceil(m / 15) * 15));

/**
 * Today's reading candidates: Daily Dose lessons from the last two days and, when
 * the feed backend is connected, today's collected articles. Ranked by how well
 * they match in-progress roadmap goals and open todos, then by recency.
 */
export async function rankCandidates(date: string): Promise<Candidate[]> {
  const yesterday = addDays(date, -1);
  const goals = getRoadmap().goals.filter((g) => g.status === "in-progress" || g.status === "planned");
  const todos = (await getTodos().catch(() => [])).filter((t) => !t.done);
  const goalWords = goals.map((g) => ({
    title: g.title,
    words: words(`${g.title} ${g.description}`),
    active: g.status === "in-progress",
  }));
  const todoWords = words(todos.map((t) => t.text).join(" "));

  const raw: Omit<Candidate, "score" | "reasons">[] = [];
  for (const l of getLessons().filter((l) => l.date === date || l.date === yesterday)) {
    raw.push({
      title: l.title,
      url: `/daily/lessons/${l.slug}`,
      source: l.sourceAuthor ? `Daily Dose · ${l.sourceAuthor}` : "Daily Dose",
      // Read it, then make notes: about twice the reading time.
      minutes: roundTo15(l.readingMinutes * 2 + 5),
      ...({ text: `${l.title} ${l.summary} ${l.tags.join(" ")}`, recent: l.date === date } as object),
    } as Omit<Candidate, "score" | "reasons">);
  }
  if (feedConfigured) {
    try {
      const feed = await feedApi.day(date);
      for (const it of feed.items) {
        raw.push({
          title: it.title,
          url: it.url,
          source: it.source_title ?? it.author ?? "Feed",
          minutes: 15,
          ...({ text: `${it.title} ${it.excerpt ?? ""}`, recent: true } as object),
        } as Omit<Candidate, "score" | "reasons">);
      }
    } catch {
      /* feed is optional */
    }
  }

  return raw
    .map((c) => {
      const { text, recent } = c as unknown as { text: string; recent: boolean };
      const w = words(text);
      const reasons: string[] = [];
      let score = recent ? 1 : 0;
      for (const g of goalWords) {
        const hit = overlap(w, g.words);
        if (hit.length) {
          score += hit.length * (g.active ? 3 : 1.5);
          reasons.push(`matches goal “${g.title}” (${hit.slice(0, 3).join(", ")})`);
        }
      }
      const t = overlap(w, todoWords);
      if (t.length) {
        score += t.length * 2;
        reasons.push(`relates to your todos (${t.slice(0, 3).join(", ")})`);
      }
      if (!reasons.length) reasons.push(recent ? "new today" : "from yesterday");
      const { title, url, source, minutes } = c;
      return { title, url, source, minutes, score, reasons };
    })
    .sort((a, b) => b.score - a.score);
}

/** First free start time of `minutes` inside [from, to), avoiding existing blocks. */
export function freeSlot(blocks: Block[], minutes: number, from: string, to: string): string | null {
  const busy = blocks.map((b) => [toMinutes(b.start), toMinutes(b.start) + b.minutes]).sort((a, b) => a[0] - b[0]);
  let t = toMinutes(from);
  const end = toMinutes(to);
  for (const [s, e] of busy) {
    if (t + minutes <= s) break;
    if (e > t) t = e;
  }
  return t + minutes <= end ? fromMinutes(t) : null;
}

/**
 * Replaces the day's unaccepted suggestions with new ones: the best-ranked
 * candidates that fit the budget and the window, skipping anything already
 * blocked. Accepted and hand-made blocks are kept as they are.
 */
export async function suggestForDay(date: string): Promise<{ plan: DayPlan; candidates: Candidate[] }> {
  const settings = await getSettings();
  const candidates = await rankCandidates(date);
  const plan = await updateDay(date, (p) => {
    const kept = p.blocks.filter((b) => !b.suggested);
    const weekday = (new Date(`${date}T00:00:00Z`).getUTCDay() + 6) % 7;
    if (!settings.days.includes(weekday)) return { ...p, blocks: kept };
    const taken = new Set([...kept.map((b) => b.url).filter(Boolean), ...(p.dismissed ?? [])]);
    let budget = settings.budgetMinutes - kept.filter((b) => b.kind !== "other").reduce((n, b) => n + b.minutes, 0);
    const blocks = [...kept];
    // Never suggest a time that has already gone by today.
    const nowIst = Math.ceil(((Date.now() + IST_OFFSET_MS) % 86400_000) / 60_000 / 15) * 15;
    const from =
      date === todayIst() && nowIst > toMinutes(settings.windowStart)
        ? fromMinutes(Math.min(nowIst, 1439))
        : settings.windowStart;
    for (const c of candidates) {
      if (budget < 15) break;
      if (taken.has(c.url) || c.minutes > budget) continue;
      const start = freeSlot(blocks, c.minutes, from, settings.windowEnd);
      if (!start) continue;
      blocks.push({
        id: crypto.randomUUID(),
        date,
        start,
        minutes: c.minutes,
        title: `Read: ${c.title}`,
        kind: "read",
        url: c.url,
        note: `${c.source}. Why: ${c.reasons.join("; ")}.`,
        suggested: true,
      });
      budget -= c.minutes;
    }
    return { ...p, blocks };
  });
  return { plan, candidates };
}
