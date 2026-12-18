import "server-only";
import { kv, kvConfigured, KEY_PREFIX } from "./kv";
import { getLessons } from "./posts";

/**
 * Links sent to the site to become Daily Dose lessons (from the Discord /add
 * command or /admin), kept in Upstash Redis so /admin can show what happened
 * to each one. Newest first, capped at MAX_ENTRIES.
 */
export type InboxStatus = "started" | "needs_text" | "published" | "failed";

export type InboxEntry = {
  id: string;
  url: string;
  /** Text pasted by hand for a page the lessons job can't fetch (LinkedIn). */
  text?: string;
  status: InboxStatus;
  /** Why it failed, or the lesson's slug when it already exists. */
  note?: string;
  via: "discord" | "admin";
  addedAt: string;
  updatedAt: string;
};

const KEY = `${KEY_PREFIX}inbox`;
const MAX_ENTRIES = 100;
export const MAX_TEXT = 6000; // Discord's limit for a text option

export async function getInbox(): Promise<InboxEntry[]> {
  if (!kvConfigured) return [];
  const value = await kv().get<InboxEntry[]>(KEY);
  return Array.isArray(value) ? value : [];
}

async function updateInbox(change: (entries: InboxEntry[]) => InboxEntry[]): Promise<InboxEntry[]> {
  const next = change(await getInbox()).slice(0, MAX_ENTRIES);
  await kv().set(KEY, next);
  return next;
}

/** Adds the link, or refreshes the entry already there for it (a retry, or text pasted later). */
export async function saveInboxEntry(
  entry: Pick<InboxEntry, "url" | "text" | "status" | "note" | "via">,
): Promise<InboxEntry> {
  const now = new Date().toISOString();
  let saved!: InboxEntry;
  await updateInbox((entries) => {
    const old = entries.find((e) => sameLink(e.url, entry.url));
    saved = {
      id: old?.id ?? crypto.randomUUID(),
      addedAt: old?.addedAt ?? now,
      ...entry,
      ...(entry.text ? {} : old?.text ? { text: old.text } : {}),
      updatedAt: now,
    };
    if (!saved.note) delete saved.note;
    if (!saved.text) delete saved.text;
    return [saved, ...entries.filter((e) => e !== old)];
  });
  return saved;
}

export async function setInboxStatus(id: string, status: InboxStatus, note?: string) {
  await updateInbox((entries) =>
    entries.map((e) => {
      if (e.id !== id) return e;
      const next: InboxEntry = { ...e, status, updatedAt: new Date().toISOString() };
      if (note) next.note = note;
      else delete next.note;
      return next;
    }),
  );
}

export async function removeInboxEntry(id: string) {
  await updateInbox((entries) => entries.filter((e) => e.id !== id));
}

export async function getInboxEntry(id: string): Promise<InboxEntry | undefined> {
  return (await getInbox()).find((e) => e.id === id);
}

/** Same rule as the lessons job (connectors.canonical_url): no query, fragment or trailing slash. */
export function canonicalLink(url: string): string {
  try {
    const u = new URL(url);
    return `${u.protocol}//${u.host.toLowerCase()}${u.pathname.replace(/\/+$/, "") || "/"}`;
  } catch {
    return url;
  }
}

const sameLink = (a: string, b: string) => canonicalLink(a) === canonicalLink(b);

/** Sites the lessons job can't read from GitHub's servers, so the text has to be pasted. */
export function needsPastedText(url: string): boolean {
  try {
    const host = new URL(url).hostname.toLowerCase().replace(/^www\./, "");
    return host === "lnkd.in" || host === "linkedin.com" || host.endsWith(".linkedin.com");
  } catch {
    return false;
  }
}

/** The published lesson written from this link, if there is one. */
export function lessonFor(url: string): { slug: string; title: string } | undefined {
  const lesson = getLessons().find((l) => l.sourceUrl && sameLink(l.sourceUrl, url));
  return lesson && { slug: lesson.slug, title: lesson.title };
}
