export function formatDate(iso: string, opts: Intl.DateTimeFormatOptions = {}) {
  const date = /^\d{4}-\d{2}-\d{2}$/.test(iso) ? new Date(`${iso}T00:00:00Z`) : new Date(iso);
  return new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    timeZone: "UTC",
    ...opts,
  }).format(date);
}

export function formatDay(day: string) {
  return formatDate(day, { weekday: "long", month: "long" });
}

/** Today's date (YYYY-MM-DD) in India, where lessons are dated. */
export const todayInIndia = () => new Date(Date.now() + 330 * 60_000).toISOString().slice(0, 10);

/** NEXT_PUBLIC_SITE_URL, else the production domain Vercel provides at build time, else local dev. */
export const SITE_URL = (
  process.env.NEXT_PUBLIC_SITE_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000")
).replace(/\/$/, "");
