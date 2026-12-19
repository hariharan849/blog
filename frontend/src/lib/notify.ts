import "server-only";

/**
 * Sends companion alerts to Discord through a channel webhook.
 * Set DISCORD_WEBHOOK_URL on Vercel: in Discord, open the channel's settings →
 * Integrations → Webhooks → New Webhook → Copy Webhook URL.
 * The URL is a secret: anyone who has it can post to that channel.
 */
const webhook = (process.env.DISCORD_WEBHOOK_URL ?? "").trim();

export const alertsConfigured = /^https:\/\/(?:\w+\.)?discord(?:app)?\.com\/api\/webhooks\//.test(webhook);

/** Escapes Discord markdown in user text so a title can't break the formatting. */
export const mdEscape = (s: string) => s.replace(/([\\*_~`|>[\]()#])/g, "\\$1");

const BRAND = 0x22d3ee; // the site's neon cyan

/** Posts one message as an embed. `text` is Discord markdown; escape user text with mdEscape first. */
export async function sendAlert(title: string, text: string): Promise<{ sent: string[]; errors: string[] }> {
  if (!alertsConfigured) return { sent: [], errors: [] };
  try {
    const res = await fetch(webhook, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username: "Roadmap companion",
        // An embed title holds 256 characters and its description 4096.
        embeds: [{ title: title.slice(0, 250), description: text.slice(0, 4000), color: BRAND }],
        allowed_mentions: { parse: [] },
      }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) throw new Error(`Discord answered ${res.status}: ${(await res.text()).slice(0, 120)}`);
    return { sent: ["Discord"], errors: [] };
  } catch (err) {
    console.error("Discord alert failed", err);
    return { sent: [], errors: [err instanceof Error ? err.message : "Discord alert failed"] };
  }
}
