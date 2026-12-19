import { createPublicKey, randomUUID, verify, type KeyObject } from "node:crypto";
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
import { mdEscape as e } from "@/lib/notify";

/**
 * Discord slash command `/companion`, answered in the same Discord where the alerts arrive:
 *   /companion status        today's focus and where each goal stands
 *   /companion list          open milestones, numbered
 *   /companion done [n]      tick off today's focus, or milestone n from the list
 *   /companion log <note>    check in with what you did (counts for today's focus goal)
 *   /companion block         put 45 minutes for today's focus on your Today page
 * Set this URL as the app's Interactions Endpoint URL. Setup: frontend/README.md, "Roadmap companion".
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PUBLIC_KEY = (process.env.DISCORD_COMPANION_PUBLIC_KEY || process.env.DISCORD_PUBLIC_KEY || "").trim();
const ALLOWED = (process.env.DISCORD_ALLOWED_USER_IDS ?? "")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

let key: KeyObject | undefined;
function verifyRequest(body: string, signature: string | null, timestamp: string | null) {
  if (!/^[0-9a-f]{64}$/i.test(PUBLIC_KEY) || !signature || !timestamp || !/^[0-9a-f]{128}$/i.test(signature))
    return false;
  if (Math.abs(Date.now() / 1000 - Number(timestamp)) > 300) return false;
  try {
    key ??= createPublicKey({
      key: { kty: "OKP", crv: "Ed25519", x: Buffer.from(PUBLIC_KEY, "hex").toString("base64url") },
      format: "jwk",
    });
    return verify(null, Buffer.from(timestamp + body), key, Buffer.from(signature, "hex"));
  } catch {
    return false;
  }
}

type Option = { name: string; type: number; value?: string | number; options?: Option[] };
type Interaction = {
  type: number;
  data?: { name: string; options?: Option[] };
  member?: { user?: { id: string } };
  user?: { id: string };
};

const EPHEMERAL = 1 << 6;
const say = (content: string) =>
  Response.json({
    type: 4,
    data: { content: content.slice(0, 1990), flags: EPHEMERAL, allowed_mentions: { parse: [] } },
  });

function openMilestones(r: CompanionReport) {
  return r.goals
    .filter((g) => g.health !== "done" && g.health !== "paused")
    .flatMap((g) => g.milestones.filter((m) => !m.done).map((m) => ({ g, m })));
}

export async function POST(req: Request) {
  const body = await req.text();
  if (!verifyRequest(body, req.headers.get("x-signature-ed25519"), req.headers.get("x-signature-timestamp"))) {
    return new Response("invalid request signature", { status: 401 });
  }
  const i = JSON.parse(body) as Interaction;
  if (i.type === 1) return Response.json({ type: 1 }); // PING
  if (i.type !== 2 || i.data?.name !== "companion") return say("Unknown command.");

  const userId = i.member?.user?.id ?? i.user?.id ?? "";
  if (!ALLOWED.length)
    return say(
      `Almost there: set DISCORD_ALLOWED_USER_IDS on Vercel to your Discord user id, \`${userId}\`, and redeploy.`,
    );
  if (!ALLOWED.includes(userId)) return say("Sorry, only the site owner can use the companion.");
  if (!kvConfigured) return say("Upstash Redis isn't connected on Vercel yet.");

  const sub = i.data.options?.[0];
  const opt = (name: string) => sub?.options?.find((o) => o.name === name)?.value;
  const r = await buildReport();
  const focus = todaysFocus(r);

  switch (sub?.name ?? "status") {
    case "status": {
      const lines = [
        focus
          ? `🎯 Today's focus: **${e(focus.text)}** (${e(focus.goal.title)})`
          : "🎯 Nothing planned. Add a milestone at the link below.",
      ];
      for (const g of r.goals.filter((x) => x.health !== "done" && x.health !== "paused"))
        lines.push(
          `• ${e(g.title)}: ${g.actual}% (${g.expected}% expected)${g.reasons.filter((x) => !x.includes("expected")).length ? `, ${e(g.reasons.filter((x) => !x.includes("expected"))[0])}` : ""}`,
        );
      lines.push(`[Open the companion](<${COMPANION_URL}>)`);
      return say(lines.join("\n"));
    }
    case "list": {
      const open = openMilestones(r);
      if (!open.length) return say(`No open milestones. [Add some](<${COMPANION_URL}>).`);
      return say(
        open
          .map(({ g, m }, n) => `${n + 1}. ${e(m.title)}${m.due ? ` (due ${m.due})` : ""} · _${e(g.title)}_`)
          .join("\n"),
      );
    }
    case "done": {
      const open = openMilestones(r);
      const n = opt("number");
      const pick =
        n !== undefined
          ? open[Number(n) - 1]
          : focus?.milestoneId
            ? open.find((x) => x.m.id === focus.milestoneId)
            : undefined;
      if (!pick)
        return say(
          n !== undefined
            ? "No milestone with that number. Try `/companion list`."
            : "Today's focus isn't a milestone. Use `/companion list`, then `/companion done number:<n>`.",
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
      const next = todaysFocus(await buildReport());
      return say(
        `✅ Done: **${e(pick.m.title)}**. Well played.${next ? `\nNext up: ${e(next.text)}` : "\nThat was the last open milestone. Time to plan the next goal."}`,
      );
    }
    case "log": {
      const note = String(opt("note") ?? "").trim();
      if (!note) return say("Add a note, e.g. `/companion log note:deployed the API to dev`.");
      await addCheckIn({
        id: randomUUID(),
        at: new Date().toISOString(),
        goalId: focus?.goal.id,
        note: note.slice(0, 500),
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
      return say("Try `/companion status`, `list`, `done`, `log` or `block`.");
  }
}
