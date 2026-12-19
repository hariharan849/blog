import { timingSafeEqual } from "node:crypto";
import { buildIcs, type AllDayEvent } from "@/lib/calendar";
import { COMPANION_URL, getPlan } from "@/lib/companion";
import { addDays, getDays, todayIst } from "@/lib/dayplan";
import { kvConfigured } from "@/lib/kv";
import { getRoadmap } from "@/lib/roadmap";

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
  // Open roadmap milestones with a due date, as all-day "due" events.
  const plan = await getPlan().catch(() => ({ goals: {} }) as Awaited<ReturnType<typeof getPlan>>);
  const milestones: AllDayEvent[] = getRoadmap().goals.flatMap((g) =>
    (plan.goals[g.id]?.milestones ?? [])
      .filter((m) => !m.done && m.due)
      .map((m) => ({
        id: `ms-${m.id}`,
        date: m.due!,
        title: `Due: ${m.title}`,
        description: `Roadmap goal: ${g.title}\n\n${COMPANION_URL}`,
      })),
  );
  return new Response(buildIcs(days, new URL(req.url).host, milestones), {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'inline; filename="learning-blocks.ics"',
      "Cache-Control": "private, no-store",
    },
  });
}
