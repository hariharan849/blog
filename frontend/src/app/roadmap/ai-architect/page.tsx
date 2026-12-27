import type { Metadata } from "next";
import { canonical } from "@/lib/seo";
import Link from "next/link";
import { getProgressUpdates } from "@/lib/posts";
import type { ReactNode } from "react";
import { getRoadmap, STATUS_LABEL } from "@/lib/roadmap";
import { interviewRhythm, tracks, weeklyBudget } from "@/lib/careerRoadmap";
import { getRoadmapLog } from "@/lib/roadmapLog";
import ProofLog from "./ProofLog";
import "./ai-architect.css";

export const metadata: Metadata = {
  title: "AI architect roadmap",
  description:
    "My 2027 plan from AI engineer to AI architect: data engineering, evals, AI security, harness engineering and architecture, each with a project that proves it.",
  alternates: canonical("/roadmap/ai-architect"),
};

export const revalidate = 86400;

const isExternal = (href: string) => /^https?:\/\//.test(href);

function RefLink({ href, children }: { href: string; children: ReactNode }) {
  return isExternal(href) ? (
    <a href={href} target="_blank" rel="noopener noreferrer">
      {children} <span aria-hidden="true">↗</span>
    </a>
  ) : (
    <Link href={href}>
      {children} <span aria-hidden="true">→</span>
    </Link>
  );
}

export default function AiArchitectRoadmapPage() {
  const goals = new Map(getRoadmap().goals.map((g) => [g.id, g]));
  const quarters = [...new Set(tracks.map((t) => t.quarter))];
  const hours = weeklyBudget.reduce((n, b) => n + b.hours, 0);
  const trackIds = new Set<string>(tracks.map((t) => t.id));
  const proof = getRoadmapLog().entries.filter((e) => trackIds.has(e.goalId));

  return (
    <div className="ar">
      <section className="ar-hero" aria-labelledby="ar-title">
        <p className="ar-crumb">
          <Link href="/roadmap">Roadmap</Link> <span aria-hidden="true">/</span> AI architect
        </p>
        <h1 id="ar-title">From AI engineer to AI architect</h1>
        <p className="ar-lead">
          Five skill tracks across 2027. Each one ends with something I ship and write up here, and interview
          practice runs alongside all of them.
        </p>

        <ol className="ar-timeline" aria-label="Tracks by quarter">
          {quarters.map((q) => (
            <li key={q} className="ar-quarter">
              <span className="ar-quarter-name num">{q}</span>
              <ul>
                {tracks
                  .filter((t) => t.quarter === q)
                  .map((t) => {
                    const g = goals.get(t.id);
                    return (
                      <li key={t.id}>
                        <a className="ar-chip" href={`#${t.id}`}>
                          <span className="ar-chip-num num">{t.step}</span>
                          <span className="ar-chip-name">{t.name}</span>
                          <span className="ar-chip-bar" aria-hidden="true">
                            <span style={{ width: `${g?.progress ?? 0}%` }} />
                          </span>
                        </a>
                      </li>
                    );
                  })}
              </ul>
            </li>
          ))}
          <li className="ar-quarter ar-quarter-always">
            <span className="ar-quarter-name">All year</span>
            <ul>
              <li>
                <a className="ar-chip" href="#interview">
                  <span className="ar-chip-num num">+</span>
                  <span className="ar-chip-name">Interview practice</span>
                </a>
              </li>
            </ul>
          </li>
        </ol>

        <div className="ar-budget" aria-label={`Weekly time budget: ${hours} hours`}>
          <p className="ar-budget-label">
            <span className="num">{hours}</span> hours a week
          </p>
          <div className="ar-budget-bar">
            {weeklyBudget.map((b) => (
              <span key={b.label} style={{ flexGrow: b.hours }}>
                {b.label} <span className="num">{b.hours}h</span>
              </span>
            ))}
          </div>
        </div>
      </section>

      {proof.length > 0 && <ProofLog entries={proof} tracks={tracks.map((t) => ({ id: t.id, name: t.name }))} />}

      <section className="ar-tracks" aria-label="The five tracks">
        {tracks.map((t) => {
          const g = goals.get(t.id);
          const mine = proof.filter((e) => e.goalId === t.id);
          return (
            <article key={t.id} id={t.id} className="ar-track" aria-labelledby={`${t.id}-title`}>
              <header className="ar-track-head">
                <span className="ar-track-num num">{t.step}</span>
                <div className="ar-track-title">
                  <h2 id={`${t.id}-title`}>{t.name}</h2>
                  <p className="ar-track-why">{t.why}</p>
                </div>
                <p className="ar-track-meta">
                  <span className="num">{t.quarter}</span>
                  {g && (
                    <span className={`ar-status ar-status-${g.status}`}>
                      {STATUS_LABEL[g.status]} · <span className="num">{g.progress}%</span>
                    </span>
                  )}
                </p>
              </header>

              <ol className="ar-modules">
                {t.modules.map((m) => (
                  <li key={m.title} className="ar-module">
                    <p className="ar-module-when num">{m.when}</p>
                    <h3>{m.title}</h3>
                    <ul>
                      {m.topics.map((topic) => (
                        <li key={topic}>{topic}</li>
                      ))}
                    </ul>
                  </li>
                ))}
              </ol>

              <div className="ar-proof">
                <div className="ar-build">
                  <p className="ar-label">Build</p>
                  <h3>{t.build.title}</h3>
                  <p>{t.build.text}</p>
                </div>
                <div className="ar-done">
                  <p className="ar-label">Done when</p>
                  <ul>
                    {t.doneWhen.map((d) => (
                      <li key={d}>{d}</li>
                    ))}
                  </ul>
                </div>
              </div>

              <p className="ar-track-proof">
                {mine.length ? (
                  <>
                    <span className="num">{mine.length}</span> logged, latest: {mine[0].title}.{" "}
                    <a href={`#log-${t.id}`}>See the proof →</a>
                  </>
                ) : (
                  <>Nothing logged for this track yet.</>
                )}
              </p>

              <div className="ar-links">
                <div>
                  <p className="ar-label">Practise</p>
                  <ul>
                    {t.practice.map((p) => (
                      <li key={p.href}>
                        <RefLink href={p.href}>{p.label}</RefLink>
                      </li>
                    ))}
                  </ul>
                </div>
                <div>
                  <p className="ar-label">References</p>
                  <ul>
                    {t.references.map((r) => (
                      <li key={r.href}>
                        <RefLink href={r.href}>{r.label}</RefLink>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </article>
          );
        })}
      </section>

      <section id="interview" className="ar-interview" aria-labelledby="ar-interview-title">
        <h2 id="ar-interview-title" className="ar-section-title">
          Interview practice, all year
        </h2>
        <p className="ar-section-lead">
          Big-tech and finance AI loops still test coding and classic ML design, and now add GenAI design with evals,
          security and cost. These run every week, whatever track I&apos;m on.
        </p>
        <ul className="ar-rhythm">
          {interviewRhythm.map((r) => (
            <li key={r.name}>
              <h3>{r.name}</h3>
              <p className="ar-rhythm-cadence num">{r.cadence}</p>
              <p>{r.text}</p>
            </li>
          ))}
        </ul>
        <p className="ar-foot">
          Written answers for all of this live on the <Link href="/interview">Interview tab</Link>. Track progress is
          on the <Link href="/roadmap">roadmap</Link>
          {getProgressUpdates().length > 0 && (
            <>
              {" "}
              and what moved each week is in the <Link href="/progress">weekly updates</Link>
            </>
          )}
          .
        </p>
      </section>
    </div>
  );
}
