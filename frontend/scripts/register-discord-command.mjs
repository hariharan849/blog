// Registers the /add slash command with Discord. Run once, and again only if the command changes:
//
//   DISCORD_APPLICATION_ID=... DISCORD_BOT_TOKEN=... node scripts/register-discord-command.mjs
//
// Both values are on the app's page at https://discord.com/developers/applications
// (General Information → Application ID; Bot → Reset Token). The bot token is only
// needed here, not on Vercel. The command works in DMs and servers wherever the app
// is installed (User Install lets you use it anywhere, including a DM with the app).

const appId = process.env.DISCORD_APPLICATION_ID;
const token = process.env.DISCORD_BOT_TOKEN;
if (!appId || !token) {
  console.error("Set DISCORD_APPLICATION_ID and DISCORD_BOT_TOKEN.");
  process.exit(1);
}

const commands = [
  {
    name: "add",
    type: 1, // slash command
    description: "Turn a link into a Daily Dose lesson on the blog",
    integration_types: [0, 1], // server install, user install
    contexts: [0, 1, 2], // servers, DMs with the app, other DMs
    options: [
      { type: 3, name: "url", description: "Article, Substack, Medium, GitHub repo or LinkedIn post", required: true },
      {
        type: 3,
        name: "text",
        description: "The post's text, for pages that can't be read (LinkedIn)",
        required: false,
        max_length: 6000,
      },
    ],
  },
];

const res = await fetch(`https://discord.com/api/v10/applications/${appId}/commands`, {
  method: "PUT",
  headers: { Authorization: `Bot ${token}`, "Content-Type": "application/json" },
  body: JSON.stringify(commands),
});
if (!res.ok) {
  console.error(`Discord said ${res.status}: ${await res.text()}`);
  process.exit(1);
}
console.log(`Registered: ${(await res.json()).map((c) => `/${c.name}`).join(", ")}`);
