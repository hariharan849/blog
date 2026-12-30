import { getCompanionSettings, runAlert } from "@/lib/companion";
import { kvConfigured } from "@/lib/kv";

/**
 * Vercel Cron (see vercel.json) for the roadmap companion:
 * - ?kind=daily, 07:30 IST, after the 07:15 day plan: today's focus, overdue
 *   milestones and pace, plus a focus block pencilled into /admin/today.
 * - ?kind=weekly, Sunday 19:30 IST: the week's wins, where each goal stands, next 7 days.
 * Vercel sends "Authorization: Bearer $CRON_SECRET".
 */
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!kvConfigured) return Response.json({ error: "Upstash Redis isn't connected." }, { status: 503 });
  const kind = new URL(req.url).searchParams.get("kind") === "weekly" ? "weekly" : "daily";
  const settings = await getCompanionSettings();
  if (!settings[kind]) return Response.json({ ok: true, skipped: `${kind} alerts are off` });
  const res = await runAlert(kind);
  if ("skipped" in res) return Response.json({ ok: true, skipped: res.skipped });
  // A failed alert must not look like a success in Vercel's cron log.
  return Response.json(
    { ok: !res.record.error, channels: res.record.channels, error: res.record.error },
    { status: res.record.error ? 500 : 200 },
  );
}
