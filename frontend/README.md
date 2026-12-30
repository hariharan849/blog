# Portfolio + blog + Daily Dose (Next.js)

Next.js 15 (App Router, TypeScript). The backend for the Daily Dose lives in [`/backend`](../backend/README.md).

| Route | What it shows | Data |
|---|---|---|
| `/` | Hero, featured projects, today's Daily Dose, latest posts | all of the below |
| `/projects` | All projects grouped by area | `src/lib/projects.ts` |
| `/blog`, `/blog/[slug]`, `/blog/tag/[tag]` | Blog | Markdown in `content/posts/` |
| `/daily`, `/daily/[day]` | Daily Dose: new posts from followed authors | backend API |
| `/about` | Bio, skills, experience, links | `src/lib/profile.ts` |
| `/admin` | Add / pause / remove followed authors, run the job now | backend API, GitHub sign-in |
| `/rss.xml` | RSS feed of the blog | Markdown posts |

## Run locally

```bash
# terminal 1: fake backend (no AWS needed)
cd backend && uv sync && uv run scripts/local_api.py

# terminal 2
cd frontend
cp .env.example .env.local   # set FEED_API_URL=http://127.0.0.1:8787 and FEED_ADMIN_TOKEN=dev-token
npm install
npm run dev                   # http://localhost:3000
```

## Writing a post

Add `content/posts/my-post.md` (the file name becomes the URL):

```markdown
---
title: My post
date: 2026-11-12
summary: One line shown on cards and in search results.
tags: [genai, agents]
draft: false
---

Markdown content…
```

Drafts show up in `npm run dev` but are hidden in production builds.

## Admin sign-in

`/admin` uses GitHub OAuth through NextAuth and only lets in the GitHub usernames listed in `ADMIN_GITHUB_LOGINS`.

1. Create a GitHub OAuth app (GitHub → Settings → Developer settings → OAuth Apps). Callback URL:
   `https://<your-site>/api/auth/callback/github` (and `http://localhost:3000/api/auth/callback/github` for local use).
2. Set `GITHUB_ID`, `GITHUB_SECRET`, `NEXTAUTH_SECRET` (`openssl rand -base64 32`) and `NEXTAUTH_URL`.

Every admin action is a Server Action that re-checks the session before calling the backend with
`FEED_ADMIN_TOKEN`. The token never reaches the browser.

## Deploy (Vercel)

Import the repo in Vercel as **one Next.js project** with **Root Directory** `frontend`. If Vercel offers a
multi-service setup (it spots the Python folders), don't use it: `backend/` deploys to AWS with SAM and
`lessons/` runs in GitHub Actions. `frontend/vercel.json` skips a build when a push changes nothing under
`frontend/` (new lessons land in `frontend/content/lessons`, so they still redeploy).

Environment variables (Production):

| Variable | When | Value |
|---|---|---|
| `NEXT_PUBLIC_SITE_URL` | now | the site URL, e.g. `https://<project>.vercel.app` |
| `GITHUB_ID`, `GITHUB_SECRET` | now, for /admin | GitHub OAuth app (see above) |
| `NEXTAUTH_SECRET` | now, for /admin | `openssl rand -base64 32` |
| `NEXTAUTH_URL` | now, for /admin | same as `NEXT_PUBLIC_SITE_URL` |
| `ADMIN_GITHUB_LOGINS` | now, for /admin | `hariharan849` |
| `LESSONS_GITHUB_TOKEN` | for the 6 AM lesson run and the /admin reading list | fine-grained GitHub token for this repo with **Actions: Read and write** |
| `CRON_SECRET` | for the 6 AM lesson run and the other cron jobs | `openssl rand -hex 32` |
| `DISCORD_PUBLIC_KEY` | for the Discord /add command | Discord app → General Information → Public Key |
| `DISCORD_ALLOWED_USER_IDS` | for the Discord /add command | your Discord user id (the command tells you it the first time) |
| `KV_REST_API_URL`, `KV_REST_API_TOKEN` | for trackers and the /admin inbox | set by Vercel's Upstash for Redis integration |
| `FEED_API_URL` | after the backend deploy | the SAM `ApiUrl` output |
| `FEED_ADMIN_TOKEN` | after the backend deploy | SSM `/dailydose/admin-token` |
| `REVALIDATE_SECRET` | after the backend deploy | SSM `/dailydose/revalidate-secret` |

Without the backend the site still works: lessons and posts are Markdown, and the subscribe card
offers the RSS feed instead of the email form. Preview deployments need their own OAuth callback URL if you want to sign in on them.

## Discord /add command

Send `/add url:<link>` in Discord (a DM with the app works) and the link becomes a Daily Dose lesson in a few
minutes: Discord calls `/api/discord`, which starts the "Daily lesson" workflow for that link (the same as the
/admin reading list) and records it in the /admin inbox. Links that already have a lesson are answered right
away. LinkedIn can't be read from GitHub's servers, so add the post's text with the optional `text` option, or
paste it later in the /admin inbox. Only the Discord user ids in `DISCORD_ALLOWED_USER_IDS` can use it.

1. Create an app at https://discord.com/developers/applications. Copy the **Application ID** and **Public Key**
   (General Information), and on **Bot** press Reset Token and copy the token.
2. On Vercel set `DISCORD_PUBLIC_KEY` (and `LESSONS_GITHUB_TOKEN` if it isn't set yet), then redeploy.
3. In the Discord app, General Information → **Interactions Endpoint URL**: `https://<your site>/api/discord`,
   then Save. Discord checks it right away, so the deploy from step 2 has to be live.
4. Register the command: `DISCORD_APPLICATION_ID=... DISCORD_BOT_TOKEN=... node scripts/register-discord-command.mjs`
5. **Installation** → enable User Install, open the install link and add the app to your account.
6. Run `/add` once: the reply shows your user id. Set it as `DISCORD_ALLOWED_USER_IDS` on Vercel and redeploy.

## Roadmap companion (/admin/companion)

A private companion for the roadmap. Give each goal dated milestones (or press **Add the starter plan**) and it
works out, every day, which goals are on pace, behind, at risk or gone quiet. It then helps, not just reports:

- **Morning nudge in Discord** (about 7:30 AM IST): today's focus (the next milestone of the most urgent goal),
  overdue items, todos due, pace per goal and a matching Daily Dose read. It also pencils a 45 minute focus block
  into `/admin/today`, so it shows up in the calendar feed.
- **Weekly review in Discord** (Sunday, about 7:30 PM IST): the week's wins, where each goal stands, the next 7 days
  and one suggestion for the goal that needs attention.
- **`/companion` in Discord**: `status`, `list`, `done [number]`, `log <note>`, `block`.
- Milestone due dates appear as all-day events in the private calendar feed.

Plan, check-ins and alert history live in Upstash Redis (`devtracker:companion:*`), never in this public repo.

Discord setup:

1. **Alerts:** in the Discord channel where you use `/link`, open channel settings → **Integrations** →
   **Webhooks** → **New Webhook** → **Copy Webhook URL**. Put it in `DISCORD_WEBHOOK_URL` on Vercel.
2. **Slash command:** a Discord app sends all its commands to one URL, so give the companion its own app and
   leave the `/link` app alone. At https://discord.com/developers/applications create **New Application**
   ("Roadmap companion"). Copy **General Information → Public Key** into `DISCORD_COMPANION_PUBLIC_KEY`.
3. Deploy, then set **General Information → Interactions Endpoint URL** to
   `https://<your site>/api/discord/companion` and save (Discord checks it right away).
4. **Installation:** tick **User Install** (and Guild Install if you like), install the app, then register the
   command once from `frontend/`:
   `DISCORD_APPLICATION_ID=... DISCORD_BOT_TOKEN=... node scripts/register-companion-command.mjs`
   (Bot → Reset Token gives the token; it isn't needed on Vercel).
5. Run `/companion status` once: it replies with your Discord user id. Put it in `DISCORD_ALLOWED_USER_IDS`
   (already set if you use the `/add` command) and redeploy.
6. On `/admin/companion`, press **Send a test**.

| Variable | Value |
|---|---|
| `DISCORD_WEBHOOK_URL` | the channel webhook URL (`https://discord.com/api/webhooks/...`) |
| `DISCORD_COMPANION_PUBLIC_KEY` | the companion app's public key (falls back to `DISCORD_PUBLIC_KEY`) |
| `DISCORD_ALLOWED_USER_IDS` | your Discord user id (comma-separated for more) |

The cron jobs reuse `CRON_SECRET` and the Upstash integration. On the Vercel Hobby plan a cron runs some time
within its hour, so the nudge lands between 7:30 and 8:30 AM IST.

## Personal content to finish

- `src/lib/profile.ts`: fill in `experience` from LinkedIn. The section stays hidden while the list is empty.
- Add a photo at `public/images/profile.jpg` and set `avatar`. Initials are shown until then.
- Add `public/resume.pdf` and set `resume` to show a Resume button.
