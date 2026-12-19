"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import {
  addCheckIn,
  blockFocusTime,
  buildReport,
  deleteCheckIn,
  MAX_MILESTONES,
  runAlert,
  saveCompanionSettings,
  starterFor,
  updatePlan,
  type CompanionPlan,
  type CompanionSettings,
  type Milestone,
} from "@/lib/companion";
import { DATE_RE } from "@/lib/dayplan";
import { getRoadmap } from "@/lib/roadmap";
import { MAX_TODOS, updateTodos } from "@/lib/todos";

export type ActionResult = { ok: boolean; message?: string };

async function run(fn: () => Promise<string | void>): Promise<ActionResult> {
  try {
    await requireAdmin();
    const message = await fn();
    revalidatePath("/admin/companion");
    return { ok: true, message: message || undefined };
  } catch (err) {
    if (err instanceof Error && err.message === "Unauthorized") return { ok: false, message: "Please sign in again." };
    console.error(err);
    return { ok: false, message: err instanceof Error ? err.message : "Couldn't save." };
  }
}

const knownGoal = (id: string) => {
  if (!getRoadmap().goals.some((g) => g.id === id)) throw new Error("That goal isn't on the roadmap any more.");
};
const cleanTitle = (s: string) => {
  const title = s.trim().slice(0, 160);
  if (!title) throw new Error("Give the milestone a title.");
  return title;
};
const cleanDate = (s: string) => (DATE_RE.test(s) ? s : undefined);

const editGoal = (goalId: string, change: (ms: Milestone[]) => Milestone[]) =>
  updatePlan((p): CompanionPlan => {
    const gp = p.goals[goalId] ?? { milestones: [] };
    return {
      ...p,
      goals: { ...p.goals, [goalId]: { ...gp, milestones: change(gp.milestones).slice(0, MAX_MILESTONES) } },
    };
  });

export async function addMilestone(goalId: string, title: string, due: string) {
  return run(async () => {
    knownGoal(goalId);
    const t = cleanTitle(title);
    await editGoal(goalId, (ms) => {
      if (ms.length >= MAX_MILESTONES) throw new Error(`Keep a goal under ${MAX_MILESTONES} milestones.`);
      return [...ms, { id: randomUUID(), title: t, due: cleanDate(due), done: false }].sort((a, b) =>
        (a.due ?? "9999").localeCompare(b.due ?? "9999"),
      );
    });
  });
}

export async function editMilestone(goalId: string, id: string, title: string, due: string) {
  return run(async () => {
    const t = cleanTitle(title);
    await editGoal(goalId, (ms) => ms.map((m) => (m.id === id ? { ...m, title: t, due: cleanDate(due) } : m)));
  });
}

export async function setMilestoneDone(goalId: string, id: string, done: boolean) {
  return run(async () => {
    await editGoal(goalId, (ms) =>
      ms.map((m) => (m.id === id ? { ...m, done, doneAt: done ? new Date().toISOString() : undefined } : m)),
    );
    if (done) return "Nice work. Logged.";
  });
}

export async function deleteMilestone(goalId: string, id: string) {
  return run(async () => {
    await editGoal(goalId, (ms) => ms.filter((m) => m.id !== id));
  });
}

export async function setTargetDate(goalId: string, date: string) {
  return run(async () => {
    knownGoal(goalId);
    await updatePlan((p) => {
      const gp = p.goals[goalId] ?? { milestones: [] };
      return { ...p, goals: { ...p.goals, [goalId]: { ...gp, targetDate: cleanDate(date) } } };
    });
  });
}

export async function applyStarterPlan() {
  return run(async () => {
    let added = 0;
    await updatePlan((p) => {
      const starter = starterFor(getRoadmap().goals, p);
      added = Object.keys(starter).length;
      const goals = { ...p.goals };
      for (const [id, gp] of Object.entries(starter))
        goals[id] = { ...gp, milestones: gp.milestones.map((m) => ({ ...m, id: randomUUID() })) };
      return { ...p, goals };
    });
    return added
      ? `Added a starter plan for ${added} goal${added > 1 ? "s" : ""}. Edit the dates to fit your weeks.`
      : "Every goal already has a plan.";
  });
}

export async function logCheckIn(note: string, goalId: string) {
  return run(async () => {
    const text = note.trim().slice(0, 500);
    if (!text) throw new Error("Write a line about what you did.");
    if (goalId) knownGoal(goalId);
    await addCheckIn({ id: randomUUID(), at: new Date().toISOString(), goalId: goalId || undefined, note: text });
    return "Checked in.";
  });
}

export async function removeCheckIn(id: string) {
  return run(async () => {
    await deleteCheckIn(id);
  });
}

/** Copies a milestone into the private todo list, linked to its goal. */
export async function milestoneToTodo(goalId: string, title: string, due: string) {
  return run(async () => {
    const text = cleanTitle(title).slice(0, 280);
    await updateTodos((todos) => {
      if (todos.some((x) => !x.done && x.text === text)) throw new Error("That's already on your todo list.");
      if (todos.length >= MAX_TODOS) throw new Error("Your todo list is full.");
      return [
        { id: randomUUID(), text, due: cleanDate(due), goalId, done: false, createdAt: new Date().toISOString() },
        ...todos,
      ];
    });
    revalidatePath("/admin/todos");
    return "Added to your todos.";
  });
}

export async function blockTimeToday() {
  return run(async () => {
    const start = await blockFocusTime(await buildReport(), { confirmed: true });
    revalidatePath("/admin/today");
    return start
      ? `Blocked 45 minutes at ${start} IST on your Today page.`
      : "Today's focus is already on your Today page, or the day is full.";
  });
}

export async function sendNow(kind: "daily" | "weekly" | "test") {
  return run(async () => {
    const res = await runAlert(kind, { force: true });
    const rec = "record" in res ? res.record : undefined;
    if (rec?.error) throw new Error(rec.error);
    return `Sent to ${rec?.channels.join(", ")}.`;
  });
}

export async function saveSettings(s: CompanionSettings) {
  return run(async () => {
    await saveCompanionSettings(s);
    return "Saved.";
  });
}
