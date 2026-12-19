import "server-only";

/**
 * Sends companion alerts to Slack through an incoming webhook.
 * Set SLACK_WEBHOOK_URL on Vercel: in Slack, create an app → Incoming Webhooks →
 * "Add New Webhook to Workspace", pick the channel (or your own DM), copy the URL.
 * The URL is a secret: anyone who has it can post to that channel.
 */
const webhook = process.env.SLACK_WEBHOOK_URL ?? "";

export const alertsConfigured = /^https:\/\/hooks\.slack\.com\//.test(webhook);

/** Escapes the three characters Slack treats as markup. */
export const slackEscape = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Posts one message. `text` is Slack mrkdwn; escape any user text with slackEscape first. */
export async function sendAlert(title: string, text: string): Promise<{ sent: string[]; errors: string[] }> {
  if (!alertsConfigured) return { sent: [], errors: [] };
  try {
    const res = await fetch(webhook, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        text: title,
        blocks: [
          { type: "header", text: { type: "plain_text", text: title.slice(0, 150), emoji: true } },
          // A section block holds at most 3000 characters.
          ...chunk(text, 2900).map((part) => ({ type: "section", text: { type: "mrkdwn", text: part } })),
        ],
        unfurl_links: false,
        unfurl_media: false,
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) throw new Error(`Slack answered ${res.status}: ${(await res.text()).slice(0, 120)}`);
    return { sent: ["Slack"], errors: [] };
  } catch (err) {
    console.error("Slack alert failed", err);
    return { sent: [], errors: [err instanceof Error ? err.message : "Slack alert failed"] };
  }
}

function chunk(text: string, size: number) {
  const out: string[] = [];
  let cur = "";
  for (const line of text.split("\n")) {
    if (cur && cur.length + line.length + 1 > size) {
      out.push(cur);
      cur = "";
    }
    cur = cur ? `${cur}\n${line}` : line.slice(0, size);
  }
  if (cur) out.push(cur);
  return out.slice(0, 20);
}
