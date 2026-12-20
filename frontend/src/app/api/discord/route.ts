import { after, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import {
  allowedUsersConfigured,
  deferred,
  editReply,
  InteractionType,
  isAllowedUser,
  option,
  reply,
  ResponseType,
  verifyDiscordRequest,
  type Interaction,
} from "@/lib/discord";
import { SITE_URL } from "@/lib/format";
import { lessonFor, MAX_TEXT, needsPastedText, saveInboxEntry, setInboxStatus } from "@/lib/inbox";
import { kvConfigured } from "@/lib/kv";
import { lessonRunsConfigured, parseLinks, startLessonRun } from "@/lib/lessonRuns";

/**
 * Discord slash command `/add url:<link> [text:<pasted text>]`: queues the link
 * as a Daily Dose lesson right away (starts the "Daily lesson" workflow, the
 * same as the /admin reading list) and records it in the /admin inbox.
 * Setup: frontend/README.md, "Discord /add command".
 */
export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const RUNS_URL = `https://github.com/${process.env.LESSONS_GITHUB_REPO || "hariharan849/blog"}/actions/workflows/daily-lesson.yml`;

export async function POST(req: Request) {
  const body = await req.text();
  if (!verifyDiscordRequest(body, req.headers.get("x-signature-ed25519"), req.headers.get("x-signature-timestamp"))) {
    return new NextResponse("invalid request signature", { status: 401 });
  }
  const interaction = JSON.parse(body) as Interaction;

  if (interaction.type === InteractionType.PING) return NextResponse.json({ type: ResponseType.PONG });
  if (interaction.type !== InteractionType.APPLICATION_COMMAND || interaction.data?.name !== "add") {
    return NextResponse.json(reply("Unknown command."));
  }
  return NextResponse.json(await addLink(interaction));
}

async function addLink(i: Interaction) {
  const userId = i.member?.user?.id ?? i.user?.id;
  if (!allowedUsersConfigured) {
    return reply(`Almost there: set DISCORD_ALLOWED_USER_IDS on Vercel to your Discord user id, \`${userId}\`, and redeploy.`);
  }
  if (!isAllowedUser(userId)) return reply("Sorry, only the site owner can add links.");

  const { links, invalid } = parseLinks(option(i, "url"));
  if (invalid.length || links.length !== 1) return reply("Send exactly one link, e.g. `/add url:https://example.com/post`.");
  const [url] = links;
  const text = option(i, "text").slice(0, MAX_TEXT);

  const existing = lessonFor(url);
  if (existing) return reply(`Already a lesson: **${existing.title}**\n${SITE_URL}/daily/lessons/${existing.slug}`);

  if (needsPastedText(url) && !text) {
    if (kvConfigured) await saveInboxEntry({ url, status: "needs_text", via: "discord" }).catch(logError);
    return reply(
      "LinkedIn can't be read from GitHub's servers, so I need the post's text. " +
        "Run `/add` again with the same link and paste the post into the `text` option.",
    );
  }
  if (!lessonRunsConfigured) return reply("LESSONS_GITHUB_TOKEN isn't set on Vercel, so I can't start the lessons job.");

  // Starting the workflow can take longer than Discord's 3 second limit, so answer "thinking…" now.
  after(async () => {
    let entryId: string | undefined;
    if (kvConfigured) {
      entryId = (await saveInboxEntry({ url, text, status: "started", via: "discord" }).catch(logError))?.id;
    }
    try {
      await startLessonRun([url], text);
      revalidatePath("/admin");
      await editReply(
        i,
        `Queued ${url}${text ? " (with your pasted text)" : ""}.\n` +
          `The lesson usually appears on ${SITE_URL}/daily/lessons in 3 to 5 minutes. Run log: ${RUNS_URL}`,
      );
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      if (entryId) await setInboxStatus(entryId, "failed", message).catch(logError);
      await editReply(i, `Couldn't start the lessons job: ${message}`);
    }
  });
  return deferred();
}

function logError(err: unknown) {
  console.error(err);
  return undefined;
}
