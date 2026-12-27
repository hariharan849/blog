import "server-only";
import { createHash } from "node:crypto";
import { kv, KEY_PREFIX } from "./kv";

/**
 * First-party, cookie-free activity counts kept in Upstash Redis, so the owner
 * can see which pages people read and for how long without a third-party
 * tracker. Nothing that identifies a person is stored: unique visitors are
 * counted with a HyperLogLog of a hash that changes every day.
 *
 * Keys (all under KEY_PREFIX + "stats:", one set per day in IST, kept 400 days):
 *   views:<day>   hash path -> page views
 *   reads:<day>   hash path -> reads finished (scrolled to the end of the article)
 *   secs:<day>    hash path -> seconds spent actively on the page
 *   uv:<day>      HyperLogLog of daily visitor hashes
 *   ref:<day>     hash referring site -> visits
 *   country:<day> hash country code -> visits
 *   device:<day>  hash mobile / tablet / desktop -> visits
 *   total:views   hash path -> all-time page views
 */
const P = `${KEY_PREFIX}stats:`;
const TTL = 60 * 60 * 24 * 400;
/** One "time" beacon can add at most this many seconds, so a tab left open doesn't skew averages. */
const MAX_SECONDS = 30 * 60;

const SECTIONS = "about|agentic-sdlc|articles|blog|daily|interview|projects|roadmap|progress|search|system-design";
const PATH_RE = new RegExp(`^/(?:(?:${SECTIONS})(?:/[a-z0-9-]{1,100}){0,3})?$`);
const BOT_RE =
  /bot|crawl|spider|slurp|headless|lighthouse|pingdom|preview|facebookexternalhit|embedly|curl|wget|python|go-http|java\/|axios|node-fetch/i;

export type ActivityEvent =
  | { t: "view"; p: string; r?: string }
  | { t: "read"; p: string }
  | { t: "time"; p: string; s: number };

/** The site's own pages only; anything else (typos, probes) isn't counted. */
export function cleanPath(raw: unknown): string | null {
  if (typeof raw !== "string" || raw.length > 200) return null;
  const p = raw.toLowerCase().replace(/\/+$/, "") || "/";
  return PATH_RE.test(p) ? p : null;
}

export const isBot = (ua: string) => !ua || BOT_RE.test(ua);

/** Today's date in India time, as YYYY-MM-DD. */
export function dayKey(d = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata" }).format(d);
}

function deviceOf(ua: string): "mobile" | "tablet" | "desktop" {
  if (/ipad|tablet|kindle|silk/i.test(ua) || (/android/i.test(ua) && !/mobile/i.test(ua))) return "tablet";
  if (/mobi|iphone|ipod|android/i.test(ua)) return "mobile";
  return "desktop";
}

/** The referring site's host, or null for direct visits and links within this site. */
function refHost(ref: unknown, ownHost: string): string | null {
  if (typeof ref !== "string" || !ref) return null;
  try {
    const host = new URL(ref).hostname.replace(/^www\./, "").toLowerCase();
    if (!host || host === ownHost.replace(/^www\./, "") || host === "localhost") return null;
    return host.slice(0, 80);
  } catch {
    return null;
  }
}

type Context = { ip: string; ua: string; country?: string; host: string };

export async function recordEvent(ev: ActivityEvent, ctx: Context): Promise<void> {
  const path = cleanPath(ev.p);
  if (!path) return;
  const day = dayKey();
  const k = (name: string) => `${P}${name}:${day}`;
  const tx = kv().pipeline();

  if (ev.t === "view") {
    const salt = `${day}:${process.env.NEXTAUTH_SECRET ?? "activity"}`;
    const visitor = createHash("sha256").update(`${salt}:${ctx.ip}:${ctx.ua}`).digest("hex").slice(0, 16);
    tx.hincrby(k("views"), path, 1);
    tx.hincrby(`${P}total:views`, path, 1);
    tx.pfadd(k("uv"), visitor);
    tx.hincrby(k("device"), deviceOf(ctx.ua), 1);
    if (ctx.country && /^[A-Z]{2}$/.test(ctx.country)) tx.hincrby(k("country"), ctx.country, 1);
    const ref = refHost(ev.r, ctx.host);
    if (ref) tx.hincrby(k("ref"), ref, 1);
    for (const name of ["views", "uv", "device", "country", "ref"]) tx.expire(k(name), TTL);
  } else if (ev.t === "read") {
    tx.hincrby(k("reads"), path, 1);
    tx.expire(k("reads"), TTL);
  } else {
    const s = Math.round(Number(ev.s));
    if (!Number.isFinite(s) || s < 1) return;
    tx.hincrby(k("secs"), path, Math.min(s, MAX_SECONDS));
    tx.expire(k("secs"), TTL);
  }
  await tx.exec();
}

export type PageStats = { path: string; views: number; reads: number; seconds: number; allTime: number };
export type DayStats = { day: string; views: number; visitors: number };
export type ActivityReport = {
  days: DayStats[];
  totals: { views: number; visitors: number; reads: number; seconds: number };
  pages: PageStats[];
  referrers: [string, number][];
  countries: [string, number][];
  devices: [string, number][];
};

type Counts = Record<string, number | string> | null;

function addInto(target: Map<string, number>, counts: Counts) {
  for (const [key, v] of Object.entries(counts ?? {})) target.set(key, (target.get(key) ?? 0) + Number(v));
}
const sorted = (m: Map<string, number>, n = 10): [string, number][] =>
  [...m.entries()].sort((a, b) => b[1] - a[1]).slice(0, n);

/** Activity over the last `range` days (today included), newest day last. */
export async function activityReport(range: number): Promise<ActivityReport> {
  const today = new Date();
  const dayList = Array.from({ length: range }, (_, i) =>
    dayKey(new Date(today.getTime() - (range - 1 - i) * 86_400_000)),
  );
  const names = ["views", "reads", "secs", "ref", "country", "device"] as const;

  const tx = kv().pipeline();
  for (const day of dayList) {
    for (const name of names) tx.hgetall(`${P}${name}:${day}`);
    tx.pfcount(`${P}uv:${day}`);
  }
  const [firstUv, ...restUv] = dayList.map((d) => `${P}uv:${d}`);
  tx.pfcount(firstUv, ...restUv);
  tx.hgetall(`${P}total:views`);
  const out = (await tx.exec()) as unknown[];

  const per = names.length + 1;
  const agg = Object.fromEntries(names.map((n) => [n, new Map<string, number>()])) as Record<
    (typeof names)[number],
    Map<string, number>
  >;
  const days: DayStats[] = dayList.map((day, i) => {
    const row = out.slice(i * per, (i + 1) * per);
    names.forEach((n, j) => addInto(agg[n], row[j] as Counts));
    const views = Object.values((row[0] as Counts) ?? {}).reduce<number>((a, v) => a + Number(v), 0);
    return { day, views, visitors: Number(row[per - 1] ?? 0) };
  });
  const visitors = Number(out[dayList.length * per] ?? 0);
  const allTime = new Map<string, number>();
  addInto(allTime, out[dayList.length * per + 1] as Counts);

  const sum = (m: Map<string, number>) => [...m.values()].reduce((a, b) => a + b, 0);
  const pages = [...agg.views.keys()]
    .map((path) => ({
      path,
      views: agg.views.get(path) ?? 0,
      reads: agg.reads.get(path) ?? 0,
      seconds: agg.secs.get(path) ?? 0,
      allTime: allTime.get(path) ?? 0,
    }))
    .sort((a, b) => b.views - a.views);

  return {
    days,
    totals: { views: sum(agg.views), visitors, reads: sum(agg.reads), seconds: sum(agg.secs) },
    pages,
    referrers: sorted(agg.ref),
    countries: sorted(agg.country),
    devices: sorted(agg.device, 3),
  };
}
