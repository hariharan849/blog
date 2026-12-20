import type { Metadata } from "next";
import { getAdmin, missingAuthEnv } from "@/lib/auth";
import { SITE_URL } from "@/lib/format";
import { feedApi, feedConfigured, FeedApiError, type Source } from "@/lib/feed";
import { lessonRunsConfigured, MAX_LINKS, recentLessonRuns, type LessonRun } from "@/lib/lessonRuns";
import { getInbox, lessonFor, type InboxEntry } from "@/lib/inbox";
import { kvConfigured } from "@/lib/kv";
import AdminTabs from "./AdminTabs";
import {
  AddSourceForm,
  InboxItem,
  ReadingListForm,
  RunNowButton,
  SignInButton,
  SignOutButton,
  SourceRow,
  type InboxRow,
} from "./AdminClient";

export const metadata: Metadata = { title: "Admin", robots: { index: false } };
export const dynamic = "force-dynamic";

const SETUP_HINT: Record<string, string> = {
  GITHUB_ID: "the Client ID of a GitHub OAuth app (GitHub → Settings → Developer settings → OAuth Apps → New)",
  GITHUB_SECRET: "a client secret generated on that OAuth app",
  NEXTAUTH_SECRET: "any long random string, e.g. from `openssl rand -base64 32`",
  ADMIN_GITHUB_LOGINS: "hariharan849",
};

type Props = { searchParams: Promise<{ error?: string; next?: string }> };

export default async function AdminPage({ searchParams }: Props) {
  const admin = await getAdmin();
  const { error, next } = await searchParams;
  // Only return to admin pages after sign-in.
  const returnTo = next && /^\/admin(\/[a-z-]+)?$/.test(next) ? next : "/admin";

  const missing = missingAuthEnv();
  if (!admin && missing.length) {
    return (
      <section className="narrow hero">
        <h1>Private area</h1>
        <p className="field-error">Sign-in isn&apos;t set up yet on this deployment.</p>
        <p className="muted">
          In Vercel, open the project&apos;s <strong>Settings → Environment Variables</strong>, add the ones below for
          Production, then redeploy.
        </p>
        <ul className="admin-setup">
          {missing.map((k) => (
            <li key={k}>
              <code>{k}</code>: {SETUP_HINT[k]}
            </li>
          ))}
        </ul>
        <p className="muted small">
          GitHub OAuth app callback URL: <code>{SITE_URL}/api/auth/callback/github</code>
        </p>
      </section>
    );
  }

  if (!admin) {
    return (
      <section className="narrow hero">
        <h1>Private area</h1>
        <p className="muted">Only the site owner can sign in here. Everyone else is turned away.</p>
        {error && (
          <p className="field-error">
            {error === "AccessDenied"
              ? "This GitHub account isn't allowed to sign in here."
              : "Sign-in failed. Please try again."}
          </p>
        )}
        <SignInButton next={returnTo} />
      </section>
    );
  }

  const [runs, inbox] = await Promise.all([recentLessonRuns(), getInbox().catch(() => [] as InboxEntry[])]);
  let sources: Source[] = [];
  let subscribers: { active: number; pending: number } | null = null;
  let loadError = "";
  if (!feedConfigured) {
    loadError = "FEED_API_URL isn't set, so the backend can't be reached.";
  } else {
    try {
      [sources, subscribers] = await Promise.all([feedApi.sources(), feedApi.subscriberCounts().catch(() => null)]);
    } catch (err) {
      loadError = err instanceof FeedApiError ? err.message : "Couldn't load sources.";
    }
  }

  return (
    <div className="narrow admin">
      <AdminTabs current="/admin" />
      <section className="hero admin-head">
        <div>
          <p className="eyebrow">Signed in as @{admin.login}</p>
          <h1>Daily Dose sources</h1>
          <p className="muted">
            Every night at 2 AM, new posts from these authors are collected, shown on Daily Dose and emailed to you.
          </p>
          {subscribers && (
            <p className="muted small">
              Email subscribers: {subscribers.active} confirmed
              {subscribers.pending > 0 && `, ${subscribers.pending} waiting to confirm`}
            </p>
          )}
        </div>
        <SignOutButton />
      </section>

      <section className="card admin-form">
        <div className="card-body">
          <h2>Reading list</h2>
          <p className="muted small">
            Paste articles, Substack or Medium posts, or GitHub repos (up to {MAX_LINKS}). Each becomes a Daily Dose
            lesson right away instead of waiting for 6 AM, and subscribers get it by email. Links that already have a
            lesson are skipped.
          </p>
          {!lessonRunsConfigured && (
            <p className="field-error small">
              Set LESSONS_GITHUB_TOKEN on Vercel (a GitHub token with Actions: read and write on this repository) to
              turn this on.
            </p>
          )}
          <ReadingListForm disabled={!lessonRunsConfigured} />
          {runs.length > 0 && <RecentRuns runs={runs} />}
        </div>
      </section>

      {kvConfigured && <Inbox entries={inbox} canStart={lessonRunsConfigured} />}

      <AddSourceForm />

      <section className="section">
        <div className="section-head">
          <h2>
            Following <span className="muted small">({sources.length})</span>
          </h2>
          <RunNowButton />
        </div>
        {loadError && <p className="field-error">{loadError}</p>}
        {sources.length ? (
          <ul className="card source-list">
            {sources.map((s) => (
              <SourceRow key={s.id} source={s} />
            ))}
          </ul>
        ) : (
          !loadError && <p className="muted">No sources yet. Add a Medium or Substack author above.</p>
        )}
      </section>
    </div>
  );
}

function runLabel(run: LessonRun) {
  if (run.status !== "completed") return run.status === "queued" ? "Queued" : "Running";
  return run.conclusion === "success" ? "Done" : run.conclusion === "skipped" ? "Skipped" : "Failed";
}

function RecentRuns({ runs }: { runs: LessonRun[] }) {
  return (
    <div className="admin-runs">
      <p className="meta small">Recent lesson runs</p>
      <ul>
        {runs.map((r) => (
          <li key={r.id} className="small">
            <a href={r.url} target="_blank" rel="noopener noreferrer">
              {new Date(r.createdAt).toLocaleString("en-IN", {
                timeZone: "Asia/Kolkata",
                dateStyle: "medium",
                timeStyle: "short",
              })}
            </a>{" "}
            · {r.event === "schedule" ? "daily 6 AM" : "on demand"} ·{" "}
            <span className={`badge ${runLabel(r) === "Failed" ? "badge-warn" : "badge-muted"}`}>{runLabel(r)}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

const INBOX_SHOWN = 20;

function Inbox({ entries, canStart }: { entries: InboxEntry[]; canStart: boolean }) {
  const rows: InboxRow[] = entries.slice(0, INBOX_SHOWN).map((e) => {
    const lesson = lessonFor(e.url);
    return {
      id: e.id,
      url: e.url,
      status: lesson ? "published" : e.status === "published" ? "started" : e.status,
      ...(e.note ? { note: e.note } : {}),
      hasText: Boolean(e.text),
      via: e.via === "discord" ? "Discord" : "admin",
      when: new Date(e.addedAt).toLocaleString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "medium", timeStyle: "short" }),
      ...(lesson ? { lesson } : {}),
    };
  });
  return (
    <section className="section">
      <div className="section-head">
        <h2>
          Inbox <span className="muted small">({entries.length})</span>
        </h2>
      </div>
      <p className="muted small">
        Links sent with <code>/add</code> in Discord. LinkedIn posts wait here until their text is pasted.
      </p>
      {rows.length ? (
        <ul className="card source-list">
          {rows.map((r) => (
            <InboxItem key={r.id} row={r} canStart={canStart} />
          ))}
        </ul>
      ) : (
        <p className="muted">Nothing yet. Send a link with /add in Discord.</p>
      )}
    </section>
  );
}
