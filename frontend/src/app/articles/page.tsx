import type { Metadata } from "next";
import { canonical } from "@/lib/seo";
import { getArticles, MEDIUM_PROFILE_URL, type Article } from "@/lib/medium";
import { formatDate } from "@/lib/format";
import "./articles.css";

export const metadata: Metadata = {
  title: "Articles",
  description: "Articles I've written on Medium about RAG, agents and AI engineering.",
  alternates: canonical("/articles"),
};

export const revalidate = 3600;

/** "RAG Series — Part 13: Adaptive RAG" → series "RAG Series", part 13, title "Adaptive RAG". */
const SERIES_TITLE = /^\s*(.+?)\s+[—–-]\s+Part\s+(\d+)\s*:\s*(.+)$/i;

type Entry = Article & { part?: number; shortTitle: string };
type Section = { id: string; name: string; series: boolean; entries: Entry[]; newest: string };

function slug(s: string) {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

/**
 * Groups the feed into page sections: one per series (found from "<Series> — Part N: <title>"
 * titles, in reading order) and one for everything that stands alone (newest first).
 * Sections are ordered by their newest article.
 */
function sectionsFor(articles: Article[]): Section[] {
  const series = new Map<string, Section>();
  const single: Entry[] = [];
  for (const a of articles) {
    const m = a.title.match(SERIES_TITLE);
    if (!m) {
      single.push({ ...a, shortTitle: a.title.trim() });
      continue;
    }
    const name = m[1].trim();
    const s = series.get(name) ?? { id: slug(name), name, series: true, entries: [], newest: a.date };
    s.entries.push({ ...a, part: Number(m[2]), shortTitle: m[3].trim() });
    if (a.date > s.newest) s.newest = a.date;
    series.set(name, s);
  }
  const sections = [...series.values()];
  // A "series" of one article reads better with the standalone pieces.
  for (const s of sections.filter((s) => s.entries.length < 2)) single.push(...s.entries.map((e) => ({ ...e, shortTitle: e.title.trim(), part: undefined })));
  const out = sections.filter((s) => s.entries.length >= 2);
  for (const s of out) s.entries.sort((a, b) => (a.part! - b.part!) || a.date.localeCompare(b.date));
  if (single.length) {
    single.sort((a, b) => b.date.localeCompare(a.date));
    out.push({ id: "standalone", name: "Standalone articles", series: false, entries: single, newest: single[0].date });
  }
  return out.sort((a, b) => b.newest.localeCompare(a.newest));
}

function span(s: Section) {
  if (!s.series) return `${s.entries.length} ${s.entries.length === 1 ? "article" : "articles"}`;
  const parts = s.entries.map((e) => e.part!);
  return `Parts ${Math.min(...parts)} to ${Math.max(...parts)}`;
}

function Facts({ a }: { a: Article }) {
  return (
    <p className="ar-facts">
      <time dateTime={a.date}>{formatDate(a.date)}</time>
      <span>{a.readingMinutes} min read</span>
    </p>
  );
}

export default async function ArticlesPage() {
  const articles = await getArticles();
  const sections = sectionsFor(articles);
  const firstSeries = sections.find((s) => s.series);

  return (
    <div className="ar">
      <section className="ar-hero" aria-labelledby="ar-title">
        <div>
          <h1 id="ar-title">Articles</h1>
          <p className="ar-lead">What I write on Medium about RAG, agents and building AI systems.</p>
          <p className="ar-actions">
            {firstSeries && (
              <a className="ar-btn" href={`#${firstSeries.id}`}>
                Read the {firstSeries.name}
              </a>
            )}
            <a className={firstSeries ? "ar-btn-quiet" : "ar-btn"} href={MEDIUM_PROFILE_URL} target="_blank" rel="noopener">
              Follow on Medium
            </a>
          </p>
        </div>

        {sections.length > 0 && (
          <nav className="ar-contents" aria-label="Sections on this page">
            <p className="ar-contents-head">On this page</p>
            <ol>
              {sections.map((s) => (
                <li key={s.id}>
                  <a className="ar-contents-row" href={`#${s.id}`}>
                    <span className="ar-contents-name">{s.name}</span>
                    <span className="ar-contents-span">{span(s)}</span>
                    <span className="ar-contents-count num">{String(s.entries.length).padStart(2, "0")}</span>
                  </a>
                </li>
              ))}
            </ol>
          </nav>
        )}
      </section>

      {sections.length === 0 && (
        <p className="ar-empty">
          Articles couldn&apos;t be loaded right now.{" "}
          <a className="ar-link" href={MEDIUM_PROFILE_URL} target="_blank" rel="noopener">
            Read them on Medium
          </a>
          .
        </p>
      )}

      {sections.map((s) =>
        s.series ? (
          <section key={s.id} id={s.id} className="ar-section" aria-labelledby={`${s.id}-title`}>
            <header className="ar-head">
              <h2 id={`${s.id}-title`}>{s.name}</h2>
              <p className="ar-head-note">
                {span(s)}, in reading order.
                {Math.min(...s.entries.map((e) => e.part!)) > 1 && (
                  <>
                    {" "}
                    <a className="ar-link" href={MEDIUM_PROFILE_URL} target="_blank" rel="noopener">
                      Earlier parts on Medium
                    </a>
                  </>
                )}
              </p>
            </header>
            <ol className="ar-track">
              {s.entries.map((e) => (
                <li key={e.id} className="ar-stop">
                  <span className="ar-stop-part num" aria-hidden="true">
                    {String(e.part).padStart(2, "0")}
                  </span>
                  <div className="ar-stop-main">
                    <h3 className="ar-stop-title">
                      <a href={e.url} target="_blank" rel="noopener">
                        <span className="visually-hidden">Part {e.part}: </span>
                        {e.shortTitle}
                      </a>
                    </h3>
                    {e.summary && <p className="ar-stop-summary">{e.summary}</p>}
                  </div>
                  <Facts a={e} />
                </li>
              ))}
            </ol>
          </section>
        ) : (
          <section key={s.id} id={s.id} className="ar-section" aria-labelledby={`${s.id}-title`}>
            <header className="ar-head">
              <h2 id={`${s.id}-title`}>{s.name}</h2>
              <p className="ar-head-note">Pieces outside a series, newest first.</p>
            </header>
            <ul className="ar-pieces">
              {s.entries.map((e) => (
                <li key={e.id} className="ar-piece">
                  <a className="ar-piece-picture" href={e.url} target="_blank" rel="noopener" tabIndex={-1} aria-hidden="true">
                    {e.image ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={e.image} alt="" loading="lazy" />
                    ) : (
                      <span className="ar-piece-plate">{e.shortTitle}</span>
                    )}
                  </a>
                  <Facts a={e} />
                  <h3 className="ar-piece-title">
                    <a href={e.url} target="_blank" rel="noopener">
                      {e.shortTitle}
                    </a>
                  </h3>
                  {e.summary && <p className="ar-piece-summary">{e.summary}</p>}
                  {e.tags.length > 0 && (
                    <p className="ar-tags">
                      {e.tags.map((t) => (
                        <span key={t}>{t}</span>
                      ))}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          </section>
        ),
      )}

      {articles.length > 0 && (
        <p className="ar-end">
          <span>Medium&apos;s feed shows my newest {articles.length} articles.</span>
          <a className="ar-btn-quiet" href={MEDIUM_PROFILE_URL} target="_blank" rel="noopener">
            All articles on Medium
          </a>
        </p>
      )}
    </div>
  );
}
