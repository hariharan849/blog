import { NextResponse, type NextRequest } from "next/server";
import { getAdmin } from "@/lib/auth";
import { kvConfigured } from "@/lib/kv";
import { isBot, recordEvent, type ActivityEvent } from "@/lib/activity";

/**
 * Receives the beacons sent by components/ActivityTracker.tsx. Always answers
 * 204 so a failure here never shows up for readers; bots, the signed-in owner
 * and unknown paths are silently not counted.
 */
export async function POST(req: NextRequest) {
  const done = new NextResponse(null, { status: 204 });
  if (!kvConfigured) return done;
  const ua = req.headers.get("user-agent") ?? "";
  if (isBot(ua) || req.headers.get("sec-gpc") === "1" || req.headers.get("dnt") === "1") return done;

  let ev: ActivityEvent;
  try {
    const body = await req.text();
    if (body.length > 1000) return done;
    ev = JSON.parse(body);
  } catch {
    return done;
  }
  if (!ev || !["view", "read", "time"].includes(ev.t)) return done;

  try {
    // The owner's own visits would drown out real readers on a small site.
    if (await getAdmin()) return done;
    await recordEvent(ev, {
      ip: (req.headers.get("x-forwarded-for") ?? "").split(",")[0].trim(),
      ua,
      country: req.headers.get("x-vercel-ip-country") ?? undefined,
      host: req.nextUrl.hostname,
    });
  } catch (err) {
    console.error("activity tracking failed", err);
  }
  return done;
}
