import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { revalidatePath } from "next/cache";
import {
  addCheckIn,
  blockFocusTime,
  buildReport,
  COMPANION_URL,
  todaysFocus,
  updatePlan,
  type CompanionReport,
} from "@/lib/companion";
import { kvConfigured } from "@/lib/kv";
import { slackEscape } from "@/lib/notify";

/**
 * Slack slash command `/companion`, so the companion can be answered from the
 * same Slack channel its alerts arrive in:
 *   /companion            today's focus and where each goal stands
 *   /companion list       open milestones, numbered
 *   /companion done [n]   tick off today's focus, or milestone n from the list
 *   /companion log <note> check in with what you did (counts as progress on today's focus goal)
 *   /companion block      put 45 minutes for today's focus on your Today page
 * Setup (frontend/README.md): SLACK_SIGNING_SECRET and SLACK_ALLOWED_USER_IDS on Vercel.
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const signingSecret = process.env.SLACK_SIGNING_SECRET ?? "";
const allowed = (process.env.SLACK_ALLOWED_USER_IDS ?? "")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

function verify(body: string, ts: string | null, sig: string | null) {
  if (!signingSecret || !ts || !sig) return false;
  if (Math.abs(Date.now() / 1000 - Number(ts)) > 300) return false;
  const want = `v0=${createHmac("sha256", signingSecret).update(`v0:${ts}:${body}`).digest("hex")}`;
  const a = Buffer.from(want);
  const b = Buffer.from(sig);
  return a.length === b.length && timingSafeEqual(a, b);
}

const say = (text: string) => Response.json({ response_type: "ephemeral", text });
const e = slackEscape;

function openMilestones(r: CompanionReport) {
  return r.goals
    .filter((g) => g.health !== "done" && g.health !== "paused")
    .flatMap((g) => g.milestones.filter((m) => !m.done).map((m) => ({ g, m })));
}

export async function POST(req: Request) {
  const body = await req.text();
  if (!verify(body, req.headers.get("x-slack-request-timestamp"), req.headers.get("x-slack-signature"))) {
    return new Response("invalid signature", { status: 401 });
  }
  const form = new URLSearchParams(body);
  const userId = form.get("user_id") ?? "";
  if (!allowed.length)
    return say(
      `Almost there: set SLACK_ALLOWED_USER_IDS on Vercel to your Slack user id, \`${e(userId)}\`, and redeploy.`,
    );
  if (!allowed.includes(userId)) return say("Sorry, only the site owner can use the companion.");
  if (!kvConfigured) return say("Upstash Redis isn't connected on Vercel yet.");

  const [cmd = "", ...rest] = (form.get("text") ?? "").trim().split(/\s+/);
  const arg = rest.join(" ");
  const r = await buildReport();
  const focus = todaysFocus(r);

  switch (cmd.toLowerCase()) {
    case "":
    case "status": {
      const lines = [
        focus
          ? `🎯 Today's focus: *${e(focus.text)}* (${e(focus.goal.title)})`
          : "🎯 Nothing planned. Add a milestone at the link below.",
      ];
      for (const g of r.goals.filter((x) => x.health !== "done" && x.health !== "paused"))
        lines.push(
          `• ${e(g.title)}: ${g.actual}% (${g.expected}% expected)${g.reasons.length ? `, ${e(g.reasons[0])}` : ""}`,
        );
      lines.push(`<${COMPANION_URL}|Open the companion>`);
      return say(lines.join("\n"));
    }
    case "list": {
      const open = openMilestones(r);
      if (!open.length) return say(`No open milestones. <${COMPANION_URL}|Add some>.`);
      return say(
        open
          .map(({ g, m }, i) => `${i + 1}. ${e(m.title)}${m.due ? ` (due ${m.due})` : ""} · _${e(g.title)}_`)
          .join("\n"),
      );
    }
    case "done": {
      const open = openMilestones(r);
      const pick = arg
        ? open[Number(arg) - 1]
        : focus?.milestoneId
          ? open.find((x) => x.m.id === focus.milestoneId)
          : undefined;
      if (!pick)
        return say(
          arg
            ? "No milestone with that number. Try `/companion list`."
            : "Today's focus isn't a milestone. Use `/companion list` and `/companion done <n>`.",
        );
      await updatePlan((p) => {
        const gp = p.goals[pick.g.id];
        if (!gp) return p;
        const milestones = gp.milestones.map((m) =>
          m.id === pick.m.id ? { ...m, done: true, doneAt: new Date().toISOString() } : m,
        );
        return { ...p, goals: { ...p.goals, [pick.g.id]: { ...gp, milestones } } };
      });
      revalidatePath("/admin/companion");
      const after = todaysFocus(await buildReport());
      return say(
        `✅ Done: *${e(pick.m.title)}*. Well played.${after ? `\nNext up: ${e(after.text)}` : "\nThat was the last open milestone. Time to plan the next goal."}`,
      );
    }
    case "log":
    case "checkin": {
      if (!arg) return say("Add a note, e.g. `/companion log deployed the API to dev`.");
      await addCheckIn({
        id: randomUUID(),
        at: new Date().toISOString(),
        goalId: focus?.goal.id,
        note: arg.slice(0, 500),
      });
      revalidatePath("/admin/companion");
      return say(`📝 Logged${focus ? ` for _${e(focus.goal.title)}_` : ""}. Keep going.`);
    }
    case "block": {
      const start = await blockFocusTime(r, { confirmed: true });
      revalidatePath("/admin/today");
      return say(
        start
          ? `🗓 Blocked 45 minutes at ${start} IST for: ${e(focus?.text ?? "")}`
          : "Today's focus is already blocked, or your day is full.",
      );
    }
    default:
      return say(
        "Try `/companion`, `/companion list`, `/companion done [n]`, `/companion log <note>` or `/companion block`.",
      );
  }
}
