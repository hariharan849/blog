import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getAdmin } from "@/lib/auth";
import { getRoadmap, parseRoadmap, ROADMAP_PATH } from "@/lib/roadmap";
import { getRoadmapLog, LOG_PATH, parseLog } from "@/lib/roadmapLog";
import { readRepoFile, repoWritesConfigured } from "@/lib/repoFiles";
import { weekBounds } from "@/lib/weekly";
import AdminTabs from "../AdminTabs";
import ReviewClient from "./ReviewClient";
import "./review.css";

export const metadata: Metadata = { title: "Roadmap review", robots: { index: false } };
export const dynamic = "force-dynamic";

const ORDER = ["in-progress", "planned", "paused", "done"];

export default async function AdminReviewPage() {
  if (!(await getAdmin())) redirect("/admin?next=/admin/review");

  // Work on the latest committed files, so saves made since the last deploy aren't lost.
  const [roadmapFile, logFile] = await Promise.all([readRepoFile(ROADMAP_PATH), readRepoFile(LOG_PATH)]);
  let goals = getRoadmap().goals;
  let entries = getRoadmapLog().entries;
  try {
    if (roadmapFile) goals = parseRoadmap(JSON.parse(roadmapFile.text)).goals;
  } catch {
    /* deployed copy */
  }
  try {
    if (logFile) entries = parseLog(JSON.parse(logFile.text)).entries;
  } catch {
    /* deployed copy */
  }
  goals = [...goals].sort((a, b) => ORDER.indexOf(a.status) - ORDER.indexOf(b.status));

  const now = new Date();
  const thisWeek = weekBounds(now).weekEnding;
  const lastWeek = weekBounds(new Date(now.getTime() - 7 * 86400_000)).weekEnding;
  const today = new Date(now.getTime() + 330 * 60_000).toISOString().slice(0, 10);

  return (
    <div className="narrow admin">
      <section className="hero">
        <AdminTabs current="/admin/review" />
        <h1>Roadmap review</h1>
        <p className="muted">
          Log proof as you go (a screenshot, a GitHub link, a link or a note) and do a weekly review on Sunday. Both are
          public: proof for the five AI architect tracks shows on{" "}
          <Link href="/roadmap/ai-architect">the AI architect page</Link>, and the review becomes that week&apos;s{" "}
          <Link href="/progress">progress update</Link>. Don&apos;t upload anything with private details in it.
        </p>
        {!repoWritesConfigured && (
          <p className="field-error small">
            Saving needs ADMIN_GITHUB_TOKEN on Vercel: a fine-grained GitHub token for this repository with
            &ldquo;Contents: read and write&rdquo;.
          </p>
        )}
      </section>
      <ReviewClient
        goals={goals}
        initialEntries={entries}
        today={today}
        weeks={[thisWeek, lastWeek]}
        canSave={repoWritesConfigured}
      />
    </div>
  );
}
