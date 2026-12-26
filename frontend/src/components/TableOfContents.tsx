import type { TocEntry } from "@/lib/posts";
import TocSpy from "./TocSpy";

function Entries({ toc }: { toc: TocEntry[] }) {
  return (
    <ol>
      {toc.map((t) => (
        <li key={t.id} className={t.depth === 3 ? "toc-sub" : undefined}>
          <a href={`#${t.id}`}>{t.text}</a>
        </li>
      ))}
    </ol>
  );
}

/**
 * "On this page" list for long posts and lessons. Hidden when there are fewer than three sections.
 * CSS shows one of the two: a closed disclosure on narrow screens, a sticky list beside the text on wide ones.
 */
export default function TableOfContents({ toc }: { toc: TocEntry[] }) {
  if (toc.length < 3) return null;
  return (
    <>
      <details className="toc">
        <summary>
          On this page <span className="toc-count">({toc.length} sections)</span>
        </summary>
        <Entries toc={toc} />
      </details>
      <nav className="toc-side" aria-labelledby="toc-side-title">
        <p id="toc-side-title" className="toc-side-title">
          On this page
        </p>
        <Entries toc={toc} />
        <TocSpy ids={toc.map((t) => t.id)} />
      </nav>
    </>
  );
}
