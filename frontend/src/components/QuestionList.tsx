import Link from "next/link";
import type { Question } from "@/lib/interview";

/** Numbered interview questions with their category and one-line summary. */
export default function QuestionList({ questions, showRound = false }: { questions: Question[]; showRound?: boolean }) {
  return (
    <ol className="iq-list">
      {questions.map((q) => (
        <li key={q.slug} className="card iq-item">
          <div className="card-body">
            <p className="iq-meta">
              {showRound && <span className="iq-round">Round {q.round === 4 ? "SD" : q.round}</span>}
              <Link href={`/interview/category/${q.categorySlug}`} className="badge badge-muted">
                {q.category}
              </Link>
            </p>
            <h3 className="iq-title">
              <Link href={`/interview/${q.slug}`}>{q.title}</Link>
            </h3>
            {q.summary && <p className="excerpt">{q.summary}</p>}
          </div>
        </li>
      ))}
    </ol>
  );
}
