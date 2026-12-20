import fs from "node:fs";
import path from "node:path";
import { PROOF_KINDS, type ProofEntry, type ProofKind, type RoadmapLog } from "./roadmapLogTypes";

/**
 * Proof-of-work log for the roadmap: screenshots, GitHub links, other links and
 * short notes, each tied to a roadmap goal. Stored in content/roadmap-log.json and
 * public/roadmap-proof/, written from /admin/review by committing to the repo.
 * This repository is public, so everything in the log is public too.
 */
export * from "./roadmapLogTypes";

export const LOG_PATH = "frontend/content/roadmap-log.json";
export const PROOF_DIR = "frontend/public/roadmap-proof";
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const IMAGE_RE = /^\/roadmap-proof\/[\w.-]+\.(webp|png|jpe?g)$/;

const str = (v: unknown, max: number) =>
  String(v ?? "")
    .trim()
    .slice(0, max);

/** Validates one entry from untrusted input. Throws with a readable message. */
export function parseEntry(input: unknown, goalIds?: Set<string>): ProofEntry {
  const o = (input ?? {}) as Record<string, unknown>;
  const kind = str(o.kind, 20) as ProofKind;
  if (!PROOF_KINDS.includes(kind)) throw new Error("Unknown proof type.");
  const date = str(o.date, 10);
  if (!DATE_RE.test(date)) throw new Error("Pick a date.");
  const goalId = str(o.goalId, 80);
  if (!goalId || (goalIds && !goalIds.has(goalId))) throw new Error("Pick the roadmap goal this moves forward.");
  const title = str(o.title, 140);
  if (!title) throw new Error("Give it a short title.");
  const url = str(o.url, 500) || undefined;
  if (url && !/^https:\/\//.test(url)) throw new Error("Links must start with https://");
  if (kind === "github" && !url?.startsWith("https://github.com/")) throw new Error("Paste a github.com link.");
  if (kind === "link" && !url) throw new Error("Paste the link.");
  const image = str(o.image, 200) || undefined;
  if (image && !IMAGE_RE.test(image)) throw new Error("Bad image path.");
  if (kind === "screenshot" && !image) throw new Error("Attach a screenshot.");
  return {
    id: str(o.id, 40) || `${date}-${Math.random().toString(36).slice(2, 8)}`,
    date,
    goalId,
    kind,
    title,
    note: str(o.note, 1000),
    ...(url ? { url } : {}),
    ...(image ? { image } : {}),
  };
}

export function parseLog(input: unknown): RoadmapLog {
  const raw = (input as { entries?: unknown })?.entries;
  if (!Array.isArray(raw)) return { entries: [] };
  const entries: ProofEntry[] = [];
  for (const e of raw) {
    try {
      entries.push(parseEntry(e));
    } catch {
      /* skip a broken entry rather than break the page */
    }
  }
  return { entries: sortEntries(entries) };
}

export const sortEntries = (entries: ProofEntry[]) =>
  [...entries].sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));

export const serializeLog = (log: RoadmapLog) => `${JSON.stringify({ entries: sortEntries(log.entries) }, null, 2)}\n`;

/** The log as deployed with this build. */
export function getRoadmapLog(): RoadmapLog {
  try {
    const file = path.join(process.cwd(), "content", "roadmap-log.json");
    return parseLog(JSON.parse(fs.readFileSync(file, "utf8")));
  } catch {
    return { entries: [] };
  }
}
