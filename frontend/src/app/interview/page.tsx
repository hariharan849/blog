import type { Metadata } from "next";
import { canonical } from "@/lib/seo";
import { getQuestions, rounds, type RoundId } from "@/lib/interview";
import QuestionList from "@/components/QuestionList";
import CategoryChips from "@/components/CategoryChips";

export const metadata: Metadata = {
  title: "Interview Prep",
  description:
    "AI engineering interview questions with written answers: LLM internals and RAG, AI system design at scale, agents, evals and AI security, plus system design fundamentals, ML system design, ML breadth and coding, and data engineering.",
  alternates: canonical("/interview"),
};

export default function InterviewPage() {
  const questions = getQuestions();
  const ids = (Object.keys(rounds).map(Number) as RoundId[]).filter((r) => questions.some((q) => q.round === r));

  return (
    <>
      <section className="hero">
        <p className="eyebrow">Interview Prep</p>
        <h1>AI engineering interview questions, answered</h1>
        <p className="lead">
          The questions I expect in a Lead AI Engineer loop, grouped into rounds of rising difficulty, each with a short
          answer to open with, the deeper explanation, worked numbers, likely follow-ups and common mistakes.
        </p>
        <p className="roadmap-stats">
          <span>
            <strong>{questions.length}</strong> questions
          </span>
          {ids.map((r) => (
            <a key={r} href={`#round-${r}`}>
              {rounds[r].name}
            </a>
          ))}
        </p>
      </section>
      <CategoryChips />
      {ids.map((r) => (
        <section key={r} id={`round-${r}`} className="section iq-round-section">
          <h2>
            {rounds[r].name}: {rounds[r].topic}
          </h2>
          <p className="iq-level">
            <span className={`iq-level-badge iq-level-${r}`}>{rounds[r].level}</span>
          </p>
          <QuestionList questions={questions.filter((q) => q.round === r)} />
        </section>
      ))}
    </>
  );
}
