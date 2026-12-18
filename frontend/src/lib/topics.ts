/**
 * Daily Dose topic tabs. Each lesson's front matter has `topic: ai | ml | system-design`
 * (lessons/make_lesson.py asks the model for it). Lessons without one are guessed from tags.
 */
export const TOPICS = [
  { id: "ai", label: "AI", blurb: "LLMs, agents, RAG and AI tooling." },
  { id: "ml", label: "ML, DL & Data Science", blurb: "Machine learning, deep learning and data science." },
  { id: "system-design", label: "System Design", blurb: "Distributed systems, scaling and architecture." },
] as const;

export type TopicId = (typeof TOPICS)[number]["id"];

const isTopic = (v: string): v is TopicId => TOPICS.some((t) => t.id === v);

const ML_TAGS = /^(ml|machine-learning|deep-learning|dl|data-science|tabular-ml|pytorch|statistics|computer-vision)$/;
const SD_TAGS = /^(system-design|distributed-systems|architecture|kafka|databases|caching|scalability|event-driven)$/;

export function topicOf(raw: unknown, tags: string[]): TopicId {
  const v = String(raw ?? "").trim().toLowerCase();
  if (isTopic(v)) return v;
  if (tags.some((t) => ML_TAGS.test(t))) return "ml";
  if (tags.some((t) => SD_TAGS.test(t))) return "system-design";
  return "ai";
}

export const topicLabel = (id: TopicId) => TOPICS.find((t) => t.id === id)?.label ?? id;

export const parseTopic = (v: string | undefined): TopicId | undefined => (v && isTopic(v) ? v : undefined);
