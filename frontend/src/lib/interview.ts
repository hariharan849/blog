import "server-only";
import fs from "node:fs";
import path from "node:path";
import matter from "gray-matter";
import { renderMarkdown, type TocEntry } from "./posts";
import { readingMinutes } from "./readingTime";

/**
 * Interview prep questions with written answers, in /content/interview/<slug>.md:
 *
 * ---
 * title: Self-attention and why it scales quadratically
 * round: 1             # a key of `rounds` below
 * order: 1             # position within the round
 * category: Transformer internals
 * summary: One line shown on the index card.
 * ---
 */
export const rounds = {
  1: { name: "Round 1", level: "Medium to hard", topic: "LLM internals and RAG" },
  2: { name: "Round 2", level: "Hard", topic: "AI system design at scale" },
  3: { name: "Round 3", level: "Hardest", topic: "Agents, memory, evals and AI security" },
  4: { name: "System design fundamentals", level: "Core", topic: "Classic system design building blocks, starting with caching" },
  5: { name: "ML and AI system design", level: "Hard", topic: "Recommendation systems and end-to-end AI product design" },
  6: { name: "ML breadth and coding", level: "Medium to hard", topic: "LLM training, generative models, classic ML and ML coding" },
  7: { name: "Data engineering", level: "Medium to hard", topic: "Pipelines, table formats, data quality and data for AI" },
} as const;

export type RoundId = keyof typeof rounds;

export type Question = {
  slug: string;
  title: string;
  round: RoundId;
  order: number;
  category: string;
  categorySlug: string;
  summary: string;
  readingMinutes: number;
};

export type Answer = Question & { html: string; toc: TocEntry[] };

const DIR = path.join(process.cwd(), "content", "interview");
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const categorySlug = (c: string) =>
  c
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

function load(): Answer[] {
  if (!fs.existsSync(DIR)) return [];
  return fs
    .readdirSync(DIR)
    .filter((f) => f.endsWith(".md") && SLUG_RE.test(f.slice(0, -3)))
    .map((f) => {
      const { data, content } = matter(fs.readFileSync(path.join(DIR, f), "utf8"));
      const round = Number(data.round) as RoundId;
      if (!(round in rounds)) throw new Error(`content/interview/${f}: unknown round ${data.round}`);
      const category = String(data.category ?? "General");
      return {
        slug: f.slice(0, -3),
        title: String(data.title ?? f),
        round,
        order: Number(data.order ?? 99),
        category,
        categorySlug: categorySlug(category),
        summary: String(data.summary ?? ""),
        readingMinutes: readingMinutes(content),
        ...renderMarkdown(content),
      };
    })
    .sort((a, b) => a.round - b.round || a.order - b.order);
}

export const getAnswers = load;

export function getQuestions(): Question[] {
  return load().map(({ html: _h, toc: _t, ...q }) => q);
}

export const getAnswer = (slug: string) => (SLUG_RE.test(slug) ? load().find((a) => a.slug === slug) : undefined);

/** Categories in first-appearance order, with counts. */
export function getCategories(): { name: string; slug: string; count: number }[] {
  const map = new Map<string, { name: string; slug: string; count: number }>();
  for (const q of getQuestions()) {
    const c = map.get(q.categorySlug) ?? { name: q.category, slug: q.categorySlug, count: 0 };
    c.count += 1;
    map.set(q.categorySlug, c);
  }
  return [...map.values()];
}
