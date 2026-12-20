import "server-only";
import {
  addDays,
  freeSlot,
  fromMinutes,
  getDay,
  getSettings,
  overlap,
  todayIst,
  toMinutes,
  updateDay,
  words,
} from "./dayplan";
import { SITE_URL } from "./format";
import { kv, KEY_PREFIX } from "./kv";
import { mdEscape, sendAlert } from "./notify";
import { getLessons } from "./posts";
import { getRoadmap, type Goal } from "./roadmap";
import { getTodos, type Todo } from "./todos";
import type {
  AlertKind,
  CheckIn,
  CompanionPlan,
  CompanionSettings,
  GoalPlan,
  GoalReport,
  Health,
  Milestone,
  SentAlert,
} from "./companionTypes";

export * from "./companionTypes";

/**
 * Roadmap companion (private, Upstash Redis). Each public roadmap goal gets a
 * private plan of dated milestones. Every morning the companion works out
 * which goals are on pace, behind or have gone quiet, and pushes a short
 * nudge with today's focus; every Sunday evening it sends a weekly review.
 * Alerts go to Discord through lib/notify.ts and are kept here for /admin/companion.
 */

const PLAN_KEY = `${KEY_PREFIX}companion:plan`;
const CHECKINS_KEY = `${KEY_PREFIX}companion:checkins`;
const ALERTS_KEY = `${KEY_PREFIX}companion:alerts`;
const SETTINGS_KEY = `${KEY_PREFIX}companion:settings`;
const sentKey = (kind: AlertKind, date: string) => `${KEY_PREFIX}companion:sent:${kind}:${date}`;

export const MAX_MILESTONES = 30;
export const MAX_CHECKINS = 300;
const STALE_DAYS = 7;

// ---------- storage ----------

export async function getPlan(): Promise<CompanionPlan> {
  const p = await kv().get<CompanionPlan>(PLAN_KEY);
  return p && typeof p === "object" && p.goals ? p : { goals: {} };
}

export async function updatePlan(change: (p: CompanionPlan) => CompanionPlan): Promise<CompanionPlan> {
  const next = change(await getPlan());
  next.startedOn ??= todayIst();
  await kv().set(PLAN_KEY, next);
  return next;
}

export async function getCheckIns(): Promise<CheckIn[]> {
  const v = await kv().get<CheckIn[]>(CHECKINS_KEY);
  return Array.isArray(v) ? v : [];
}

export async function addCheckIn(c: CheckIn) {
  const next = [c, ...(await getCheckIns())].slice(0, MAX_CHECKINS);
  await kv().set(CHECKINS_KEY, next);
  return next;
}

export async function deleteCheckIn(id: string) {
  const next = (await getCheckIns()).filter((c) => c.id !== id);
  await kv().set(CHECKINS_KEY, next);
  return next;
}

export async function getAlerts(): Promise<SentAlert[]> {
  const v = await kv().get<SentAlert[]>(ALERTS_KEY);
  return Array.isArray(v) ? v : [];
}

export async function getCompanionSettings(): Promise<CompanionSettings> {
  return { daily: true, weekly: true, ...((await kv().get<CompanionSettings>(SETTINGS_KEY)) ?? {}) };
}

export async function saveCompanionSettings(s: CompanionSettings) {
  await kv().set(SETTINGS_KEY, { daily: Boolean(s.daily), weekly: Boolean(s.weekly) });
}

// ---------- starter plan ----------

/**
 * Suggested milestones for the goals on the roadmap when the companion was built
 * (19 Dec 2026). Applied only on request, and only to goals that have no plan yet.
 */
const STARTER: Record<string, GoalPlan> = {
  "daily-dose-pipeline": {
    targetDate: "2026-12-31",
    milestones: [
      { id: "s-dd-1", title: "Add ANTHROPIC_API_KEY as a GitHub Actions secret", due: "2026-12-21", done: false },
      {
        id: "s-dd-2",
        title: "See the 6 AM job publish a lesson by itself 3 days in a row",
        due: "2026-12-24",
        done: false,
      },
      { id: "s-dd-3", title: "Add a second source (a Medium author or an RSS feed)", due: "2026-12-28", done: false },
      { id: "s-dd-4", title: "Get told when the lesson job fails", due: "2026-12-31", done: false },
    ],
  },
  "email-backend": {
    targetDate: "2027-01-15",
    milestones: [
      { id: "s-eb-1", title: "Deploy the SAM backend to AWS", due: "2026-12-28", done: false },
      {
        id: "s-eb-2",
        title: "Point the Daily Dose subscribe form at the deployed API",
        due: "2027-01-03",
        done: false,
      },
      { id: "s-eb-3", title: "Get one lesson email in your own inbox", due: "2027-01-08", done: false },
      { id: "s-eb-4", title: "Open email subscriptions on the live site", due: "2027-01-15", done: false },
    ],
  },
  // AI architect track (/roadmap/ai-architect), added 20 Dec 2026.
  "data-engineering": {
    targetDate: "2027-03-31",
    milestones: [
      { id: "s-de-1", title: "Model the Daily Dose data as raw, clean and lesson tables in DuckDB", due: "2027-01-17", done: false },
      { id: "s-de-2", title: "Do one PySpark and one Kafka exercise end to end", due: "2027-02-07", done: false },
      { id: "s-de-3", title: "Orchestrate the pipeline with Dagster plus freshness and contract checks", due: "2027-03-07", done: false },
      { id: "s-de-4", title: "Make the embedding index re-embed only changed items, then write it up", due: "2027-03-31", done: false },
    ],
  },
  evals: {
    targetDate: "2027-03-31",
    milestones: [
      { id: "s-ev-1", title: "Build a 50-item golden set for the lesson writer", due: "2027-01-24", done: false },
      { id: "s-ev-2", title: "Calibrate an LLM judge to 80% agreement with my own labels", due: "2027-02-21", done: false },
      { id: "s-ev-3", title: "Run a trajectory eval with repeated runs and confidence intervals", due: "2027-03-14", done: false },
      { id: "s-ev-4", title: "Add an eval gate to GitHub Actions that blocks prompt regressions", due: "2027-03-31", done: false },
    ],
  },
  "ai-security": {
    targetDate: "2027-06-30",
    milestones: [
      { id: "s-as-1", title: "Write a threat model for the Daily Dose pipeline", due: "2027-04-18", done: false },
      { id: "s-as-2", title: "Show an indirect prompt injection against my own agent, then block it", due: "2027-05-09", done: false },
      { id: "s-as-3", title: "Run garak or PyRIT against the harness and log the findings", due: "2027-06-06", done: false },
      { id: "s-as-4", title: "Publish the red-team report with before/after results", due: "2027-06-30", done: false },
    ],
  },
  harness: {
    targetDate: "2027-06-30",
    milestones: [
      { id: "s-hn-1", title: "Write a framework-free agent loop with step and token budgets", due: "2027-04-25", done: false },
      { id: "s-hn-2", title: "Add memory and compaction so a long task fits the context window", due: "2027-05-23", done: false },
      { id: "s-hn-3", title: "Expose two tools through an MCP server with permission checks", due: "2027-06-13", done: false },
      { id: "s-hn-4", title: "Trace every step and cost, and run the evals in CI", due: "2027-06-30", done: false },
    ],
  },
  architect: {
    targetDate: "2027-09-30",
    milestones: [
      { id: "s-ar-1", title: "Draft the AI platform reference architecture", due: "2027-07-25", done: false },
      { id: "s-ar-2", title: "Write five ADRs and a cost model for it", due: "2027-08-22", done: false },
      { id: "s-ar-3", title: "Get the design reviewed and answer every comment", due: "2027-09-12", done: false },
      { id: "s-ar-4", title: "Publish the capstone on the System Design tab", due: "2027-09-30", done: false },
    ],
  },
};

export function starterFor(goals: Goal[], plan: CompanionPlan): Record<string, GoalPlan> {
  const out: Record<string, GoalPlan> = {};
  for (const g of goals) {
    if (g.status === "done" || plan.goals[g.id]?.milestones.length) continue;
    if (STARTER[g.id]) out[g.id] = STARTER[g.id];
  }
  return out;
}

// ---------- health ----------

const QUARTER_RE = /^(\d{4}) Q([1-4])$/;
function quarterBounds(q: string) {
  const m = q.match(QUARTER_RE);
  if (!m) return null;
  const y = Number(m[1]);
  const qi = Number(m[2]) - 1;
  const start = new Date(Date.UTC(y, qi * 3, 1)).toISOString().slice(0, 10);
  const end = new Date(Date.UTC(y, qi * 3 + 3, 0)).toISOString().slice(0, 10);
  return { start, end };
}

const dayDiff = (a: string, b: string) =>
  Math.round((Date.parse(`${b}T00:00:00Z`) - Date.parse(`${a}T00:00:00Z`)) / 86400_000);
const istDate = (iso: string) => todayIst(new Date(iso));

function goalReport(
  goal: Goal,
  gp: GoalPlan | undefined,
  todos: Todo[],
  checkIns: CheckIn[],
  today: string,
  startedOn?: string,
): GoalReport {
  const q = quarterBounds(goal.quarter);
  const milestones = gp?.milestones ?? [];
  const targetDate = gp?.targetDate || q?.end || today;
  const done = milestones.filter((m) => m.done);
  const actual =
    goal.status === "done"
      ? 100
      : milestones.length
        ? Math.round((done.length / milestones.length) * 100)
        : goal.progress;

  // Where we should be: the share of milestones due by today, else a straight line to the target date.
  let expected: number;
  const dated = milestones.filter((m) => m.due);
  if (dated.length) {
    expected = Math.round((dated.filter((m) => m.due! <= today).length / milestones.length) * 100);
  } else if (goal.status === "planned" && !milestones.length) {
    // Not planned in detail yet: nothing to be behind on.
    expected = 0;
  } else {
    const from = [q?.start, startedOn].filter(Boolean).sort().pop() ?? today;
    const span = Math.max(1, dayDiff(from, targetDate));
    expected = Math.round(Math.min(1, Math.max(0, dayDiff(from, today) / span)) * 100);
  }

  const overdue = milestones.filter((m) => !m.done && m.due && m.due < today);
  const open = milestones.filter((m) => !m.done);
  const next = [...open].sort((a, b) => (a.due ?? "9999").localeCompare(b.due ?? "9999"))[0];

  const activity = [
    ...done.map((m) => m.doneAt),
    ...checkIns.filter((c) => c.goalId === goal.id).map((c) => c.at),
    ...todos.filter((t) => t.goalId === goal.id && t.done).map((t) => t.doneAt),
  ].filter((x): x is string => Boolean(x));
  const lastActivity = activity.sort().pop();

  const daysLeft = dayDiff(today, targetDate);
  const gap = expected - actual;
  const reasons: string[] = [];
  let health: Health;
  if (goal.status === "done") health = "done";
  else if (goal.status === "paused") health = "paused";
  else {
    if (daysLeft < 0) reasons.push(`past its target date (${targetDate})`);
    if (overdue.length) reasons.push(`${overdue.length} milestone${overdue.length > 1 ? "s" : ""} overdue`);
    if (gap >= 15) reasons.push(`${actual}% done, ${expected}% expected by now`);
    const quietDays = lastActivity ? dayDiff(istDate(lastActivity), today) : startedOn ? dayDiff(startedOn, today) : 0;
    const quiet = goal.status === "in-progress" && quietDays >= STALE_DAYS;
    if (quiet) reasons.push(lastActivity ? `no progress logged for ${quietDays} days` : "no progress logged yet");

    if (daysLeft < 0 || gap >= 30 || overdue.length >= 2) health = "at-risk";
    else if (gap >= 15 || overdue.length) health = "behind";
    else if (quiet) health = "stale";
    else if (goal.status === "planned" && actual === 0 && expected === 0) health = "not-started";
    else health = "on-track";
  }

  return {
    id: goal.id,
    title: goal.title,
    quarter: goal.quarter,
    status: goal.status,
    health,
    actual,
    expected,
    targetDate,
    daysLeft,
    milestones,
    overdue,
    next,
    lastActivity,
    reasons,
  };
}

const URGENCY: Record<Health, number> = {
  "at-risk": 0,
  behind: 1,
  stale: 2,
  "on-track": 3,
  "not-started": 4,
  paused: 5,
  done: 6,
};

export type CompanionReport = {
  today: string;
  goals: GoalReport[];
  todos: Todo[];
  checkIns: CheckIn[];
  plan: CompanionPlan;
};

export async function buildReport(today = todayIst()): Promise<CompanionReport> {
  const [plan, todos, checkIns] = await Promise.all([getPlan(), getTodos(), getCheckIns()]);
  const goals = getRoadmap()
    .goals.map((g) => goalReport(g, plan.goals[g.id], todos, checkIns, today, plan.startedOn))
    .sort(
      (a, b) => URGENCY[a.health] - URGENCY[b.health] || (a.next?.due ?? "9999").localeCompare(b.next?.due ?? "9999"),
    );
  return { today, goals, todos, checkIns, plan };
}

// ---------- helping, not just reporting ----------

export type LessonPick = { title: string; url: string; why: string[] };

/** Daily Dose lessons that match a goal and its open milestones, newest first among equals. */
export function lessonsFor(goal: Pick<GoalReport, "title" | "milestones">, description = "", limit = 3): LessonPick[] {
  const want = words(
    `${goal.title} ${description} ${goal.milestones
      .filter((m) => !m.done)
      .map((m) => m.title)
      .join(" ")}`,
  );
  if (!want.size) return [];
  return getLessons()
    .map((l) => ({ l, hit: overlap(words(`${l.title} ${l.summary} ${l.tags.join(" ")}`), want) }))
    .filter((x) => x.hit.length >= 2)
    .sort((a, b) => b.hit.length - a.hit.length || b.l.date.localeCompare(a.l.date))
    .slice(0, limit)
    .map(({ l, hit }) => ({ title: l.title, url: `/daily/lessons/${l.slug}`, why: hit.slice(0, 3) }));
}

/** The one thing to do today: the most urgent goal's next milestone, else its top open todo. */
export function todaysFocus(r: CompanionReport) {
  for (const g of r.goals) {
    if (g.health === "done" || g.health === "paused") continue;
    if (g.next) return { goal: g, text: g.next.title, due: g.next.due, milestoneId: g.next.id };
    const todo = r.todos.find((t) => !t.done && t.goalId === g.id);
    if (todo) return { goal: g, text: todo.text, due: todo.due, milestoneId: undefined };
  }
  return null;
}

export const FOCUS_MINUTES = 45;

/**
 * Proposes a focus block for today's milestone in /admin/today (and so in the
 * calendar feed). It is a suggestion: accept, move or dismiss it there. Returns
 * the start time, or null if the day is full or a focus block already exists.
 */
export async function blockFocusTime(r: CompanionReport, opts: { confirmed?: boolean } = {}): Promise<string | null> {
  const focus = todaysFocus(r);
  if (!focus) return null;
  const url = `/admin/companion#goal-${focus.goal.id}`;
  const settings = await getSettings();
  let start: string | null = null;
  await updateDay(r.today, (p) => {
    const existing = p.blocks.find((b) => b.url === url);
    if (existing) {
      // Asked for explicitly: accept the pencilled-in suggestion.
      if (!opts.confirmed || !existing.suggested) return p;
      start = existing.start;
      return {
        ...p,
        blocks: p.blocks.map((b) => (b === existing ? { ...b, suggested: false, title: `Roadmap: ${focus.text}` } : b)),
      };
    }
    if (p.dismissed?.includes(url) && !opts.confirmed) return p;
    const nowIst = Math.ceil(((Date.now() + 330 * 60_000) % 86400_000) / 60_000 / 15) * 15;
    const from = fromMinutes(Math.min(Math.max(toMinutes(settings.windowStart), nowIst), 1439));
    // Inside the learning window if there is room, else any time before 10 PM.
    start =
      freeSlot(p.blocks, FOCUS_MINUTES, from, settings.windowEnd) ?? freeSlot(p.blocks, FOCUS_MINUTES, from, "22:00");
    if (!start) return p;
    return {
      ...p,
      blocks: [
        ...p.blocks,
        {
          id: crypto.randomUUID(),
          date: r.today,
          start,
          minutes: FOCUS_MINUTES,
          title: `Roadmap: ${focus.text}`,
          kind: "build",
          url,
          note: `Today's focus for "${focus.goal.title}", picked by your roadmap companion.`,
          suggested: !opts.confirmed,
        },
      ],
    };
  });
  return start;
}

// ---------- messages (Discord markdown) ----------

const DOT: Record<Health, string> = {
  "at-risk": "🔴",
  behind: "🟠",
  stale: "🟡",
  "on-track": "🟢",
  "not-started": "⚪",
  paused: "⏸",
  done: "✅",
};

const fmt = (d: string) =>
  new Date(`${d}T00:00:00Z`).toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
/** Shortens and escapes user text for Discord. */
const t = (s: string, n = 70) => mdEscape(s.length > n ? `${s.slice(0, n - 1)}…` : s);
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? "" : "s"}`;
const link = (path: string, label: string) => `[${t(label)}](${path.startsWith("/") ? `${SITE_URL}${path}` : path})`;
export const COMPANION_URL = `${SITE_URL}/admin/companion`;

export async function composeDaily(r: CompanionReport, focusStart?: string | null) {
  const active = r.goals.filter((g) => g.health !== "done" && g.health !== "paused");
  const lines: string[] = [];
  const focus = todaysFocus(r);
  if (focus) {
    lines.push(`🎯 **Today's focus:** ${t(focus.text)}`);
    lines.push(
      `for _${t(focus.goal.title, 50)}_${focus.due ? `, ${focus.due < r.today ? "was due" : "due"} ${fmt(focus.due)}` : ""}${focusStart ? `. I pencilled in ${FOCUS_MINUTES} min at ${focusStart} IST on your Today page.` : ""}`,
    );
    const goal = getRoadmap().goals.find((g) => g.id === focus.goal.id);
    const read = lessonsFor(focus.goal, goal?.description)[0];
    if (read) lines.push(`📖 Helpful read: ${link(read.url, read.title)}`);
  } else if (active.length) {
    lines.push("🎯 No next step is planned. Add one milestone for your top goal so I can help you with it.");
  }

  const overdue = active.flatMap((g) => g.overdue);
  if (overdue.length) {
    lines.push("", "⚠️ **Overdue**");
    for (const m of overdue.slice(0, 5)) lines.push(`• ${t(m.title)} (was due ${fmt(m.due!)})`);
  }

  const dueToday = r.todos.filter((x) => !x.done && x.due && x.due <= r.today);
  if (dueToday.length) lines.push("", `📝 ${plural(dueToday.length, "todo")} due today or earlier.`);

  if (active.length) {
    lines.push("", "**Roadmap**");
    for (const g of active) {
      const pace = g.health === "behind" || g.health === "at-risk" ? `, ${g.expected}% expected` : "";
      lines.push(`${DOT[g.health]} ${t(g.title, 48)}: ${g.actual}%${pace}`);
    }
  } else {
    lines.push("Every roadmap goal is done or paused. Time to add the next one.");
  }

  lines.push("", `Type \`/companion done\` when you finish, or open ${link(COMPANION_URL, "the companion")}.`);
  return { title: `Good morning. Roadmap check for ${fmt(r.today)}`, text: lines.join("\n") };
}

export function composeWeekly(r: CompanionReport) {
  const weekStart = addDays(r.today, -6);
  const inWeek = (iso?: string) => Boolean(iso && istDate(iso) >= weekStart && istDate(iso) <= r.today);
  const doneMilestones = r.goals.flatMap((g) => g.milestones.filter((m) => m.done && inWeek(m.doneAt)));
  const doneTodos = r.todos.filter((x) => x.done && inWeek(x.doneAt));
  const checkIns = r.checkIns.filter((c) => inWeek(c.at));
  const active = r.goals.filter((g) => g.health !== "done" && g.health !== "paused");

  const lines: string[] = [];
  lines.push(
    `**This week:** ${plural(doneMilestones.length, "milestone")}, ${plural(doneTodos.length, "todo")} done and ${plural(checkIns.length, "check-in")}.`,
  );
  for (const m of doneMilestones.slice(0, 6)) lines.push(`✅ ${t(m.title)}`);
  if (!doneMilestones.length && !doneTodos.length && !checkIns.length)
    lines.push("A quiet week. That happens. Let's make next week count with one small win.");

  if (active.length) {
    lines.push("", "**Where each goal stands**");
    for (const g of active) {
      lines.push(
        `${DOT[g.health]} ${t(g.title, 48)}: ${g.actual}% done, ${g.expected}% expected, ${g.daysLeft >= 0 ? `${g.daysLeft} days left` : "past target"}`,
      );
      if (g.reasons.length) lines.push(`      _${mdEscape(g.reasons.join("; "))}_`);
      if (!g.milestones.some((m) => !m.done))
        lines.push("      _No open milestones. Add the next step so I can track it._");
    }
  }

  const nextWeek = addDays(r.today, 7);
  const upcoming = active
    .flatMap((g) => g.milestones.filter((m) => !m.done && m.due && m.due >= r.today && m.due <= nextWeek))
    .sort((a, b) => a.due!.localeCompare(b.due!));
  const overdue = active.flatMap((g) => g.overdue);
  if (overdue.length) {
    lines.push("", "**Still overdue**");
    for (const m of overdue.slice(0, 5)) lines.push(`• ${t(m.title)} (was due ${fmt(m.due!)})`);
  }
  lines.push("", "**Next 7 days**");
  if (upcoming.length) for (const m of upcoming.slice(0, 6)) lines.push(`• ${fmt(m.due!)}: ${t(m.title)}`);
  else lines.push("• Nothing is due. Add a dated milestone so next week has a target.");

  const worst = active.find((g) => g.health === "at-risk" || g.health === "behind" || g.health === "stale");
  if (worst) {
    const tip =
      worst.health === "stale"
        ? "Block 30 minutes this week to restart it. A small step counts."
        : worst.daysLeft < 0 || worst.overdue.length >= 2
          ? "Either block real time for it this week or move its target date so the plan stays honest."
          : "Put its next milestone on your calendar this week.";
    lines.push("", `💡 **${t(worst.title, 50)}** needs attention. ${tip}`);
    const goal = getRoadmap().goals.find((g) => g.id === worst.id);
    const reads = lessonsFor(worst, goal?.description, 2);
    if (reads.length) lines.push(`📖 To get unstuck: ${reads.map((x) => link(x.url, x.title)).join(" · ")}`);
  } else if (active.length) {
    lines.push("", "💡 Everything is on pace. Keep the streak going.");
  }

  lines.push(
    "",
    `📸 ${link("/admin/review", "Log this week's proof and publish your weekly review")} · ${link(COMPANION_URL, "plan next week")}`,
  );
  return { title: `Weekly roadmap review, week ending ${fmt(r.today)}`, text: lines.join("\n") };
}

// ---------- sending ----------

/**
 * Builds and sends one alert. Cron runs are de-duplicated per kind and day, so
 * a retried cron doesn't send twice. Every attempt is kept for the admin page.
 */
export async function runAlert(kind: AlertKind, opts: { force?: boolean } = {}) {
  const r = await buildReport();
  if (!opts.force) {
    const fresh = await kv().set(sentKey(kind, r.today), 1, { nx: true, ex: 3 * 86400 });
    if (fresh === null) return { skipped: "already sent today" as const };
  }
  let msg: { title: string; text: string };
  if (kind === "weekly") msg = composeWeekly(r);
  else if (kind === "daily") msg = await composeDaily(r, await blockFocusTime(r).catch(() => null));
  else
    msg = {
      title: "Roadmap companion is connected",
      text: `Alerts will reach you here: a nudge every morning and a review every Sunday evening.\nToday's focus would be: ${t(todaysFocus(r)?.text ?? "nothing planned yet")}.`,
    };
  const { sent, errors } = await sendAlert(msg.title, msg.text);
  // Let a retried cron try again if nothing went out.
  if (!sent.length && !opts.force) await kv().del(sentKey(kind, r.today));
  const record: SentAlert = {
    at: new Date().toISOString(),
    kind,
    text: `${msg.title}\n\n${msg.text}`,
    channels: sent,
    error: errors.length
      ? errors.join("; ")
      : sent.length
        ? undefined
        : "Discord isn't set up yet (DISCORD_WEBHOOK_URL).",
  };
  await kv().set(ALERTS_KEY, [record, ...(await getAlerts())].slice(0, 30));
  return { record };
}
