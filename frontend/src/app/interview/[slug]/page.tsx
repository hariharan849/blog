import type { Metadata } from "next";
import { canonical } from "@/lib/seo";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getAnswer, getQuestions, rounds } from "@/lib/interview";
import { SITE_URL } from "@/lib/format";
import TableOfContents from "@/components/TableOfContents";
import ReadingProgress from "@/components/ReadingProgress";
import { getRelated } from "@/lib/related";
import RelatedReading from "@/components/RelatedReading";
import ShareLinks from "@/components/ShareLinks";

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return getQuestions().map((q) => ({ slug: q.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const answer = getAnswer((await params).slug);
  if (!answer) return {};
  return {
    title: `${answer.title} · Interview Prep`,
    description: answer.summary,
    alternates: canonical(`/interview/${answer.slug}`),
    openGraph: { type: "article", title: answer.title, description: answer.summary },
  };
}

export default async function AnswerPage({ params }: Props) {
  const answer = getAnswer((await params).slug);
  if (!answer) notFound();
  const round = rounds[answer.round];
  const inRound = getQuestions().filter((q) => q.round === answer.round);
  const i = inRound.findIndex((q) => q.slug === answer.slug);
  const prev = inRound[i - 1];
  const next = inRound[i + 1];

  return (
    <article className="narrow">
      <ReadingProgress minutes={answer.readingMinutes} />
      <header className="hero">
        <p className="eyebrow">
          <Link href="/interview">Interview Prep</Link> ·{" "}
          <Link href={`/interview#round-${answer.round}`}>{round.name}</Link> · Question {i + 1} of {inRound.length}
        </p>
        <h1 className="post-title">{answer.title}</h1>
        <p className="tag-row">
          <Link href={`/interview/category/${answer.categorySlug}`} className="badge badge-muted">
            {answer.category}
          </Link>
          <span className={`iq-level-badge iq-level-${answer.round}`}>{round.level}</span>
          <span className="meta">{answer.readingMinutes} min read</span>
        </p>
        {answer.summary && <p className="lead">{answer.summary}</p>}
      </header>
      <TableOfContents toc={answer.toc} />
      {/* Answers are Markdown files committed to this repo by the site owner. */}
      <div className="prose" dangerouslySetInnerHTML={{ __html: answer.html }} />
      <nav className="iq-pager" aria-label={`${round.name} questions`}>
        {prev ? (
          <Link href={`/interview/${prev.slug}`} className="card iq-pager-link">
            <span className="iq-pager-label">← Previous</span>
            <span>{prev.title}</span>
          </Link>
        ) : (
          <span />
        )}
        {next ? (
          <Link href={`/interview/${next.slug}`} className="card iq-pager-link iq-pager-next">
            <span className="iq-pager-label">Next →</span>
            <span>{next.title}</span>
          </Link>
        ) : (
          <span />
        )}
      </nav>
      <RelatedReading
        items={getRelated(`/interview/${answer.slug}`, {
          exclude: [prev, next].flatMap((q) => (q ? [`/interview/${q.slug}`] : [])),
        })}
      />
      <ShareLinks title={answer.title} url={`${SITE_URL}/interview/${answer.slug}`} />
      <Link href="/interview" className="button button-secondary">
        ← All questions
      </Link>
    </article>
  );
}
