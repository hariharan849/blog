import "server-only";
import { getAnswers } from "./interview";
import { getFullLessons, getFullPosts, getProjectWriteup } from "./posts";
import { projectSlug, projects } from "./projects";
import { isStopWord, stem, stripHtml } from "./text";

/**
 * "Keep reading" across lessons, posts, interview answers and projects. Pages are compared by
 * the words they share (TF-IDF with cosine similarity), so new content is linked without tagging.
 */
export type RelatedKind = "post" | "lesson" | "answer" | "project";

export type RelatedItem = { kind: RelatedKind; href: string; title: string; date?: string; readingMinutes?: number };

type Doc = { item: RelatedItem; vector: Map<string, number> };

/** A title or tag word says more about the topic than a word somewhere in the text. */
const HEAD_WEIGHT = 8;
/** At most this many of one kind, so an answer also points to a lesson or a project. */
const MAX_PER_KIND = 2;
/** ...but only if it is at least this close, compared with the best match. */
const MIN_SHARE = 0.55;

const words = (text: string) =>
  (text.toLowerCase().match(/[a-z][a-z0-9+#]+/g) ?? []).filter((w) => !isStopWord(w)).map(stem);

function build(): Doc[] {
  const sources: { item: RelatedItem; head: string; body: string }[] = [
    ...getFullPosts().map((p) => ({
      item: { kind: "post" as const, href: `/blog/${p.slug}`, title: p.title, date: p.date, readingMinutes: p.readingMinutes },
      head: `${p.title} ${p.tags.join(" ")} ${p.summary}`,
      body: p.html,
    })),
    ...getFullLessons().map((l) => ({
      item: { kind: "lesson" as const, href: `/daily/lessons/${l.slug}`, title: l.title, date: l.date, readingMinutes: l.readingMinutes },
      head: `${l.title} ${l.tags.join(" ")} ${l.summary}`,
      body: l.html,
    })),
    ...getAnswers().map((a) => ({
      item: { kind: "answer" as const, href: `/interview/${a.slug}`, title: a.title, readingMinutes: a.readingMinutes },
      head: `${a.title} ${a.category} ${a.summary}`,
      body: a.html,
    })),
    ...projects.map((p) => {
      const writeup = getProjectWriteup(projectSlug(p));
      return {
        item: { kind: "project" as const, href: `/projects/${projectSlug(p)}`, title: p.name, readingMinutes: writeup?.readingMinutes },
        head: `${p.name} ${p.tags.join(" ")} ${p.summary}`,
        body: writeup?.html ?? "",
      };
    }),
  ];

  const counts = sources.map(({ head, body }) => {
    const tf = new Map<string, number>();
    for (const w of words(stripHtml(body))) tf.set(w, (tf.get(w) ?? 0) + 1);
    for (const w of words(head)) tf.set(w, (tf.get(w) ?? 0) + HEAD_WEIGHT);
    return tf;
  });
  const pagesWith = new Map<string, number>();
  for (const tf of counts) for (const w of tf.keys()) pagesWith.set(w, (pagesWith.get(w) ?? 0) + 1);

  return sources.map(({ item }, i) => {
    const vector = new Map<string, number>();
    let sum = 0;
    for (const [w, n] of counts[i]) {
      const weight = (1 + Math.log(n)) * Math.log(sources.length / pagesWith.get(w)!);
      vector.set(w, weight);
      sum += weight * weight;
    }
    const length = Math.sqrt(sum) || 1;
    for (const [w, weight] of vector) vector.set(w, weight / length);
    return { item, vector };
  });
}

let cache: Doc[] | undefined;
/** Content only changes with a deploy, so the index is built once per process outside `next dev`. */
const index = () => (process.env.NODE_ENV === "production" ? (cache ??= build()) : build());

function similarity(a: Doc, b: Doc) {
  let dot = 0;
  for (const [w, weight] of a.vector) dot += weight * (b.vector.get(w) ?? 0);
  return dot;
}

/** The `limit` closest pages to the one at `href`, leaving out `exclude` (pages it already links next to). */
export function getRelated(href: string, { limit = 3, exclude = [] as string[] } = {}): RelatedItem[] {
  const docs = index();
  const self = docs.find((d) => d.item.href === href);
  if (!self) return [];
  const ranked = docs
    .filter((d) => d !== self && !exclude.includes(d.item.href))
    .map((d) => ({ item: d.item, score: similarity(self, d) }))
    .sort((a, b) => b.score - a.score);
  const closeEnough = (ranked[0]?.score ?? 0) * MIN_SHARE;
  const picked: typeof ranked = [];
  for (const r of ranked) {
    if (picked.length === limit || r.score < closeEnough) break;
    if (picked.filter((p) => p.item.kind === r.item.kind).length < MAX_PER_KIND) picked.push(r);
  }
  // No good match of another kind: use the next closest of the same kind.
  for (const r of ranked) {
    if (picked.length === limit) break;
    if (!picked.includes(r)) picked.push(r);
  }
  return picked.map((r) => r.item);
}
