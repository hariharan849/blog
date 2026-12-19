"use client";

import Link from "next/link";
import { useRef, useState, type KeyboardEvent } from "react";
import type { Question, RoundId } from "@/lib/interview";

export type RoundGroup = { id: RoundId; short: string; name: string; topic: string; questions: Question[] };

/**
 * The system design interview rounds behind one tab strip. Every round is in the HTML;
 * only the first shows before the script runs, and each panel links to its round in Interview Prep.
 */
export default function RoundSwitcher({ groups }: { groups: RoundGroup[] }) {
  const [active, setActive] = useState(0);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);

  const onKey = (e: KeyboardEvent<HTMLButtonElement>, i: number) => {
    const last = groups.length - 1;
    const next =
      e.key === "ArrowRight" ? (i === last ? 0 : i + 1) : e.key === "ArrowLeft" ? (i === 0 ? last : i - 1) : e.key === "Home" ? 0 : e.key === "End" ? last : -1;
    if (next < 0) return;
    e.preventDefault();
    setActive(next);
    tabs.current[next]?.focus();
  };

  return (
    <div className="sd-switch">
      <div className="sd-tabs" role="tablist" aria-label="Interview rounds">
        {groups.map((g, i) => (
          <button
            key={g.id}
            ref={(el) => {
              tabs.current[i] = el;
            }}
            type="button"
            role="tab"
            id={`sd-tab-${g.id}`}
            aria-selected={i === active}
            aria-controls={`sd-panel-${g.id}`}
            tabIndex={i === active ? 0 : -1}
            className="sd-tab"
            onClick={() => setActive(i)}
            onKeyDown={(e) => onKey(e, i)}
          >
            <span>{g.short}</span>
            <span className="sd-tab-count num">{g.questions.length}</span>
          </button>
        ))}
      </div>

      {groups.map((g, i) => (
        <div
          key={g.id}
          role="tabpanel"
          id={`sd-panel-${g.id}`}
          aria-labelledby={`sd-tab-${g.id}`}
          className="sd-panel"
          hidden={i !== active}
        >
          <div className="sd-panel-head">
            <p className="sd-panel-topic">{g.topic}</p>
            <Link className="sd-link" href={`/interview#round-${g.id}`}>
              Open {g.name} in Interview Prep
            </Link>
          </div>
          <ol className="sd-questions">
            {g.questions.map((q) => (
              <li key={q.slug} className="sd-q">
                <h3 className="sd-q-title">
                  <Link href={`/interview/${q.slug}`}>{q.title}</Link>
                </h3>
                {q.summary && <p className="sd-q-summary">{q.summary}</p>}
                <Link className="sd-q-cat" href={`/interview/category/${q.categorySlug}`}>
                  {q.category}
                </Link>
              </li>
            ))}
          </ol>
        </div>
      ))}
    </div>
  );
}
