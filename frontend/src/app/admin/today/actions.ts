"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import {
  addDays,
  DATE_RE,
  freeSlot,
  getDay,
  getSettings,
  saveSettings,
  suggestForDay,
  TIME_RE,
  toMinutes,
  updateDay,
  type Block,
  type BlockKind,
  type DayPlan,
  type PlanSettings,
} from "@/lib/dayplan";

export type PlanResult = { ok: boolean; message?: string; plan?: DayPlan; settings?: PlanSettings };

const KINDS: BlockKind[] = ["read", "learn", "build", "other"];
const MAX_BLOCKS = 30;
const MAX_GOALS = 12;

async function guard<T extends PlanResult>(fn: () => Promise<T>): Promise<PlanResult> {
  try {
    await requireAdmin();
    const res = await fn();
    revalidatePath("/admin/today");
    return res;
  } catch (err) {
    if (err instanceof Error && err.message === "Unauthorized") return { ok: false, message: "Please sign in again." };
    if (!(err instanceof UserError)) console.error(err);
    return { ok: false, message: err instanceof Error ? err.message : "Couldn't save." };
  }
}

class UserError extends Error {}

function checkDate(date: string) {
  if (!DATE_RE.test(date)) throw new UserError("Pick a valid date.");
}

function edit(date: string, change: (p: DayPlan) => DayPlan) {
  return guard(async () => {
    checkDate(date);
    return { ok: true, plan: await updateDay(date, change) };
  });
}

export type BlockInput = { start: string; minutes: number; title: string; kind: string; note?: string; url?: string };

function cleanBlock(b: BlockInput): Pick<Block, "start" | "minutes" | "title" | "kind" | "note" | "url"> {
  const title = b.title.trim().slice(0, 160);
  if (!title) throw new UserError("Say what this time is for.");
  if (!TIME_RE.test(b.start)) throw new UserError("Pick a start time.");
  const minutes = Math.round(Number(b.minutes));
  if (!Number.isFinite(minutes) || minutes < 5 || minutes > 480)
    throw new UserError("Blocks run 5 minutes to 8 hours.");
  if (toMinutes(b.start) + minutes > 24 * 60) throw new UserError("A block has to end by midnight.");
  const url = b.url?.trim().slice(0, 500);
  return {
    title,
    start: b.start,
    minutes,
    kind: KINDS.includes(b.kind as BlockKind) ? (b.kind as BlockKind) : "learn",
    note: b.note?.trim().slice(0, 500) || undefined,
    url: url && (url.startsWith("/") || /^https?:\/\//.test(url)) ? url : undefined,
  };
}

export async function addBlock(date: string, input: BlockInput): Promise<PlanResult> {
  let fields: ReturnType<typeof cleanBlock>;
  try {
    fields = cleanBlock(input);
  } catch (err) {
    return { ok: false, message: (err as Error).message };
  }
  return edit(date, (p) => {
    if (p.blocks.length >= MAX_BLOCKS) throw new UserError("This day is full.");
    return { ...p, blocks: [...p.blocks, { id: randomUUID(), date, ...fields }] };
  });
}

export async function editBlock(date: string, id: string, input: BlockInput): Promise<PlanResult> {
  let fields: ReturnType<typeof cleanBlock>;
  try {
    fields = cleanBlock(input);
  } catch (err) {
    return { ok: false, message: (err as Error).message };
  }
  // Editing a suggestion accepts it.
  return edit(date, (p) => ({
    ...p,
    blocks: p.blocks.map((b) => (b.id === id ? { ...b, ...fields, suggested: undefined } : b)),
  }));
}

export async function acceptBlocks(date: string, ids: string[]): Promise<PlanResult> {
  return edit(date, (p) => ({
    ...p,
    blocks: p.blocks.map((b) => (ids.includes(b.id) ? { ...b, suggested: undefined } : b)),
  }));
}

export async function setBlockDone(date: string, id: string, done: boolean): Promise<PlanResult> {
  return edit(date, (p) => ({
    ...p,
    blocks: p.blocks.map((b) => (b.id === id ? { ...b, done: done || undefined, suggested: undefined } : b)),
  }));
}

/** Deletes a block; a dismissed suggestion is remembered so re-planning skips it. */
export async function deleteBlock(date: string, id: string): Promise<PlanResult> {
  return edit(date, (p) => {
    const b = p.blocks.find((x) => x.id === id);
    const dismissed = b?.suggested && b.url ? [...new Set([...(p.dismissed ?? []), b.url])] : p.dismissed;
    return { ...p, dismissed, blocks: p.blocks.filter((x) => x.id !== id) };
  });
}

export async function moveBlockToTomorrow(date: string, id: string): Promise<PlanResult> {
  return guard(async () => {
    checkDate(date);
    const plan = await getDay(date);
    const block = plan.blocks.find((b) => b.id === id);
    if (!block) throw new UserError("That block is gone already.");
    const next = addDays(date, 1);
    await updateDay(next, (p) => ({
      ...p,
      blocks: [...p.blocks, { ...block, id: randomUUID(), date: next, suggested: undefined, done: undefined }],
    }));
    return {
      ok: true,
      plan: await updateDay(date, (p) => ({ ...p, blocks: p.blocks.filter((b) => b.id !== id) })),
      message: "Moved to tomorrow, same time.",
    };
  });
}

export async function suggestNow(date: string): Promise<PlanResult> {
  return guard(async () => {
    checkDate(date);
    const { plan, candidates } = await suggestForDay(date);
    const added = plan.blocks.filter((b) => b.suggested).length;
    return {
      ok: true,
      plan,
      message: added
        ? `Suggested ${added} block${added === 1 ? "" : "s"} from ${candidates.length} new item${candidates.length === 1 ? "" : "s"}.`
        : candidates.length
          ? "Nothing new fits the budget or the time window. Change them under Settings."
          : "No new Daily Dose items for this day yet.",
    };
  });
}

export async function addGoal(date: string, text: string): Promise<PlanResult> {
  const t = text.trim().slice(0, 200);
  if (!t) return { ok: false, message: "Write the goal first." };
  return edit(date, (p) => {
    if (p.goals.length >= MAX_GOALS) throw new UserError(`Keep it to ${MAX_GOALS} goals a day.`);
    return { ...p, goals: [...p.goals, { id: randomUUID(), text: t, done: false }] };
  });
}

export async function setGoalDone(date: string, id: string, done: boolean): Promise<PlanResult> {
  return edit(date, (p) => ({ ...p, goals: p.goals.map((g) => (g.id === id ? { ...g, done } : g)) }));
}

export async function deleteGoal(date: string, id: string): Promise<PlanResult> {
  return edit(date, (p) => ({ ...p, goals: p.goals.filter((g) => g.id !== id) }));
}

/** Copies yesterday's unfinished goals into this day. */
export async function carryOverGoals(date: string): Promise<PlanResult> {
  return guard(async () => {
    checkDate(date);
    const prev = await getDay(addDays(date, -1));
    const open = prev.goals.filter((g) => !g.done);
    if (!open.length) throw new UserError("Nothing left open from the day before.");
    const plan = await updateDay(date, (p) => {
      const have = new Set(p.goals.map((g) => g.text));
      const add = open.filter((g) => !have.has(g.text)).map((g) => ({ ...g, id: randomUUID() }));
      return { ...p, goals: [...p.goals, ...add].slice(0, MAX_GOALS) };
    });
    return { ok: true, plan };
  });
}

export async function updateSettings(input: PlanSettings): Promise<PlanResult> {
  return guard(async () => {
    const budget = Math.round(Number(input.budgetMinutes));
    if (!Number.isFinite(budget) || budget < 0 || budget > 600) throw new UserError("Budget is 0 to 600 minutes.");
    if (!TIME_RE.test(input.windowStart) || !TIME_RE.test(input.windowEnd)) throw new UserError("Pick both times.");
    if (toMinutes(input.windowEnd) - toMinutes(input.windowStart) < 15)
      throw new UserError("The window must be at least 15 minutes long.");
    const days = [...new Set(input.days.filter((d) => Number.isInteger(d) && d >= 0 && d <= 6))].sort();
    const settings = { budgetMinutes: budget, windowStart: input.windowStart, windowEnd: input.windowEnd, days };
    await saveSettings(settings);
    return { ok: true, settings };
  });
}

/** Blocks a "worth your attention" item at the first free time in the planning window (or right after it). */
export async function blockItem(
  date: string,
  item: { title: string; url: string; minutes: number; note?: string },
): Promise<PlanResult> {
  return guard(async () => {
    checkDate(date);
    const settings = await getSettings();
    const plan = await updateDay(date, (p) => {
      if (p.blocks.length >= MAX_BLOCKS) throw new UserError("This day is full.");
      const minutes = Math.min(240, Math.max(5, Math.round(Number(item.minutes)) || 30));
      const start =
        freeSlot(p.blocks, minutes, settings.windowStart, settings.windowEnd) ??
        freeSlot(p.blocks, minutes, settings.windowEnd, "23:59") ??
        freeSlot(p.blocks, minutes, "00:00", "23:59");
      if (!start) throw new UserError("No free time left on this day.");
      const fields = cleanBlock({
        title: `Read: ${item.title}`,
        url: item.url,
        minutes,
        start,
        kind: "read",
        note: item.note,
      });
      return {
        ...p,
        dismissed: (p.dismissed ?? []).filter((u) => u !== fields.url),
        blocks: [...p.blocks.filter((b) => b.url !== fields.url), { id: randomUUID(), date, ...fields }],
      };
    });
    return { ok: true, plan };
  });
}
