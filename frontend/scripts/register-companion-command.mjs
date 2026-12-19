// Registers the /companion slash command with Discord. Run once, and again only if the command changes:
//
//   DISCORD_APPLICATION_ID=... DISCORD_BOT_TOKEN=... node scripts/register-companion-command.mjs
//
// Both values are on the app's page at https://discord.com/developers/applications
// (General Information → Application ID; Bot → Reset Token). The bot token is only
// needed here, not on Vercel. This adds /companion without removing the app's other commands.

const appId = process.env.DISCORD_APPLICATION_ID;
const token = process.env.DISCORD_BOT_TOKEN;
if (!appId || !token) {
  console.error("Set DISCORD_APPLICATION_ID and DISCORD_BOT_TOKEN.");
  process.exit(1);
}

const command = {
  name: "companion",
  type: 1,
  description: "Your roadmap companion: today's focus, milestones and check-ins",
  integration_types: [0, 1], // server install, user install
  contexts: [0, 1, 2], // servers, DMs with the app, other DMs
  options: [
    { type: 1, name: "status", description: "Today's focus and where each goal stands" },
    { type: 1, name: "list", description: "Open milestones, numbered" },
    {
      type: 1,
      name: "done",
      description: "Tick off today's focus, or a milestone by its number from /companion list",
      options: [{ type: 4, name: "number", description: "Number from /companion list", required: false, min_value: 1 }],
    },
    {
      type: 1,
      name: "log",
      description: "Check in with what you did",
      options: [{ type: 3, name: "note", description: "What you did", required: true, max_length: 500 }],
    },
    { type: 1, name: "block", description: "Block 45 minutes today for today's focus" },
  ],
};

// POST creates or updates this one command and leaves the others (like /link) alone.
const res = await fetch(`https://discord.com/api/v10/applications/${appId}/commands`, {
  method: "POST",
  headers: { Authorization: `Bot ${token}`, "Content-Type": "application/json" },
  body: JSON.stringify(command),
});
if (!res.ok) {
  console.error(`Discord said ${res.status}: ${await res.text()}`);
  process.exit(1);
}
console.log(`Registered /${(await res.json()).name}`);
