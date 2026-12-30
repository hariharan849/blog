import { getLessons, getPosts } from "@/lib/posts";
import { profile } from "@/lib/profile";
import { SITE_URL } from "@/lib/format";

export const dynamic = "force-static";

/** Newest posts and Daily Dose lessons. */
const MAX_ITEMS = 50;

const esc = (s: string) => s.replace(/[<>&'"]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", "'": "&apos;", '"': "&quot;" })[c]!);

export function GET() {
  const items = [
    ...getPosts().map((p) => ({ ...p, path: `/blog/${p.slug}` })),
    ...getLessons().map((l) => ({ ...l, path: `/daily/lessons/${l.slug}` })),
  ]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, MAX_ITEMS)
    .map(
      (p) => `<item><title>${esc(p.title)}</title><link>${SITE_URL}${p.path}</link><guid>${SITE_URL}${p.path}</guid><pubDate>${new Date(`${p.date}T00:00:00Z`).toUTCString()}</pubDate><description>${esc(p.summary)}</description></item>`,
    )
    .join("");
  const xml = `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>${esc(profile.name)}</title><link>${SITE_URL}</link><description>${esc(profile.headline)}</description>${items}</channel></rss>`;
  return new Response(xml, { headers: { "Content-Type": "application/rss+xml; charset=utf-8" } });
}
