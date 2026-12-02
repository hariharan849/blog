import { timingSafeEqual } from "node:crypto";
import { buildIcs } from "@/lib/calendar";
import { addDays, getDays, todayIst } from "@/lib/dayplan";
import { kvConfigured } from "@/lib/kv";

/**
 * Private calendar feed of the time blocks planned in /admin/today:
 * /api/calendar/<CALENDAR_FEED_TOKEN>.ics, covering the last 7 and the next 14 days.
 * Subscribe to it from Google Calendar ("Other calendars" → "From URL").
 */
export const dynamic = "force-dynamic";

function tokenOk(given: string) {
  const want = process.env.CALENDAR_FEED_TOKEN ?? "";
  const a = Buffer.from(given.replace(/\.ics$/, ""));
  const b = Buffer.from(want);
  return want.length >= 16 && a.length === b.length && timingSafeEqual(a, b);
}

export async function GET(req: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  if (!tokenOk(token)) return new Response("Not found", { status: 404 });
  if (!kvConfigured) return new Response("Storage isn't connected.", { status: 503 });
  const days = await getDays(addDays(todayIst(), -7), 22);
  return new Response(buildIcs(days, new URL(req.url).host), {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'inline; filename="learning-blocks.ics"',
      "Cache-Control": "private, no-store",
    },
  });
}
