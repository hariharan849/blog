import type { Metadata } from "next";
import { canonical } from "@/lib/seo";
import Link from "next/link";
import { getLessons } from "@/lib/posts";
import { getQuestions, rounds, type RoundId } from "@/lib/interview";
import { formatDate } from "@/lib/format";
import RoundSwitcher, { type RoundGroup } from "./RoundSwitcher";
import "./system-design.css";

export const metadata: Metadata = {
  title: "System Design",
  description:
    "System design in one place: Daily Dose lessons on real architectures, plus interview answers on system design fundamentals, AI systems at scale and ML system design.",
  alternates: canonical("/system-design"),
};

/** Interview rounds that are about system design (see lib/interview.ts). */
const SD_ROUNDS: RoundId[] = [4, 2, 5];
/** Short lane names for the map and the tabs, taken from each round's topic. */
const SHORT: Partial<Record<RoundId, string>> = {
  4: "Building blocks",
  2: "AI systems at scale",
  5: "ML system design",
};
const LESSONS_SHOWN = 6;

export default function SystemDesignPage() {
  const lessons = getLessons().filter((l) => l.topic === "system-design");
  const [latest, ...earlier] = lessons.slice(0, LESSONS_SHOWN);
  const questions = getQuestions();
  const groups: RoundGroup[] = SD_ROUNDS.map((r) => ({
    id: r,
    short: SHORT[r] ?? rounds[r].name,
    name: rounds[r].name,
    topic: rounds[r].topic,
    questions: questions.filter((q) => q.round === r),
  })).filter((g) => g.questions.length);
  const questionCount = groups.reduce((n, g) => n + g.questions.length, 0);

  // Categories per round, in the order they first appear, for the map in the hero.
  const lanes = groups.map((g) => {
    const cats = new Map<string, { name: string; slug: string; count: number }>();
    for (const q of g.questions) {
      const c = cats.get(q.categorySlug) ?? { name: q.category, slug: q.categorySlug, count: 0 };
      c.count += 1;
      cats.set(q.categorySlug, c);
    }
    return { ...g, cats: [...cats.values()] };
  });

  return (
    <div className="sd">
      <section className="sd-hero" aria-labelledby="sd-title">
        <div className="sd-hero-text">
          <h1 id="sd-title">How real systems are built</h1>
          <p className="sd-lead">Daily Dose architecture lessons, next to the interview questions I prepare.</p>
          <p className="sd-actions">
            <a className="sd-btn" href="#lessons">
              Read {lessons.length} lessons
            </a>
            <a className="sd-btn-quiet" href="#interview">
              Practise {questionCount} questions
            </a>
          </p>
        </div>

        <figure className="sd-map" aria-label="Diagram of the system design material on this page">
          <a className="sd-node sd-node-root" href="#lessons">
            <span className="sd-node-name">Daily Dose lessons</span>
            <span className="sd-node-count num">{lessons.length}</span>
          </a>
          <div className="sd-lanes">
            {lanes.map((lane) => (
              <div key={lane.id} className="sd-lane">
                <p className="sd-lane-head">
                  <span>{lane.short}</span>
                  <span className="num">{lane.questions.length}</span>
                </p>
                <ul className="sd-lane-nodes">
                  {lane.cats.map((c) => (
                    <li key={c.slug}>
                      <Link className="sd-node" href={`/interview/category/${c.slug}`}>
                        <span className="sd-node-name">{c.name}</span>
                        <span className="sd-node-count num">{c.count}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
          <figcaption>Interview questions by round and category. Each box opens its category.</figcaption>
        </figure>
      </section>

      {latest ? (
        <section id="lessons" className="sd-latest" aria-labelledby="sd-latest-title">
          <time className="sd-latest-date" dateTime={latest.date}>
            {formatDate(latest.date)}
          </time>
          <h2 id="sd-latest-title" className="sd-latest-title">
            <Link href={`/daily/lessons/${latest.slug}`}>{latest.title}</Link>
          </h2>
          <div className="sd-latest-body">
            {latest.summary && <p className="sd-latest-summary">{latest.summary}</p>}
            <div className="sd-latest-side">
              <p className="sd-facts">
                <span>{latest.readingMinutes} min read</span>
                {latest.tags.length > 0 && (
                  <span className="sd-tags">
                    {latest.tags.map((t) => (
                      <span key={t}>#{t}</span>
                    ))}
                  </span>
                )}
              </p>
              <Link className="sd-btn" href={`/daily/lessons/${latest.slug}`}>
                Read the lesson
              </Link>
            </div>
          </div>
        </section>
      ) : (
        <section id="lessons" className="sd-latest">
          <p className="sd-empty">No system design lessons yet. New ones land here as the daily run writes them.</p>
        </section>
      )}

      {earlier.length > 0 && (
        <section className="sd-more" aria-labelledby="sd-more-title">
          <div className="sd-head">
            <h2 id="sd-more-title">More from the Daily Dose</h2>
            {lessons.length > LESSONS_SHOWN && (
              <Link className="sd-link" href="/daily/lessons?topic=system-design">
                See all {lessons.length} lessons
              </Link>
            )}
          </div>
          <ol className="sd-index">
            {earlier.map((l) => (
              <li key={l.slug} className="sd-row">
                <time className="sd-row-date" dateTime={l.date}>
                  {formatDate(l.date)}
                </time>
                <div className="sd-row-main">
                  <h3 className="sd-row-title">
                    <Link href={`/daily/lessons/${l.slug}`}>{l.title}</Link>
                  </h3>
                  {l.summary && <p className="sd-row-summary">{l.summary}</p>}
                </div>
                <p className="sd-row-side">
                  <span>{l.readingMinutes} min</span>
                  {l.tags.length > 0 && (
                    <span className="sd-tags">
                      {l.tags.map((t) => (
                        <span key={t}>#{t}</span>
                      ))}
                    </span>
                  )}
                </p>
              </li>
            ))}
          </ol>
        </section>
      )}

      {groups.length > 0 && (
        <section id="interview" className="sd-rounds" aria-labelledby="sd-rounds-title">
          <div className="sd-head">
            <h2 id="sd-rounds-title">Interview questions, by round</h2>
          </div>
          <RoundSwitcher groups={groups} />
        </section>
      )}
    </div>
  );
}
