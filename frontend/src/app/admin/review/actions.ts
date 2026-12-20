"use server";

import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { kvConfigured } from "@/lib/kv";
import { commitRepoFiles, readRepoFile } from "@/lib/repoFiles";
import { getRoadmap, parseRoadmap, ROADMAP_PATH, serializeRoadmap } from "@/lib/roadmap";
import {
  getRoadmapLog,
  LOG_PATH,
  parseEntry,
  parseLog,
  PROOF_DIR,
  serializeLog,
  type ProofEntry,
  type RoadmapLog,
} from "@/lib/roadmapLog";
import { applyReview, parseReview, reviewToUpdate } from "@/lib/review";
import { deleteDraft, getDraft, progressFile, progressPath } from "@/lib/weekly";

export type ReviewResult = { ok: boolean; message: string; entries?: ProofEntry[] };

const MAX_IMAGE_BYTES = 3 * 1024 * 1024;
const IMAGE_TYPES: Record<string, string> = { "image/webp": "webp", "image/png": "png", "image/jpeg": "jpg" };

const fail = (err: unknown): ReviewResult => {
  if (err instanceof Error && err.message === "Unauthorized") return { ok: false, message: "Please sign in again." };
  console.error(err);
  return { ok: false, message: err instanceof Error ? err.message : "Something went wrong." };
};

/** Latest committed copies, so changes made since the last deploy aren't lost. */
async function latestLog(): Promise<RoadmapLog> {
  const file = await readRepoFile(LOG_PATH);
  if (!file) return getRoadmapLog();
  try {
    return parseLog(JSON.parse(file.text));
  } catch {
    return getRoadmapLog();
  }
}
async function latestRoadmap() {
  const file = await readRepoFile(ROADMAP_PATH);
  if (!file) return getRoadmap();
  try {
    return parseRoadmap(JSON.parse(file.text));
  } catch {
    return getRoadmap();
  }
}

/** Adds a screenshot, GitHub link, link or note to the public proof log. */
export async function addProof(form: FormData): Promise<ReviewResult> {
  try {
    const admin = await requireAdmin();
    const roadmap = await latestRoadmap();
    const entry = parseEntry(
      {
        kind: form.get("kind"),
        date: form.get("date"),
        goalId: form.get("goalId"),
        title: form.get("title"),
        note: form.get("note"),
        url: form.get("url"),
        // A placeholder so validation passes; replaced below once the file checks out.
        image: form.get("kind") === "screenshot" ? "/roadmap-proof/pending.webp" : undefined,
      },
      new Set(roadmap.goals.map((g) => g.id)),
    );

    const changes: { path: string; content: Buffer | string }[] = [];
    if (entry.kind === "screenshot") {
      const file = form.get("image");
      if (!(file instanceof File) || file.size === 0) throw new Error("Attach a screenshot.");
      const ext = IMAGE_TYPES[file.type];
      if (!ext) throw new Error("Screenshots must be PNG, JPEG or WebP.");
      if (file.size > MAX_IMAGE_BYTES) throw new Error("That image is over 3 MB.");
      const name = `${entry.id}.${ext}`;
      entry.image = `/roadmap-proof/${name}`;
      changes.push({ path: `${PROOF_DIR}/${name}`, content: Buffer.from(await file.arrayBuffer()) });
    }

    const log = await latestLog();
    const next = { entries: [entry, ...log.entries] };
    changes.push({ path: LOG_PATH, content: serializeLog(next) });
    await commitRepoFiles(changes, `Roadmap proof: ${entry.title} (from /admin by @${admin.login})`);
    revalidatePath("/admin/review");
    return {
      ok: true,
      message: "Added. It shows on the roadmap after the next deploy, usually within two minutes.",
      entries: parseLog(next).entries,
    };
  } catch (err) {
    return fail(err);
  }
}

export async function deleteProof(id: string): Promise<ReviewResult> {
  try {
    const admin = await requireAdmin();
    const log = await latestLog();
    const gone = log.entries.find((e) => e.id === id);
    if (!gone) return { ok: true, message: "Already removed.", entries: log.entries };
    const next = { entries: log.entries.filter((e) => e.id !== id) };
    await commitRepoFiles(
      [
        { path: LOG_PATH, content: serializeLog(next) },
        ...(gone.image ? [{ path: `frontend/public${gone.image}`, content: null }] : []),
      ],
      `Remove roadmap proof: ${gone.title} (from /admin by @${admin.login})`,
    );
    revalidatePath("/admin/review");
    return { ok: true, message: "Removed.", entries: next.entries };
  } catch (err) {
    return fail(err);
  }
}

/**
 * Publishes the weekly review: updates each goal's progress and status in
 * content/roadmap.json and writes the week's update for /progress, in one commit.
 */
export async function publishReview(input: unknown): Promise<ReviewResult> {
  try {
    const admin = await requireAdmin();
    const roadmap = await latestRoadmap();
    const review = parseReview(input, roadmap.goals);
    if (!review.tracks.length) throw new Error("Nothing to review.");

    const end = review.weekEnding;
    const start = new Date(Date.parse(`${end}T00:00:00Z`) - 6 * 86400_000).toISOString().slice(0, 10);
    const proof = (await latestLog()).entries.filter((e) => e.date >= start && e.date <= end);

    const update = reviewToUpdate(review, roadmap.goals, proof);
    await commitRepoFiles(
      [
        { path: ROADMAP_PATH, content: serializeRoadmap(applyReview(roadmap, review)) },
        { path: progressPath(end), content: progressFile({ ...update, weekEnding: end }) },
      ],
      `Weekly review for ${end} (from /admin by @${admin.login})`,
    );

    // The review replaces the Sunday auto-draft for the same week.
    if (kvConfigured) {
      const draft = await getDraft().catch(() => null);
      if (draft?.weekEnding === end) await deleteDraft().catch(() => undefined);
    }
    revalidatePath("/admin/review");
    revalidatePath("/admin/progress");
    return {
      ok: true,
      message: "Published. The roadmap and /progress update after the next deploy, usually within two minutes.",
    };
  } catch (err) {
    return fail(err);
  }
}
