import type { Metadata } from "next";
import Link from "next/link";
import { getLessons } from "@/lib/posts";
import { getQuestions, rounds, type RoundId } from "@/lib/interview";
import LessonCard from "@/components/LessonCard";
import QuestionList from "@/components/QuestionList";

export const metadata: Metadata = {
  title: "System Design",
  description:
    "System design in one place: Daily Dose lessons on real architectures, plus interview answers on system design fundamentals, AI systems at scale and ML system design.",
};

/** Interview rounds that are about system design (see lib/interview.ts). */
const SD_ROUNDS: RoundId[] = [4, 2, 5];
const LESSONS_SHOWN = 6;

export default function SystemDesignPage() {
  const lessons = getLessons().filter((l) => l.topic === "system-design");
  const questions = getQuestions();
  const groups = SD_ROUNDS.map((r) => ({ id: r, ...rounds[r], questions: questions.filter((q) => q.round === r) })).filter(
    (g) => g.questions.length,
  );
  const questionCount = groups.reduce((n, g) => n + g.questions.length, 0);

  return (
    <>
      <section className="hero">
        <p className="eyebrow">System Design</p>
        <h1>How real systems are built, and how to explain them</h1>
        <p className="lead">
          Architecture lessons from the Daily Dose, next to the system design questions I prepare for: the classic
          building blocks, AI systems at scale, and ML system design.
        </p>
        <p className="roadmap-stats">
          <a href="#lessons">
            <strong>{lessons.length}</strong> lessons
          </a>
          <a href="#interview">
            <strong>{questionCount}</strong> interview questions
          </a>
        </p>
      </section>

      <section id="lessons" className="section">
        <div className="section-head">
          <h2 className="section-title">Daily Dose lessons</h2>
          {lessons.length > LESSONS_SHOWN && (
            <Link href="/daily/lessons?topic=system-design">All {lessons.length} lessons →</Link>
          )}
        </div>
        {lessons.length ? (
          <div className="stack">
            {lessons.slice(0, LESSONS_SHOWN).map((l) => (
              <LessonCard key={l.slug} lesson={l} />
            ))}
          </div>
        ) : (
          <p className="muted empty">No system design lessons yet. New ones land here as the daily run writes them.</p>
        )}
      </section>

      <div id="interview">
        {groups.map((g) => (
          <section key={g.id} className="section iq-round-section">
            <div className="section-head">
              <h2 className="section-title">{g.topic}</h2>
              <Link href={`/interview#round-${g.id}`}>{g.name} in Interview Prep →</Link>
            </div>
            <QuestionList questions={g.questions} />
          </section>
        ))}
      </div>
    </>
  );
}
