import { suggestForDay, todayIst } from "@/lib/dayplan";
import { kvConfigured } from "@/lib/kv";

/**
 * Vercel Cron (see vercel.json): 07:15 IST, after the 6 AM Daily Dose run has
 * deployed. Proposes today's reading blocks in /admin/today from the new items,
 * ranked by the roadmap and open todos. Vercel sends "Authorization: Bearer $CRON_SECRET".
 */
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!kvConfigured) return Response.json({ error: "Upstash Redis isn't connected." }, { status: 503 });
  const date = todayIst();
  const { plan, candidates } = await suggestForDay(date);
  return Response.json({
    ok: true,
    date,
    candidates: candidates.length,
    suggested: plan.blocks.filter((b) => b.suggested).length,
  });
}
