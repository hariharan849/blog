import { SITE_URL } from "./format";
import type { Block, DayPlan } from "./dayplan";

/** Calendar helpers shared by the admin page (Google links) and the .ics feed. Times are IST. */

const IST_OFFSET_MIN = 330;

export const absoluteUrl = (url?: string) => (url ? (url.startsWith("/") ? `${SITE_URL}${url}` : url) : undefined);

/** "2026-12-02" + "07:30" → "20261202T073000" (local, no zone). */
const local = (date: string, minutesOfDay: number) => {
  const d = new Date(Date.parse(`${date}T00:00:00Z`) + minutesOfDay * 60_000);
  return d.toISOString().slice(0, 19).replace(/[-:]/g, "");
};
/** Same instant in UTC, for the .ics feed. */
const utc = (date: string, minutesOfDay: number) => `${local(date, minutesOfDay - IST_OFFSET_MIN)}Z`;

const startMin = (b: Block) => Number(b.start.slice(0, 2)) * 60 + Number(b.start.slice(3, 5));

const details = (b: Block) => [b.note, absoluteUrl(b.url)].filter(Boolean).join("\n\n");

/** One-click "Add to Google Calendar" link for a block. */
export function googleCalendarLink(b: Block) {
  const s = startMin(b);
  const q = new URLSearchParams({
    action: "TEMPLATE",
    text: b.title,
    dates: `${local(b.date, s)}/${local(b.date, s + b.minutes)}`,
    ctz: "Asia/Kolkata",
    details: details(b),
  });
  return `https://calendar.google.com/calendar/render?${q}`;
}

const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");

/** Folds a content line to 75 octets as RFC 5545 asks. */
function fold(line: string) {
  const bytes = new TextEncoder().encode(line);
  if (bytes.length <= 75) return line;
  const out: string[] = [];
  let cur = "";
  let len = 0;
  for (const ch of line) {
    const n = new TextEncoder().encode(ch).length;
    if (len + n > (out.length ? 74 : 75)) {
      out.push(cur);
      cur = "";
      len = 0;
    }
    cur += ch;
    len += n;
  }
  out.push(cur);
  return out.join("\r\n ");
}

/** An all-day event, used for roadmap milestone due dates. */
export type AllDayEvent = { id: string; date: string; title: string; description?: string };

/** An iCalendar feed of every block in the given days, plus all-day events. Suggestions show as tentative. */
export function buildIcs(days: DayPlan[], host: string, allDay: AllDayEvent[] = []) {
  const stamp = `${new Date().toISOString().slice(0, 19).replace(/[-:]/g, "")}Z`;
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//blog//time blocks//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "X-WR-CALNAME:Learning blocks",
    "X-WR-TIMEZONE:Asia/Kolkata",
    "REFRESH-INTERVAL;VALUE=DURATION:PT1H",
    "X-PUBLISHED-TTL:PT1H",
  ];
  for (const day of days) {
    for (const b of day.blocks) {
      const s = startMin(b);
      const title = `${b.done ? "✓ " : ""}${b.suggested ? "Suggested: " : ""}${b.title}`;
      lines.push(
        "BEGIN:VEVENT",
        `UID:${b.id}@${host}`,
        `DTSTAMP:${stamp}`,
        `DTSTART:${utc(b.date, s)}`,
        `DTEND:${utc(b.date, s + b.minutes)}`,
        `SUMMARY:${esc(title)}`,
        `STATUS:${b.suggested ? "TENTATIVE" : "CONFIRMED"}`,
        "TRANSP:OPAQUE",
        `CATEGORIES:${b.kind.toUpperCase()}`,
      );
      if (details(b)) lines.push(`DESCRIPTION:${esc(details(b))}`);
      if (absoluteUrl(b.url)) lines.push(`URL:${absoluteUrl(b.url)}`);
      lines.push("END:VEVENT");
    }
  }
  for (const ev of allDay) {
    const start = ev.date.replace(/-/g, "");
    const end = new Date(Date.parse(`${ev.date}T00:00:00Z`) + 86400_000).toISOString().slice(0, 10).replace(/-/g, "");
    lines.push(
      "BEGIN:VEVENT",
      `UID:${ev.id}@${host}`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${start}`,
      `DTEND;VALUE=DATE:${end}`,
      `SUMMARY:${esc(ev.title)}`,
      "TRANSP:TRANSPARENT",
    );
    if (ev.description) lines.push(`DESCRIPTION:${esc(ev.description)}`);
    lines.push("END:VEVENT");
  }
  lines.push("END:VCALENDAR");
  return lines.map(fold).join("\r\n") + "\r\n";
}
