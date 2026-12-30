import type { Metadata } from "next";
import Link from "next/link";
import { authorSlug, getLessonAuthors, getLessonTopicCounts, getLessons, type PostMeta } from "@/lib/posts";
import { TOPICS, parseTopic, topicLabel, type TopicId } from "@/lib/topics";
import { formatDate } from "@/lib/format";
import LessonCard from "@/components/LessonCard";
import SubscribeForm from "@/components/SubscribeForm";
import Pagination from "@/components/Pagination";
import { paginate, withPage } from "@/lib/paginate";
import { canonical } from "@/lib/seo";

/** Cards on the Latest view; the compact A–Z and by-author indexes fit more per page. */
const PER_PAGE = { latest: 10, title: 30, author: 30 } as const;

type View = "latest" | "title" | "author";
type Props = { searchParams: Promise<{ view?: string; author?: string; topic?: string; page?: string }> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const params = await searchParams;
  const topic = parseTopic(params.topic);
  const page = Number(params.page) || 1;
  return {
    title: `${topic ? `${topicLabel(topic)} lessons` : "Daily lessons"}${page > 1 ? ` · Page ${page}` : ""}`,
    description:
      "Short engineering lessons, each written from a talk, article or repository worth knowing. Browse by topic (AI, ML and data science, system design), title or author.",
    alternates: canonical(withPage(`/daily/lessons${topic ? `?topic=${topic}` : ""}`, page)),
    // Sorted and per-author views repeat the same lessons, so keep them out of search results.
    ...(params.view || params.author ? { robots: { index: false, follow: true } } : {}),
  };
}

const VIEWS: { id: View; label: string }[] = [
  { id: "latest", label: "Latest" },
  { id: "title", label: "By title (A–Z)" },
  { id: "author", label: "By author" },
];

const authorOf = (l: PostMeta) => l.sourceAuthor ?? "Other sources";

function firstLetter(title: string) {
  const c = title.trim().charAt(0).toUpperCase();
  return /[A-Z]/.test(c) ? c : "#";
}

function group<T>(items: T[], key: (t: T) => string) {
  const map = new Map<string, T[]>();
  for (const it of items) {
    const k = key(it);
    map.set(k, [...(map.get(k) ?? []), it]);
  }
  return [...map];
}

function TitleRow({ lesson }: { lesson: PostMeta }) {
  return (
    <li>
      <Link href={`/daily/lessons/${lesson.slug}`} className="entry-title">
        {lesson.title}
      </Link>
      <p className="entry-meta">
        {lesson.sourceAuthor && <>{lesson.sourceAuthor} · </>}
        <time dateTime={lesson.date}>{formatDate(lesson.date)}</time> · {lesson.readingMinutes} min read
      </p>
      {lesson.summary && <p className="entry-excerpt">{lesson.summary}</p>}
    </li>
  );
}

export default async function LessonsPage({ searchParams }: Props) {
  const params = await searchParams;
  const everything = getLessons();
  const topicCounts = getLessonTopicCounts();
  const topic = parseTopic(params.topic);
  const all = topic ? everything.filter((l) => l.topic === topic) : everything;
  const authors = getLessonAuthors(all);
  const author = authors.find((a) => a.slug === params.author);
  const filtered = author ? all.filter((l) => authorSlug(authorOf(l)) === author.slug) : all;
  const view: View = VIEWS.some((v) => v.id === params.view) ? (params.view as View) : "latest";
  const ordered =
    view === "title"
      ? filtered.toSorted((a, b) => a.title.localeCompare(b.title))
      : view === "author"
        ? filtered.toSorted((a, b) => authorOf(a).localeCompare(authorOf(b)) || b.date.localeCompare(a.date))
        : filtered;
  const { items: lessons, pager } = paginate(ordered, params.page, PER_PAGE[view]);
  /** Total lessons by an author, not just the ones on this page. */
  const lessonCount = (name: string, onPage: number) => {
    const n = authors.find((a) => a.author === name)?.count ?? onPage;
    return `${n} lesson${n === 1 ? "" : "s"}`;
  };
  const href = (v: View, a = author?.slug, t: TopicId | "" | undefined = topic) => {
    const q = new URLSearchParams();
    if (t) q.set("topic", t);
    if (v !== "latest") q.set("view", v);
    if (a) q.set("author", a);
    const s = q.toString();
    return `/daily/lessons${s ? `?${s}` : ""}`;
  };

  return (
    <>
      <section className="hero">
        <p className="eyebrow">
          <Link href="/daily">Daily Dose</Link>
        </p>
        <h1>
          {author ? `Lessons from ${author.author}` : topic ? `${topicLabel(topic)} lessons` : "Daily lessons"}
        </h1>
        <p className="lead">
          Short engineering lessons, each written from a talk, article or repository on my reading list, so it takes a few
          minutes to read instead of an hour to watch.
        </p>
      </section>

      <div className="layout">
        <div>
          <nav className="view-tabs" aria-label="Lesson topics">
            <Link
              href={href(view, "", "")}
              className={topic ? undefined : "active"}
              aria-current={topic ? undefined : "page"}
            >
              All <span className="chip-count">{everything.length}</span>
            </Link>
            {TOPICS.map((t) => (
              <Link
                key={t.id}
                href={href(view, "", t.id)}
                className={t.id === topic ? "active" : undefined}
                aria-current={t.id === topic ? "page" : undefined}
              >
                {t.label} <span className="chip-count">{topicCounts[t.id]}</span>
              </Link>
            ))}
          </nav>

          <div className="filter-row" aria-label="Sort lessons">
            <span className="filter-label">Sort</span>
            {VIEWS.map((v) => (
              <Link
                key={v.id}
                href={href(v.id)}
                className={`chip${v.id === view ? " chip-active" : ""}`}
                aria-current={v.id === view ? "page" : undefined}
              >
                {v.label}
              </Link>
            ))}
          </div>

          {authors.length > 1 && (
            <div className="filter-row" aria-label="Filter by author">
              <span className="filter-label">Author</span>
              <Link href={href(view, "")} className={`chip${author ? "" : " chip-active"}`}>
                All <span className="chip-count">{all.length}</span>
              </Link>
              {authors.map((a) => (
                <Link
                  key={a.slug}
                  href={href(view, a.slug)}
                  className={`chip${author?.slug === a.slug ? " chip-active" : ""}`}
                >
                  {a.author} <span className="chip-count">{a.count}</span>
                </Link>
              ))}
            </div>
          )}

          {!lessons.length ? (
            <p className="muted empty">
              {topic
                ? `No ${topicLabel(topic)} lessons yet. New ones land here as the daily run writes them.`
                : "No lessons yet. The first one arrives with the next daily run."}
            </p>
          ) : view === "title" ? (
            group(lessons, (l) => firstLetter(l.title)).map(([letter, list]) => (
              <section key={letter} className="index-group">
                <h2 className="index-letter">{letter}</h2>
                <ul className="entry-list card index-card">
                  {list.map((l) => (
                    <TitleRow key={l.slug} lesson={l} />
                  ))}
                </ul>
              </section>
            ))
          ) : view === "author" ? (
            group(lessons, authorOf).map(([name, list]) => (
              <section key={name} className="index-group">
                <div className="section-head">
                  <h2 className="section-title">{name}</h2>
                  <span className="muted small">{lessonCount(name, list.length)}</span>
                </div>
                <ul className="entry-list card index-card">
                  {list.map((l) => (
                    <TitleRow key={l.slug} lesson={l} />
                  ))}
                </ul>
              </section>
            ))
          ) : (
            <div className="stack">
              <h2 className="visually-hidden">Latest lessons</h2>
              {lessons.map((l) => (
                <LessonCard key={l.slug} lesson={l} />
              ))}
            </div>
          )}
          <Pagination base={href(view)} noun="lessons" {...pager} />
        </div>

        <aside className="sidebar">
          <SubscribeForm />
        </aside>
      </div>
    </>
  );
}
