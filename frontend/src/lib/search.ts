import "server-only";
import { getArticles } from "./medium";
import { getFullLessons, getFullPosts, getProjectWriteup } from "./posts";
import { projectSlug, projects } from "./projects";
import { getAnswers } from "./interview";
import { isStopWord, stem, stripHtml } from "./text";

/**
 * Site search over the main pages, projects, blog posts, Daily Dose lessons, interview answers and
 * hari's own Medium articles (titles, tags and summaries, from the cached feed). Runs on the server per request, so there is no index to
 * build or ship to the browser. Add a new kind of content by adding its docs to
 * `documents()`.
 */
export type SearchKind = "Project" | "Article" | "Blog" | "Lesson" | "Interview" | "Page";

export type SearchDoc = {
  kind: SearchKind;
  title: string;
  href: string;
  external?: boolean;
  date?: string;
  author?: string;
  summary: string;
  tags: string[];
  body: string;
};

export type SearchHit = SearchDoc & { score: number; snippet: string };

/** Site sections that aren't Markdown content, so "roadmap" or "contact" finds them. */
const PAGES: { title: string; href: string; summary: string; tags: string[] }[] = [
  { title: "About", href: "/about", summary: "Who I am, my skills and where to find me.", tags: ["profile", "contact", "experience", "linkedin"] },
  { title: "Projects", href: "/projects", summary: "Everything I've built, by category.", tags: ["portfolio", "work", "github"] },
  { title: "Roadmap", href: "/roadmap", summary: "What I'm learning and building, quarter by quarter.", tags: ["goals", "learning", "plan"] },
  { title: "AI architect roadmap", href: "/roadmap/ai-architect", summary: "Data engineering, evals, AI security, harness engineering and architecture, each with a project that proves it.", tags: ["career", "learning", "plan"] },
  { title: "Agentic SDLC", href: "/agentic-sdlc", summary: "The Claude Code plugins and skill packs I recommend for each phase of building software with agents.", tags: ["claude code", "plugins", "skills", "tools"] },
  { title: "System Design", href: "/system-design", summary: "Lessons on real architectures and system design interview answers in one place.", tags: ["architecture", "interview"] },
  { title: "Interview Prep", href: "/interview", summary: "AI engineering interview questions with written answers.", tags: ["questions", "practice"] },
  { title: "Daily Dose lessons", href: "/daily/lessons", summary: "Every lesson, by topic, title or author.", tags: ["lessons", "newsletter", "rss", "subscribe"] },
  { title: "Articles", href: "/articles", summary: "Long-form articles I publish on Medium.", tags: ["medium", "writing"] },
];

async function documents(): Promise<SearchDoc[]> {
  const articles = await getArticles();
  return [
    ...PAGES.map((p) => ({ ...p, kind: "Page" as const, body: "" })),
    ...projects.map((p) => ({
      kind: "Project" as const,
      title: p.name,
      href: `/projects/${projectSlug(p)}`,
      summary: p.summary,
      tags: [p.category, ...p.tags],
      body: stripHtml(getProjectWriteup(projectSlug(p))?.html ?? ""),
    })),
    ...articles.map((a) => ({
      kind: "Article" as const,
      title: a.title,
      href: a.url,
      external: true,
      date: a.date,
      summary: a.summary,
      tags: a.tags,
      body: "",
    })),
    ...getFullPosts().map((p) => ({
      kind: "Blog" as const,
      title: p.title,
      href: `/blog/${p.slug}`,
      date: p.date,
      summary: p.summary,
      tags: p.tags,
      body: stripHtml(p.html),
    })),
    ...getFullLessons().map((l) => ({
      kind: "Lesson" as const,
      title: l.title,
      href: `/daily/lessons/${l.slug}`,
      date: l.date,
      author: l.sourceAuthor,
      summary: l.summary,
      tags: l.tags,
      body: stripHtml(l.html),
    })),
    ...getAnswers().map((a) => ({
      kind: "Interview" as const,
      title: a.title,
      href: `/interview/${a.slug}`,
      summary: a.summary,
      tags: [a.category],
      body: stripHtml(a.html),
    })),
  ];
}

const escapeRe = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Matches a term at the start of a word, so "rag" finds "RAG" but not "storage". */
export const termRegex = (terms: string[], flags = "gi") =>
  new RegExp(`(?<![a-z0-9])(${terms.map(escapeRe).join("|")})`, flags);

/** Query words worth matching, cut to a common start ("evaluating" -> "evaluat"). */
export function tokenize(q: string): string[] {
  const all = q
    .toLowerCase()
    .split(/[^a-z0-9+#.]+/i)
    .map((t) => t.replace(/^\.+|\.+$/g, ""))
    .filter((t) => t.length > 1);
  const useful = all.filter((t) => !isStopWord(t));
  return [...new Set((useful.length ? useful : all).map(stem))].slice(0, 8);
}

function snippetFor(doc: SearchDoc, terms: string[]) {
  const text = doc.body || doc.summary;
  const lower = text.toLowerCase();
  const at = lower.search(termRegex(terms, "i"));
  if (!doc.body || at < 0) return doc.summary || text.slice(0, 200);
  const start = Math.max(0, text.lastIndexOf(" ", Math.max(0, at - 80)) + 1);
  const end = Math.min(text.length, start + 220);
  return `${start > 0 ? "…" : ""}${text.slice(start, end).trim()}${end < text.length ? "…" : ""}`;
}

/** Edits (add, drop, change or swap a letter) needed to turn `a` into `b`. */
function editDistance(a: string, b: string): number {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array<number>(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++) {
      const change = a[i - 1] === b[j - 1] ? 0 : 1;
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + change);
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  return d[a.length][b.length];
}

/** The closest word used in titles, tags and summaries, for a query word found nowhere (a typo). */
function correct(term: string, docs: SearchDoc[]): string | undefined {
  const allowed = term.length >= 8 ? 2 : term.length >= 4 ? 1 : 0;
  if (!allowed) return undefined;
  const uses = new Map<string, number>();
  for (const doc of docs)
    for (const w of new Set(`${doc.title} ${doc.tags.join(" ")} ${doc.summary}`.toLowerCase().match(/[a-z][a-z0-9+#]+/g) ?? []))
      if (!isStopWord(w)) uses.set(w, (uses.get(w) ?? 0) + 1);
  let best: { word: string; distance: number; uses: number } | undefined;
  for (const [word, n] of uses) {
    const s = stem(word);
    if (Math.abs(s.length - term.length) > allowed) continue;
    const distance = editDistance(term, s);
    if (distance > allowed) continue;
    if (!best || distance < best.distance || (distance === best.distance && n > best.uses)) best = { word, distance, uses: n };
  }
  return best?.word;
}

export type SearchResult = {
  hits: SearchHit[];
  /** Word starts that were matched, for highlighting. */
  terms: string[];
  /** Typed word start -> word searched instead. */
  corrections: { from: string; to: string }[];
};

/** With fewer full matches than this, pages that match only some of the words are added below them. */
const ENOUGH = 3;

/**
 * Pages with every query word come first; title and tag matches rank above body matches.
 * Words found nowhere are corrected if a close word exists.
 */
export async function search(query: string): Promise<SearchResult> {
  const typed = tokenize(query);
  if (!typed.length) return { hits: [], terms: [], corrections: [] };
  const docs = (await documents()).map((doc) => ({
    doc,
    title: doc.title.toLowerCase(),
    meta: [...doc.tags, doc.author ?? ""].join(" ").toLowerCase(),
    summary: doc.summary.toLowerCase(),
    body: doc.body.toLowerCase(),
  }));

  const corrections: SearchResult["corrections"] = [];
  const terms = typed.map((term) => {
    const re = termRegex([term], "i");
    if (docs.some((d) => re.test(d.title) || re.test(d.meta) || re.test(d.summary) || re.test(d.body))) return term;
    const word = correct(term, docs.map((d) => d.doc));
    if (!word) return term;
    corrections.push({ from: term, to: word });
    return stem(word);
  });

  const phrase = query.trim().toLowerCase();
  const scored = docs.flatMap(({ doc, title, meta, summary, body }) => {
    let score = 0;
    let matched = 0;
    for (const term of terms) {
      const one = termRegex([term], "i");
      const s =
        (one.test(title) ? 10 : 0) +
        (one.test(meta) ? 6 : 0) +
        (one.test(summary) ? 3 : 0) +
        Math.min(body.match(termRegex([term], "g"))?.length ?? 0, 5);
      if (s) matched += 1;
      score += s;
    }
    if (!matched) return [];
    if (title.includes(phrase)) score += 15;
    return [{ matched, hit: { ...doc, score, snippet: snippetFor(doc, terms) } }];
  });

  const full = scored.filter((s) => s.matched === terms.length);
  const partial = full.length < ENOUGH ? scored.filter((s) => s.matched < terms.length && s.matched * 2 >= terms.length) : [];
  const order = (list: typeof scored) =>
    list
      .sort((a, b) => b.matched - a.matched || b.hit.score - a.hit.score || (b.hit.date ?? "").localeCompare(a.hit.date ?? ""))
      .map((s) => s.hit);
  return { hits: [...order(full), ...order(partial)], terms, corrections };
}
