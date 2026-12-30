import { lessonRunsConfigured, startLessonRun } from "@/lib/lessonRuns";

/**
 * Vercel Cron (see vercel.json): 06:00 IST. Starts the "Daily lesson" GitHub workflow for all
 * sources, because GitHub's own schedule often runs hours late. The workflow keeps that schedule
 * as a backup. Vercel sends "Authorization: Bearer $CRON_SECRET".
 */
export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!lessonRunsConfigured) return Response.json({ error: "LESSONS_GITHUB_TOKEN isn't set." }, { status: 503 });
  try {
    await startLessonRun([]);
    return Response.json({ ok: true });
  } catch (err) {
    console.error(err);
    return Response.json({ error: "Couldn't start the lesson run." }, { status: 502 });
  }
}
