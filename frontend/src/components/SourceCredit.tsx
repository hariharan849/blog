import type { PostMeta } from "@/lib/posts";

type Props = { lesson: PostMeta; placement: "top" | "bottom" };

const KIND = { article: "article", video: "video", repo: "GitHub repository" } as const;

/**
 * Credit for the original work a lesson was written from. The top strip says where the ideas
 * come from before the reader starts; the bottom card thanks the author and links back again.
 */
export default function SourceCredit({ lesson, placement }: Props) {
  const { sourceUrl, sourceTitle, sourceAuthor } = lesson;
  if (!sourceUrl) return null;
  const kind = KIND[lesson.sourceType ?? "article"];
  const title = sourceTitle || sourceUrl;
  const host = new URL(sourceUrl).hostname.replace(/^www\./, "");
  const link = (
    <a href={sourceUrl} target="_blank" rel="noopener">
      {title}
    </a>
  );

  if (placement === "top") {
    return (
      <p className="source-credit source-credit-top">
        <span className="source-credit-label">Original source</span>
        <span>
          {link}
          {sourceAuthor && <> by {sourceAuthor}</>}
        </span>
      </p>
    );
  }

  return (
    <aside className="source-credit source-credit-bottom" aria-labelledby="source-credit-heading">
      <h2 id="source-credit-heading">Credits</h2>
      <p>
        {lesson.sourceType === "repo" ? "These architecture notes were drafted with Claude from the" : "This lesson was drafted with Claude from the"}{" "}
        {kind} {link}
        {sourceAuthor && (
          <>
            {" "}
            by <strong>{sourceAuthor}</strong>
          </>
        )}
        . The ideas, examples and design belong to the original {!sourceAuthor ? "source" : / and |, /.test(sourceAuthor) ? "authors" : "author"}; any mistakes in
        this write-up are mine.
      </p>
      <a href={sourceUrl} target="_blank" rel="noopener" className="button button-secondary">
        Read the original on {host} ↗
      </a>
    </aside>
  );
}
