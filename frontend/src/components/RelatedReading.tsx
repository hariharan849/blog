import Link from "next/link";
import type { RelatedItem } from "@/lib/related";
import { formatDate } from "@/lib/format";

const KIND_LABEL = { post: "Blog post", lesson: "Daily lesson", answer: "Interview answer", project: "Project" } as const;

/** "Keep reading" cards at the end of a post, lesson, interview answer or project. */
export default function RelatedReading({ items }: { items: RelatedItem[] }) {
  if (items.length === 0) return null;
  return (
    <section className="related" aria-labelledby="related-heading">
      <h2 id="related-heading">Keep reading</h2>
      <ul>
        {items.map((i) => (
          <li key={i.href}>
            <Link href={i.href} className="related-card">
              <span className="related-kind">{KIND_LABEL[i.kind]}</span>
              <span className="related-title">{i.title}</span>
              {(i.date || i.readingMinutes) && (
                <span className="related-meta">
                  {i.date && <time dateTime={i.date}>{formatDate(i.date)}</time>}
                  {i.date && i.readingMinutes && " · "}
                  {i.readingMinutes && `${i.readingMinutes} min read`}
                </span>
              )}
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
