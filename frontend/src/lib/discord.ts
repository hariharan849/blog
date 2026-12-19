import "server-only";
import { createPublicKey, verify, type KeyObject } from "node:crypto";

/**
 * Discord sends slash commands to /api/discord as signed HTTP requests
 * ("Interactions Endpoint URL" in the Discord developer portal), so no bot has
 * to stay connected. Every request is checked against the app's public key.
 */
const PUBLIC_KEY = (process.env.DISCORD_PUBLIC_KEY ?? "").trim();
const ALLOWED_USERS = (process.env.DISCORD_ALLOWED_USER_IDS ?? "")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

export const discordConfigured = /^[0-9a-f]{64}$/i.test(PUBLIC_KEY);
const MAX_AGE_SECONDS = 5 * 60;

let key: KeyObject | undefined;
function publicKey(): KeyObject {
  key ??= createPublicKey({
    key: { kty: "OKP", crv: "Ed25519", x: Buffer.from(PUBLIC_KEY, "hex").toString("base64url") },
    format: "jwk",
  });
  return key;
}

/** True when the request really comes from Discord (Ed25519 over timestamp + body) and isn't stale. */
export function verifyDiscordRequest(
  body: string,
  signature: string | null,
  timestamp: string | null,
  now = Date.now(),
): boolean {
  if (!discordConfigured || !signature || !timestamp || !/^[0-9a-f]{128}$/i.test(signature)) return false;
  const age = now / 1000 - Number(timestamp);
  if (!Number.isFinite(age) || Math.abs(age) > MAX_AGE_SECONDS) return false;
  try {
    return verify(null, Buffer.from(timestamp + body), publicKey(), Buffer.from(signature, "hex"));
  } catch {
    return false;
  }
}

export const allowedUsersConfigured = ALLOWED_USERS.length > 0;
export const isAllowedUser = (id: string | undefined) => Boolean(id && ALLOWED_USERS.includes(id));

// https://discord.com/developers/docs/interactions/receiving-and-responding
export const InteractionType = { PING: 1, APPLICATION_COMMAND: 2 } as const;
export const ResponseType = { PONG: 1, MESSAGE: 4, DEFERRED_MESSAGE: 5 } as const;
const EPHEMERAL = 1 << 6;

export type Interaction = {
  type: number;
  application_id: string;
  token: string;
  data?: { name: string; options?: { name: string; type: number; value: string }[] };
  member?: { user?: { id: string } };
  user?: { id: string };
};

export const option = (i: Interaction, name: string) =>
  String(i.data?.options?.find((o) => o.name === name)?.value ?? "").trim();

/** Replies are only visible to the person who ran the command. */
export const reply = (content: string) => ({
  type: ResponseType.MESSAGE,
  data: { content, flags: EPHEMERAL, allowed_mentions: { parse: [] } },
});

export const deferred = () => ({ type: ResponseType.DEFERRED_MESSAGE, data: { flags: EPHEMERAL } });

/** Replaces the "thinking…" message of a deferred reply. */
export async function editReply(i: Interaction, content: string) {
  try {
    const res = await fetch(`https://discord.com/api/v10/webhooks/${i.application_id}/${i.token}/messages/@original`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content, allowed_mentions: { parse: [] } }),
    });
    if (!res.ok) console.error(`Discord reply failed (${res.status})`);
  } catch (err) {
    console.error("Discord reply failed", err);
  }
}
