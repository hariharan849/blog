import { STATUSES, STATUS_LABEL, type Goal, type GoalStatus, type Roadmap } from "./roadmapTypes";
import { githubLabel, PROOF_KIND_LABEL, type ProofEntry } from "./roadmapLogTypes";

/**
 * Weekly roadmap review: for each open goal, the new progress and status, what
 * moved and what's in the way, plus what I learned and next week's plan. Publishing
 * it updates content/roadmap.json and writes the week's update for /progress in
 * one commit. Safe to import from client components.
 */
export type TrackReview = { goalId: string; progress: number; status: GoalStatus; did: string; blocked: string };
export type WeeklyReview = { weekEnding: string; tracks: TrackReview[]; learned: string; next: string };

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const str = (v: unknown, max: number) => String(v ?? "").slice(0, max);

export function parseReview(input: unknown, goals: Goal[]): WeeklyReview {
  const o = (input ?? {}) as Record<string, unknown>;
  const weekEnding = String(o.weekEnding ?? "");
  if (!DATE_RE.test(weekEnding)) throw new Error("Bad week.");
  const ids = new Set(goals.map((g) => g.id));
  const tracks = (Array.isArray(o.tracks) ? o.tracks : [])
    .map((t) => (t ?? {}) as Record<string, unknown>)
    .filter((t) => ids.has(String(t.goalId)))
    .map((t): TrackReview => {
      const status = String(t.status) as GoalStatus;
      const progress = Math.round(Number(t.progress));
      return {
        goalId: String(t.goalId),
        status: STATUSES.includes(status) ? status : "planned",
        progress: status === "done" ? 100 : Number.isFinite(progress) ? Math.min(100, Math.max(0, progress)) : 0,
        did: str(t.did, 2000).trim(),
        blocked: str(t.blocked, 1000).trim(),
      };
    });
  return { weekEnding, tracks, learned: str(o.learned, 3000).trim(), next: str(o.next, 3000).trim() };
}

/** The roadmap with each reviewed goal's progress and status applied. */
export function applyReview(roadmap: Roadmap, review: WeeklyReview): Roadmap {
  const byId = new Map(review.tracks.map((t) => [t.goalId, t]));
  return {
    goals: roadmap.goals.map((g) => {
      const t = byId.get(g.id);
      return t ? { ...g, progress: t.progress, status: t.status } : g;
    }),
  };
}

const lines = (text: string) =>
  text
    .split("\n")
    .map((l) => l.trim().replace(/^[-*]\s+/, ""))
    .filter(Boolean);

function proofLine(e: ProofEntry) {
  const note = e.note ? `. ${e.note.replace(/\s+/g, " ")}` : "";
  if (e.kind === "github" && e.url) {
    const gh = githubLabel(e.url);
    return `- [${e.title}](${e.url})${gh ? ` (${gh.repo}, ${gh.what})` : ""}${note}`;
  }
  if (e.url) return `- [${e.title}](${e.url})${note}`;
  if (e.image) return `- ${e.title}${note}\n\n  ![${e.title.replace(/[[\]]/g, "")}](${e.image})`;
  return `- ${PROOF_KIND_LABEL[e.kind]}: ${e.title}${note}`;
}

/** Title, summary and markdown body for the week's /progress update. */
export function reviewToUpdate(review: WeeklyReview, before: Goal[], proof: ProofEntry[]) {
  const goal = (id: string) => before.find((g) => g.id === id);
  const moved = review.tracks.filter((t) => {
    const g = goal(t.goalId);
    if (!g) return false;
    return (
      t.did || t.blocked || proof.some((p) => p.goalId === t.goalId) || g.progress !== t.progress || g.status !== t.status
    );
  });
  // Goals that were already done and stayed done add nothing to the week.
  const listed = review.tracks.filter((t) => !(t.status === "done" && goal(t.goalId)?.status === "done"));
  const body: string[] = [];

  body.push("## Roadmap", "");
  body.push("| Goal | Progress | Status |", "| --- | --- | --- |");
  for (const t of listed) {
    const g = goal(t.goalId);
    if (!g) continue;
    const delta = t.progress - g.progress;
    body.push(
      `| [${g.title.replace(/\|/g, "/")}](/roadmap#${g.id}) | ${t.progress}%${delta ? ` (${delta > 0 ? "+" : ""}${delta})` : ""} | ${STATUS_LABEL[t.status]} |`,
    );
  }

  for (const t of moved) {
    const g = goal(t.goalId);
    if (!g) continue;
    const items = proof.filter((p) => p.goalId === t.goalId);
    if (!t.did && !t.blocked && !items.length) continue;
    body.push("", `### ${g.title}`, "");
    for (const l of lines(t.did)) body.push(`- ${l}`);
    if (items.length) body.push("", "**Proof**", "", ...items.map(proofLine));
    if (t.blocked) body.push("", `**Blocked by:** ${lines(t.blocked).join("; ")}`);
  }

  if (review.learned) body.push("", "## What I learned", "", ...lines(review.learned).map((l) => `- ${l}`));
  if (review.next) body.push("", "## Next week", "", ...lines(review.next).map((l) => `- ${l}`));

  const weekLabel = new Date(`${review.weekEnding}T00:00:00Z`).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  });
  const gained = review.tracks.reduce((n, t) => n + Math.max(0, t.progress - (goal(t.goalId)?.progress ?? t.progress)), 0);
  const summary = [
    `${moved.length} goal${moved.length === 1 ? "" : "s"} moved`,
    proof.length ? `${proof.length} piece${proof.length === 1 ? "" : "s"} of proof` : "",
    gained ? `+${gained} progress points` : "",
  ]
    .filter(Boolean)
    .join(", ");
  return { title: `Week ending ${weekLabel}`, summary: `${summary}.`, body: body.join("\n") };
}
