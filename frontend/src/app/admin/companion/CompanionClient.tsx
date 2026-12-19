"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition, type FormEvent } from "react";
import {
  HEALTH_LABEL,
  type CheckIn,
  type CompanionSettings,
  type GoalReport,
  type SentAlert,
} from "@/lib/companionTypes";
import {
  addMilestone,
  applyStarterPlan,
  blockTimeToday,
  deleteMilestone,
  logCheckIn,
  milestoneToTodo,
  removeCheckIn,
  saveSettings,
  sendNow,
  setMilestoneDone,
  setTargetDate,
  type ActionResult,
} from "./actions";

type Read = { title: string; url: string; why: string[] };
type Focus = { text: string; goalId: string; goalTitle: string; due?: string; milestoneId?: string } | null;

const fmt = (d: string) =>
  new Date(`${d}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });
const when = (iso: string) =>
  new Date(iso).toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Kolkata",
  });

export default function CompanionClient(props: {
  today: string;
  goals: GoalReport[];
  checkIns: CheckIn[];
  alerts: SentAlert[];
  settings: CompanionSettings;
  reads: Record<string, Read[]>;
  focus: Focus;
  canStart: boolean;
  alertsReady: boolean;
}) {
  const { today, goals, checkIns, alerts, settings, reads, focus, canStart, alertsReady } = props;
  const router = useRouter();
  const [pending, start] = useTransition();
  const [notice, setNotice] = useState<{ ok: boolean; text: string } | null>(null);
  const [note, setNote] = useState("");
  const [noteGoal, setNoteGoal] = useState(focus?.goalId ?? "");

  const act = (p: Promise<ActionResult>, after?: () => void) =>
    start(async () => {
      const res = await p;
      setNotice(res.message ? { ok: res.ok, text: res.message } : null);
      if (res.ok) {
        after?.();
        router.refresh();
      }
    });

  const active = goals.filter((g) => g.health !== "done" && g.health !== "paused");
  const goalOptions = goals.filter((g) => g.health !== "done");
  const focusMilestone = focus?.milestoneId;

  const onCheckIn = (e: FormEvent) => {
    e.preventDefault();
    act(logCheckIn(note, noteGoal), () => setNote(""));
  };

  return (
    <div className="companion" aria-busy={pending}>
      {notice && (
        <p className={notice.ok ? "companion-notice" : "field-error"} role="status">
          {notice.text}
        </p>
      )}

      <section className="card companion-today">
        <div className="card-body">
          <p className="companion-eyebrow">Today · {fmt(today)}</p>
          {focus ? (
            <>
              <h2 className="companion-focus">{focus.text}</h2>
              <p className="muted small">
                For <a href={`#goal-${focus.goalId}`}>{focus.goalTitle}</a>
                {focus.due ? `, due ${fmt(focus.due)}` : ""}. Picked because it is the next step on your most urgent
                goal.
              </p>
              <div className="companion-actions">
                <button type="button" className="button" disabled={pending} onClick={() => act(blockTimeToday())}>
                  Block 45 min today
                </button>
                {focusMilestone && (
                  <button
                    type="button"
                    className="button button-secondary"
                    disabled={pending}
                    onClick={() => act(setMilestoneDone(focus.goalId, focusMilestone, true))}
                  >
                    Mark done
                  </button>
                )}
                {reads[focus.goalId]?.[0] && (
                  <Link className="button button-secondary" href={reads[focus.goalId][0].url}>
                    Read: {reads[focus.goalId][0].title.slice(0, 40)}
                    {reads[focus.goalId][0].title.length > 40 ? "…" : ""}
                  </Link>
                )}
              </div>
            </>
          ) : (
            <h2 className="companion-focus">Nothing planned yet. Add a milestone to a goal below.</h2>
          )}

          <form className="companion-checkin" onSubmit={onCheckIn}>
            <label className="grow">
              Check in: what did you do?
              <input
                value={note}
                maxLength={500}
                placeholder="e.g. Read the SAM docs and wrote the deploy script"
                onChange={(e) => setNote(e.target.value)}
              />
            </label>
            <label>
              Goal
              <select value={noteGoal} onChange={(e) => setNoteGoal(e.target.value)}>
                <option value="">General</option>
                {goalOptions.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.title.length > 36 ? `${g.title.slice(0, 36)}…` : g.title}
                  </option>
                ))}
              </select>
            </label>
            <button type="submit" className="button" disabled={pending || !note.trim()}>
              Log
            </button>
          </form>
        </div>
      </section>

      {canStart && (
        <section className="card companion-starter">
          <div className="card-body">
            <h2>Start with a suggested plan</h2>
            <p className="muted">
              I drafted four dated milestones for each open goal (pipeline running on its own, email backend live). Add
              them, then change anything that doesn&apos;t fit your weeks.
            </p>
            <button type="button" className="button" disabled={pending} onClick={() => act(applyStarterPlan())}>
              Add the starter plan
            </button>
          </div>
        </section>
      )}

      <section className="companion-goals" aria-label="Goals">
        <h2>Goals</h2>
        {active.length === 0 && <p className="muted empty">No open goals. Add one on the Roadmap tab.</p>}
        {goals.map((g) => (
          <GoalCard key={g.id} goal={g} today={today} reads={reads[g.id] ?? []} pending={pending} act={act} />
        ))}
      </section>

      <section className="card companion-alerts">
        <div className="card-body">
          <h2>Discord alerts</h2>
          {alertsReady ? (
            <p className="muted small">Connected. Alerts post to the Discord channel your webhook belongs to.</p>
          ) : (
            <p className="field-error small">
              Not connected yet. Add DISCORD_WEBHOOK_URL on Vercel (steps in the README, &ldquo;Roadmap
              companion&rdquo;), then redeploy.
            </p>
          )}
          <div className="companion-toggles">
            <label>
              <input
                type="checkbox"
                checked={settings.daily}
                onChange={(e) => act(saveSettings({ ...settings, daily: e.target.checked }))}
              />{" "}
              Morning nudge, about 7:30 AM IST
            </label>
            <label>
              <input
                type="checkbox"
                checked={settings.weekly}
                onChange={(e) => act(saveSettings({ ...settings, weekly: e.target.checked }))}
              />{" "}
              Weekly review, Sunday about 7:30 PM IST
            </label>
          </div>
          <div className="companion-actions">
            <button
              type="button"
              className="button button-secondary button-small"
              disabled={pending}
              onClick={() => act(sendNow("test"))}
            >
              Send a test
            </button>
            <button
              type="button"
              className="button button-secondary button-small"
              disabled={pending}
              onClick={() => act(sendNow("daily"))}
            >
              Send today&apos;s nudge now
            </button>
            <button
              type="button"
              className="button button-secondary button-small"
              disabled={pending}
              onClick={() => act(sendNow("weekly"))}
            >
              Send the weekly review now
            </button>
          </div>
          {alerts.length > 0 && (
            <details className="companion-history">
              <summary>Last {alerts.length} alerts</summary>
              <ul>
                {alerts.map((a) => (
                  <li key={a.at}>
                    <span className="muted small">
                      {when(a.at)} · {a.kind} ·{" "}
                      {a.error ? <span className="plan-over">{a.error}</span> : `sent to ${a.channels.join(", ")}`}
                    </span>
                    <pre>{a.text}</pre>
                  </li>
                ))}
              </ul>
            </details>
          )}
        </div>
      </section>

      {checkIns.length > 0 && (
        <section className="companion-log">
          <h2>Recent check-ins</h2>
          <ul className="card">
            {checkIns.map((c) => (
              <li key={c.id}>
                <span className="muted small">
                  {when(c.at)}
                  {c.goalId && goals.find((g) => g.id === c.goalId)
                    ? ` · ${goals.find((g) => g.id === c.goalId)!.title}`
                    : ""}
                </span>
                <span>{c.note}</span>
                <button
                  type="button"
                  className="icon-button"
                  aria-label="Delete check-in"
                  onClick={() => act(removeCheckIn(c.id))}
                >
                  ✕
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function GoalCard({
  goal: g,
  today,
  reads,
  pending,
  act,
}: {
  goal: GoalReport;
  today: string;
  reads: Read[];
  pending: boolean;
  act: (p: Promise<ActionResult>, after?: () => void) => void;
}) {
  const [title, setTitle] = useState("");
  const [due, setDue] = useState("");
  const closed = g.health === "done" || g.health === "paused";

  return (
    <article id={`goal-${g.id}`} className={`card companion-goal health-${g.health}`}>
      <div className="card-body">
        <div className="goal-head">
          <h3 className="goal-title">{g.title}</h3>
          <span className={`companion-health health-badge-${g.health}`}>{HEALTH_LABEL[g.health]}</span>
        </div>

        <div
          className="companion-pace"
          role="img"
          aria-label={`${g.actual}% done, ${g.expected}% expected by today`}
          title={`${g.actual}% done, ${g.expected}% expected by today`}
        >
          <span className="companion-pace-fill" style={{ width: `${g.actual}%` }} />
          {!closed && <span className="companion-pace-mark" style={{ left: `${g.expected}%` }} />}
        </div>
        <p className="companion-meta small">
          <span>
            <strong>{g.actual}%</strong> done
          </span>
          {!closed && (
            <>
              <span>{g.expected}% expected by today</span>
              <span>
                {g.daysLeft >= 0 ? `${g.daysLeft} days to ${fmt(g.targetDate)}` : `target was ${fmt(g.targetDate)}`}
              </span>
            </>
          )}
          {g.lastActivity && <span>last progress {when(g.lastActivity)}</span>}
        </p>
        {g.reasons.length > 0 && <p className="companion-reasons small">{g.reasons.join(" · ")}</p>}

        {!closed && (
          <label className="companion-target small">
            Target date{" "}
            <input
              type="date"
              defaultValue={g.targetDate}
              onBlur={(e) => e.target.value !== g.targetDate && act(setTargetDate(g.id, e.target.value))}
            />
          </label>
        )}

        {g.milestones.length > 0 && (
          <ul className="companion-milestones">
            {g.milestones.map((m) => {
              const late = !m.done && m.due && m.due < today;
              return (
                <li key={m.id} className={m.done ? "is-done" : undefined}>
                  <input
                    type="checkbox"
                    checked={m.done}
                    disabled={pending}
                    aria-label={m.done ? `Mark "${m.title}" as not done` : `Mark "${m.title}" as done`}
                    onChange={(e) => act(setMilestoneDone(g.id, m.id, e.target.checked))}
                  />
                  <span className="companion-ms-title">{m.title}</span>
                  {m.due && (
                    <span className={late ? "todo-due todo-overdue" : "todo-due"}>
                      {late ? `Overdue · ${fmt(m.due)}` : fmt(m.due)}
                    </span>
                  )}
                  {!m.done && (
                    <button
                      type="button"
                      className="icon-button"
                      title="Add to todos"
                      aria-label={`Add "${m.title}" to todos`}
                      onClick={() => act(milestoneToTodo(g.id, m.title, m.due ?? ""))}
                    >
                      ＋
                    </button>
                  )}
                  <button
                    type="button"
                    className="icon-button"
                    aria-label={`Delete "${m.title}"`}
                    onClick={() => act(deleteMilestone(g.id, m.id))}
                  >
                    ✕
                  </button>
                </li>
              );
            })}
          </ul>
        )}

        {!closed && (
          <form
            className="companion-add"
            onSubmit={(e) => {
              e.preventDefault();
              act(addMilestone(g.id, title, due), () => {
                setTitle("");
                setDue("");
              });
            }}
          >
            <input
              value={title}
              maxLength={160}
              placeholder="Next milestone"
              aria-label="New milestone"
              onChange={(e) => setTitle(e.target.value)}
            />
            <input type="date" value={due} aria-label="Due date" onChange={(e) => setDue(e.target.value)} />
            <button type="submit" className="button button-small" disabled={pending || !title.trim()}>
              Add
            </button>
          </form>
        )}

        {!closed && reads.length > 0 && (
          <div className="companion-reads small">
            <span className="muted">Daily Dose reads that help:</span>
            <ul>
              {reads.map((r) => (
                <li key={r.url}>
                  <Link href={r.url}>{r.title}</Link> <span className="muted">({r.why.join(", ")})</span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </article>
  );
}
