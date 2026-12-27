import type { Metadata } from "next";
import { canonical } from "@/lib/seo";
import Link from "next/link";
import { getProgressUpdates } from "@/lib/posts";
import { currentQuarter, getRoadmap, quarterKey, STATUS_LABEL, type Goal } from "@/lib/roadmap";
import { tracks } from "@/lib/careerRoadmap";
import { getRoadmapLog } from "@/lib/roadmapLog";

export const metadata: Metadata = {
  title: "Roadmap",
  description: "What I'm learning and building, quarter by quarter, and how far along each goal is.",
  alternates: canonical("/roadmap"),
};

// Re-render daily so "Now / Next / Done" follows the calendar between deploys.
export const revalidate = 86400;

const isExternal = (href: string) => /^https?:\/\//.test(href);

function GoalCard({ goal, proof }: { goal: Goal; proof: number }) {
  return (
    <li id={goal.id} className={`card goal goal-${goal.status}`}>
      <div className="card-body">
        <div className="goal-head">
          <h3 className="goal-title">{goal.title}</h3>
          <span className={`goal-status goal-status-${goal.status}`}>{STATUS_LABEL[goal.status]}</span>
        </div>
        {goal.description && <p className="excerpt">{goal.description}</p>}
        <div
          className="goal-bar"
          role="progressbar"
          aria-valuenow={goal.progress}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label={`${goal.title}: ${goal.progress}% done`}
        >
          <span style={{ width: `${goal.progress}%` }} />
        </div>
        <p className="goal-meta">
          <span>{goal.progress}%</span>
          {proof > 0 && (
            <Link href={`/roadmap/ai-architect#log-${goal.id}`}>
              {proof} proof{proof === 1 ? "" : "s"} →
            </Link>
          )}
          {goal.links.map((l) =>
            isExternal(l.href) ? (
              <a key={l.href} href={l.href} target="_blank" rel="noopener noreferrer">
                {l.label} ↗
              </a>
            ) : (
              <Link key={l.href} href={l.href}>
                {l.label} →
              </Link>
            ),
          )}
        </p>
      </div>
    </li>
  );
}

export default function RoadmapPage() {
  const { goals } = getRoadmap();
  const proofCount = new Map<string, number>();
  const trackIds = new Set<string>(tracks.map((t) => t.id));
  for (const e of getRoadmapLog().entries.filter((x) => trackIds.has(x.goalId))) proofCount.set(e.goalId, (proofCount.get(e.goalId) ?? 0) + 1);
  const now = quarterKey(currentQuarter());
  const quarters = [...new Set(goals.map((g) => g.quarter))].sort((a, b) => quarterKey(b) - quarterKey(a));
  const done = goals.filter((g) => g.status === "done").length;
  const active = goals.filter((g) => g.status === "in-progress").length;

  const label = (q: string) => {
    const k = quarterKey(q);
    return k === now ? `${q} · Now` : k > now ? `${q} · Next` : q;
  };

  return (
    <>
      <section className="hero">
        <p className="eyebrow">Roadmap</p>
        <h1>What I&apos;m working towards</h1>
        <p className="lead">
          My learning and building goals, quarter by quarter. Progress here is updated as I go
          {getProgressUpdates().length > 0 && (
            <>
              ; the <Link href="/progress">weekly updates</Link> say what moved
            </>
          )}
          .
        </p>
        {goals.length > 0 && (
          <p className="roadmap-stats">
            <span>
              <strong>{goals.length}</strong> goals
            </span>
            <span>
              <strong>{active}</strong> in progress
            </span>
            <span>
              <strong>{done}</strong> done
            </span>
          </p>
        )}
      </section>

      <section className="section">
        <div className="roadmap-track-cta">
          <div>
            <h2>AI architect track</h2>
            <p>
              My 2027 plan in five skill tracks: data engineering, evals, AI security, harness engineering and
              architecture, each with a project that proves it.
            </p>
          </div>
          <Link className="button" href="/roadmap/ai-architect">
            See the plan →
          </Link>
        </div>
      </section>

      {quarters.length ? (
        quarters.map((q) => (
          <section key={q} className="section roadmap-quarter">
            <h2 className={quarterKey(q) === now ? "roadmap-now" : undefined}>{label(q)}</h2>
            <ul className="goal-list">
              {goals
                .filter((g) => g.quarter === q)
                .sort(
                  (a, b) =>
                    ["in-progress", "planned", "paused", "done"].indexOf(a.status) -
                    ["in-progress", "planned", "paused", "done"].indexOf(b.status),
                )
                .map((g) => (
                  <GoalCard key={g.id} goal={g} proof={proofCount.get(g.id) ?? 0} />
                ))}
            </ul>
          </section>
        ))
      ) : (
        <p className="muted empty">The roadmap is being written. Check back soon.</p>
      )}
    </>
  );
}
