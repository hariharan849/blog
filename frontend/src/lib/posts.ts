import "server-only";
import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";
import { Marked } from "marked";
import { markedHighlight } from "marked-highlight";
import hljs from "highlight.js/lib/common";
import { topicOf, type TopicId } from "./topics";
import { readingMinutes } from "./readingTime";

const escapeHtml = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const SAFE_HREF = /^(?:https?:\/\/|mailto:|\/(?!\/)|#|[\w.-]+(?:[/?#]|$))/i;

/** Markdown renderer with syntax highlighting for fenced code blocks (done at build time, no client JS). */
const marked = new Marked(
  markedHighlight({
    emptyLangClass: "hljs",
    langPrefix: "hljs language-",
    highlight(code, lang) {
      const language = hljs.getLanguage(lang) ? lang : "plaintext";
      return hljs.highlight(code, { language }).value;
    },
  }),
  {
    // Lessons are drafted from third-party pages, so raw HTML is shown as text and never run,
    // and links and images may only use safe addresses.
    renderer: { html: ({ text }) => escapeHtml(text) },
    walkTokens(token) {
      if ((token.type === "link" || token.type === "image") && !SAFE_HREF.test(token.href)) token.href = "#";
    },
  },
);

/**
 * Blog posts are Markdown files in /content/posts with front matter:
 *
 * ---
 * title: My post
 * date: 2026-11-11
 * summary: One-line description used in cards and metadata.
 * tags: [genai, agents]
 * draft: false        # optional; drafts are hidden in production
 * ---
 */
export type PostMeta = {
  slug: string;
  /** Lessons only: the YouTube video the lesson was written from. */
  youtubeId?: string;
  /** Lessons only: who wrote or presented the source (article, video or repo). */
  sourceAuthor?: string;
  /** Lessons only: the title of the source the lesson was written from. */
  sourceTitle?: string;
  /** Lessons only: link to the original article, video or repository. */
  sourceUrl?: string;
  /** Lessons only: what the original is (article, video or repo). */
  sourceType?: "article" | "video" | "repo";
  /** Lessons only: the Daily Dose topic tab (see lib/topics.ts). */
  topic?: TopicId;
  title: string;
  date: string;
  summary: string;
  tags: string[];
  draft: boolean;
  readingMinutes: number;
};

export type TocEntry = { id: string; text: string; depth: 2 | 3 };

export type Post = PostMeta & { html: string; toc: TocEntry[] };

const decode = (s: string) =>
  s.replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&#39;/g, "'");

/** Give h2/h3 headings stable ids (for links and the table of contents) and list them. */
function withHeadingIds(html: string): { html: string; toc: TocEntry[] } {
  const toc: TocEntry[] = [];
  const used = new Map<string, number>();
  const out = html.replace(/<h([23])>([\s\S]*?)<\/h\1>/g, (_m, level: string, inner: string) => {
    const text = decode(inner.replace(/<[^>]+>/g, "")).trim();
    const base =
      text
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "") || "section";
    const n = used.get(base) ?? 0;
    used.set(base, n + 1);
    const id = n ? `${base}-${n}` : base;
    toc.push({ id, text, depth: Number(level) as 2 | 3 });
    return `<h${level} id="${id}">${inner}</h${level}>`;
  });
  return { html: withScrollers(out), toc };
}

/** Wide code blocks and tables scroll inside their own box; make that box reachable by keyboard. */
const withScrollers = (html: string) =>
  html
    .replace(/<pre>/g, '<pre tabindex="0" role="group" aria-label="Code">')
    .replace(/<table>[\s\S]*?<\/table>/g, '<div class="table-scroll" tabindex="0" role="group" aria-label="Table">$&</div>');

/** Markdown to HTML with highlighted code and heading ids, for collections with their own front matter. */
export const renderMarkdown = (content: string) => withHeadingIds(marked.parse(content, { async: false }) as string);

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

function toDate(value: unknown): string {
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return String(value ?? "").slice(0, 10);
}

/** Older lessons have no source_author/source_title; fall back to their credit line. */
const CREDIT_RE = /^\*Lesson from the (?:video|article) \[([^\]]+)\]\([^)]*\)(?: by (.+?))?\.\*\s*$/m;

function sourceInfo(
  data: Record<string, unknown>,
  content: string,
): Pick<PostMeta, "sourceAuthor" | "sourceTitle" | "sourceUrl" | "sourceType"> {
  const credit = content.match(CREDIT_RE);
  const author = String(data.source_author ?? credit?.[2] ?? "").trim();
  const title = String(data.source_title ?? credit?.[1] ?? "").trim();
  const url = String(data.source_url ?? "").trim();
  const type = String(data.source_type ?? "").trim();
  return {
    ...(author ? { sourceAuthor: author } : {}),
    ...(title ? { sourceTitle: title } : {}),
    ...(/^https?:\/\//.test(url) ? { sourceUrl: url } : {}),
    ...(type === "article" || type === "video" || type === "repo" ? { sourceType: type } : {}),
  };
}

/** The one-line italic credit that make_lesson.py puts above every lesson body. */
const CREDIT_LINE_RE = /^\s*\*(?:Lesson from the (?:video|article)|Architecture notes on the GitHub repository) \[.*\.\*[ \t]*\n/;

function read(dir: string, file: string, lesson = false): Post {
  const slug = file.replace(/\.mdx?$/, "");
  const raw = fs.readFileSync(path.join(dir, file), "utf8");
  const { data, content } = matter(raw);
  const tags = Array.isArray(data.tags) ? data.tags.map((t: unknown) => String(t).toLowerCase()) : [];
  return {
    slug,
    title: String(data.title ?? slug),
    date: toDate(data.date),
    summary: String(data.summary ?? ""),
    tags,
    draft: Boolean(data.draft),
    readingMinutes: readingMinutes(content),
    ...(data.youtube_id ? { youtubeId: String(data.youtube_id) } : {}),
    ...sourceInfo(data, content),
    ...(lesson ? { topic: topicOf(data.topic, tags) } : {}),
    // Lessons with a source link get a full credit card on the page, so drop the duplicate italic line.
    ...withHeadingIds(
      marked.parse(lesson && data.source_url ? content.replace(CREDIT_LINE_RE, "") : content, {
        async: false,
      }) as string,
    ),
  };
}

/** A folder of Markdown files under /content, newest first. */
function collection(name: string) {
  const dir = path.join(process.cwd(), "content", name);
  const all = (): Post[] => {
    if (!fs.existsSync(dir)) return [];
    const showDrafts = process.env.NODE_ENV !== "production";
    return fs
      .readdirSync(dir)
      .filter((f) => /\.mdx?$/.test(f) && SLUG_RE.test(f.replace(/\.mdx?$/, "")))
      .map((f) => read(dir, f, name === "lessons"))
      .filter((p) => showDrafts || !p.draft)
      .sort((a, b) => b.date.localeCompare(a.date) || b.slug.localeCompare(a.slug));
  };
  return {
    list: (): PostMeta[] => all().map(({ html: _html, toc: _toc, ...meta }) => meta),
    /** Every entry with its rendered HTML, for site search. */
    full: (): Post[] => all(),
    get: (slug: string): Post | undefined => (SLUG_RE.test(slug) ? all().find((p) => p.slug === slug) : undefined),
  };
}

/** The owner's own writing, shown under /blog. */
const posts = collection("posts");

/**
 * Daily lessons written from videos by lessons/make_lesson.py, shown in the
 * Daily Dose tab (/daily/lessons). Same front matter as posts, plus youtube_id.
 */
const lessons = collection("lessons");

/**
 * Optional project write-ups in /content/projects/<project-slug>.md, shown on
 * /projects/<slug> under the project summary. Same front matter as posts.
 */
const projectWriteups = collection("projects");
export const getProjectWriteup = projectWriteups.get;

/** Weekly progress updates (/progress), published from /admin/progress into /content/progress. */
const progress = collection("progress");
export const getProgressUpdates = progress.full;

export const getLessons = lessons.list;
export const getFullLessons = lessons.full;
export const getFullPosts = posts.full;
export const getLesson = lessons.get;

export const authorSlug = (name: string) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

/** Lesson counts per topic tab, in TOPICS order. */
export function getLessonTopicCounts(): Record<TopicId, number> {
  const counts = { ai: 0, ml: 0, "system-design": 0 } as Record<TopicId, number>;
  for (const l of getLessons()) if (l.topic) counts[l.topic] += 1;
  return counts;
}

/** Lesson counts per source author, most lessons first (optionally within one list of lessons). */
export function getLessonAuthors(list: PostMeta[] = getLessons()): { author: string; slug: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const l of list) {
    const a = l.sourceAuthor ?? "Other sources";
    counts.set(a, (counts.get(a) ?? 0) + 1);
  }
  return [...counts]
    .map(([author, count]) => ({ author, slug: authorSlug(author), count }))
    .sort((a, b) => b.count - a.count || a.author.localeCompare(b.author));
}

export function getPosts(): PostMeta[] {
  return posts.list();
}

export function getPost(slug: string): Post | undefined {
  return posts.get(slug);
}

export function getTags(): { tag: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const p of getPosts()) for (const t of p.tags) counts.set(t, (counts.get(t) ?? 0) + 1);
  return [...counts].map(([tag, count]) => ({ tag, count })).sort((a, b) => a.tag.localeCompare(b.tag));
}

export type RelatedItem = PostMeta & { kind: "post" | "lesson"; href: string };

/**
 * Up to `limit` posts and lessons to read next: most shared tags first, then
 * the same source author, then newest. Falls back to the latest entries when
 * nothing overlaps, so the section is never empty once there is other content.
 */
export function getRelated(kind: "post" | "lesson", slug: string, limit = 3): RelatedItem[] {
  const all: RelatedItem[] = [
    ...getPosts().map((p) => ({ ...p, kind: "post" as const, href: `/blog/${p.slug}` })),
    ...getLessons().map((l) => ({ ...l, kind: "lesson" as const, href: `/daily/lessons/${l.slug}` })),
  ];
  const self = all.find((i) => i.kind === kind && i.slug === slug);
  if (!self) return [];
  const tags = new Set(self.tags);
  const score = (i: RelatedItem) =>
    i.tags.filter((t) => tags.has(t)).length * 2 +
    (self.sourceAuthor && i.sourceAuthor === self.sourceAuthor ? 1 : 0) +
    (i.kind === kind ? 0.5 : 0);
  return all
    .filter((i) => i !== self)
    .map((i) => ({ i, s: score(i) }))
    .sort((a, b) => b.s - a.s || b.i.date.localeCompare(a.i.date))
    .slice(0, limit)
    .map(({ i }) => i);
}
