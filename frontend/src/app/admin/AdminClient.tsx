"use client";

import { useActionState, useState, useTransition } from "react";
import { signIn, signOut } from "next-auth/react";
import type { Source } from "@/lib/feed";
import {
  addSource,
  queueReadingList,
  removeFromInbox,
  removeSource,
  runNow,
  startInboxEntry,
  toggleSource,
  type ActionResult,
} from "./actions";

const PLACEHOLDER = {
  medium: "@username or medium.com/@username",
  substack: "name or name.substack.com (custom domains work too)",
  rss: "https://example.com/feed.xml",
} as const;

export function SignInButton({ next = "/admin" }: { next?: string }) {
  return (
    <button className="button" onClick={() => signIn("github", { callbackUrl: next })}>
      Sign in with GitHub
    </button>
  );
}

export function SignOutButton() {
  return (
    <button className="button button-secondary button-small" onClick={() => signOut({ callbackUrl: "/" })}>
      Sign out
    </button>
  );
}

function Notice({ result }: { result: ActionResult | null }) {
  if (!result) return null;
  return (
    <p className={result.ok ? "success" : "field-error"} role="status">
      {result.message}
    </p>
  );
}

export function AddSourceForm() {
  const [kind, setKind] = useState<keyof typeof PLACEHOLDER>("medium");
  const [result, action, pending] = useActionState(addSource, null);
  return (
    <form action={action} className="card admin-form">
      <div className="card-body">
        <h2>Follow an author</h2>
        <div className="admin-form-row">
          <label>
            Source
            <select name="kind" value={kind} onChange={(e) => setKind(e.target.value as keyof typeof PLACEHOLDER)}>
              <option value="medium">Medium</option>
              <option value="substack">Substack</option>
              <option value="rss">Any RSS / Atom feed</option>
            </select>
          </label>
          <label className="grow">
            Username or URL
            <input name="value" placeholder={PLACEHOLDER[kind]} required autoComplete="off" />
          </label>
          <button type="submit" className="button" disabled={pending}>
            {pending ? "Checking feed…" : "Add"}
          </button>
        </div>
        {!pending && <Notice result={result} />}
      </div>
    </form>
  );
}

export function SourceRow({ source }: { source: Source }) {
  const [pending, start] = useTransition();
  const [result, setResult] = useState<ActionResult | null>(null);
  const run = (fn: () => Promise<ActionResult>) => start(async () => setResult(await fn()));

  return (
    <li className={`source-row${source.enabled ? "" : " is-paused"}`}>
      <div className="source-main">
        <p className="source-title">
          <span className={`badge badge-${source.kind}`}>{source.kind}</span>
          {source.site_url ? (
            <a href={source.site_url} target="_blank" rel="noopener noreferrer">
              {source.title}
            </a>
          ) : (
            source.title
          )}
          {!source.enabled && <span className="badge badge-muted">paused</span>}
        </p>
        <p className="meta small">
          {source.feed_url}
          {source.last_checked_at && <> · checked {new Date(source.last_checked_at).toLocaleString()}</>}
          {typeof source.last_new_count === "number" && <> · {source.last_new_count} new last run</>}
        </p>
        {source.last_error && <p className="field-error small">Last run failed: {source.last_error}</p>}
        <Notice result={result && !result.ok ? result : null} />
      </div>
      <div className="source-actions">
        <button
          className="button button-secondary button-small"
          disabled={pending}
          onClick={() => run(() => toggleSource(source.id, !source.enabled))}
        >
          {source.enabled ? "Pause" : "Resume"}
        </button>
        <button
          className="button button-danger button-small"
          disabled={pending}
          onClick={() => {
            if (confirm(`Stop following ${source.title}?`)) run(() => removeSource(source.id));
          }}
        >
          Remove
        </button>
      </div>
    </li>
  );
}

export function RunNowButton() {
  const [pending, start] = useTransition();
  const [result, setResult] = useState<ActionResult | null>(null);
  return (
    <div className="run-now">
      <button
        className="button button-secondary"
        disabled={pending}
        onClick={() => start(async () => setResult(await runNow()))}
      >
        {pending ? "Starting…" : "Run now"}
      </button>
      <Notice result={result} />
    </div>
  );
}

export function ReadingListForm({ disabled }: { disabled: boolean }) {
  const [result, action, pending] = useActionState(queueReadingList, null);
  return (
    <form action={action} className="admin-reading-form">
      <label>
        Links, one per line
        <textarea
          name="links"
          rows={4}
          required
          disabled={disabled}
          placeholder={
            "https://someone.substack.com/p/a-post\nhttps://medium.com/@someone/a-post-1a2b3c4d5e6f\nhttps://github.com/owner/repo"
          }
        />
      </label>
      <button type="submit" className="button" disabled={pending || disabled}>
        {pending ? "Starting…" : "Make lessons now"}
      </button>
      {!pending && <Notice result={result} />}
    </form>
  );
}

export type InboxRow = {
  id: string;
  url: string;
  status: "needs_text" | "started" | "failed" | "published";
  note?: string;
  hasText: boolean;
  via: string;
  when: string;
  lesson?: { slug: string; title: string };
};

const STATUS_LABEL: Record<InboxRow["status"], string> = {
  needs_text: "Needs text",
  started: "Started",
  failed: "Failed",
  published: "Published",
};

export function InboxItem({ row, canStart }: { row: InboxRow; canStart: boolean }) {
  const [result, action, starting] = useActionState(startInboxEntry.bind(null, row.id), null);
  const [removing, start] = useTransition();
  const [removeResult, setRemoveResult] = useState<ActionResult | null>(null);
  const warn = row.status === "needs_text" || row.status === "failed";
  return (
    <li className="source-row inbox-row">
      <div className="source-main">
        <p className="source-title">
          <span className={`badge ${warn ? "badge-warn" : "badge-muted"}`}>{STATUS_LABEL[row.status]}</span>
          <a href={row.url} target="_blank" rel="noopener noreferrer" className="inbox-url">
            {row.url}
          </a>
        </p>
        <p className="meta small">
          {row.when} · via {row.via}
          {row.hasText && " · with pasted text"}
          {row.lesson && (
            <>
              {" · "}
              <a href={`/daily/lessons/${row.lesson.slug}`}>{row.lesson.title}</a>
            </>
          )}
        </p>
        {row.note && row.status === "failed" && <p className="field-error small">{row.note}</p>}
        {row.status !== "published" && (row.status === "needs_text" || row.status === "failed") && (
          <form action={action} className="admin-reading-form">
            {row.status === "needs_text" && (
              <label>
                Paste the post&apos;s text
                <textarea name="text" rows={4} required maxLength={6000} disabled={!canStart} />
              </label>
            )}
            <button type="submit" className="button button-small" disabled={starting || !canStart}>
              {starting ? "Starting…" : row.status === "failed" ? "Try again" : "Make lesson"}
            </button>
            {!starting && <Notice result={result} />}
          </form>
        )}
        <Notice result={removeResult && !removeResult.ok ? removeResult : null} />
      </div>
      <div className="source-actions">
        <button
          className="button button-secondary button-small"
          disabled={removing}
          onClick={() => start(async () => setRemoveResult(await removeFromInbox(row.id)))}
        >
          Remove
        </button>
      </div>
    </li>
  );
}
