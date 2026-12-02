"use client";

import Link from "next/link";
import { useState, useTransition, type FormEvent } from "react";
import { googleCalendarLink } from "@/lib/calendar";
import type { Block, BlockKind, Candidate, DayPlan, PlanSettings } from "@/lib/dayplan";
import { formatDate } from "@/lib/format";
import {
  acceptBlocks,
  addBlock,
  addGoal,
  blockItem,
  carryOverGoals,
  deleteBlock,
  deleteGoal,
  editBlock,
  moveBlockToTomorrow,
  setBlockDone,
  setGoalDone,
  suggestNow,
  updateSettings,
  type BlockInput,
  type PlanResult,
} from "./actions";

type WeekDay = { date: string; minutes: number; blocks: number; done: number };

const KINDS: { value: BlockKind; label: string }[] = [
  { value: "learn", label: "Learn" },
  { value: "read", label: "Read" },
  { value: "build", label: "Build" },
  { value: "other", label: "Other" },
];
const DURATIONS = [15, 30, 45, 60, 90, 120, 180];
const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

const shift = (date: string, n: number) =>
  new Date(Date.parse(`${date}T00:00:00Z`) + n * 86400_000).toISOString().slice(0, 10);
const mins = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));
const hhmm = (m: number) => `${String(Math.floor(m / 60) % 24).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
/** "19:30" → "7:30 pm" */
const clock = (t: string) => {
  const m = mins(t);
  const h = Math.floor(m / 60) % 24;
  return `${h % 12 || 12}:${String(m % 60).padStart(2, "0")} ${h < 12 ? "am" : "pm"}`;
};
const duration = (m: number) =>
  m < 60 ? `${m} min` : m % 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${m / 60} h`;
/** Compact duration for the week strip: "45m", "1h", "1h15". */
const short = (m: number) =>
  m < 60 ? `${m}m` : `${Math.floor(m / 60)}h${m % 60 ? String(m % 60).padStart(2, "0") : ""}`;
const dayLabel = (date: string, today: string) =>
  date === today
    ? "Today"
    : date === shift(today, 1)
      ? "Tomorrow"
      : date === shift(today, -1)
        ? "Yesterday"
        : formatDate(date, { weekday: "short", year: undefined });

/** Current IST time rounded up to the next quarter hour, for the "block time" form. */
function nextQuarterIst() {
  const now = new Date(Date.now() + 330 * 60_000);
  const m = now.getUTCHours() * 60 + now.getUTCMinutes();
  return hhmm(Math.min(23 * 60 + 45, Math.ceil((m + 1) / 15) * 15));
}

export default function TodayPlanner(props: {
  today: string;
  initial: DayPlan;
  settings: PlanSettings;
  week: WeekDay[];
  openYesterday: number;
  candidates: Candidate[];
  feedUrl: string | null;
}) {
  const { today, feedUrl } = props;
  const [plan, setPlan] = useState(props.initial);
  const [settings, setSettings] = useState(props.settings);
  const [candidates, setCandidates] = useState(props.candidates);
  const [openYesterday, setOpenYesterday] = useState(props.openYesterday);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [editing, setEditing] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const date = plan.date;

  const apply = (p: Promise<PlanResult>, after?: (r: PlanResult) => void) =>
    start(async () => {
      const res = await p;
      if (res.ok) {
        if (res.plan) setPlan(res.plan);
        if (res.settings) setSettings(res.settings);
        setError("");
        setNotice(res.message ?? "");
        after?.(res);
      } else {
        setNotice("");
        setError(res.message ?? "Couldn't save.");
      }
    });

  const work = plan.blocks.filter((b) => b.kind !== "other");
  const planned = work.reduce((n, b) => n + b.minutes, 0);
  const doneMin = work.filter((b) => b.done).reduce((n, b) => n + b.minutes, 0);
  const suggested = plan.blocks.filter((b) => b.suggested);
  const budget = settings.budgetMinutes;
  const isPast = date < today;
  const week = props.week.map((d) =>
    d.date === date
      ? { ...d, minutes: planned, blocks: plan.blocks.length, done: plan.blocks.filter((b) => b.done).length }
      : d,
  );

  return (
    <>
      <nav className="plan-daynav" aria-label="Choose a day">
        <Link className="button button-secondary button-small" href={`/admin/today?date=${shift(date, -1)}`}>
          ← Previous
        </Link>
        <h2>
          {dayLabel(date, today)}
          {dayLabel(date, today) !== formatDate(date, { weekday: "short", year: undefined }) && (
            <span className="muted"> · {formatDate(date, { weekday: "short", year: undefined })}</span>
          )}
        </h2>
        <span className="plan-daynav-end">
          {date !== today && (
            <Link className="button button-secondary button-small" href="/admin/today">
              Today
            </Link>
          )}
          <Link className="button button-secondary button-small" href={`/admin/today?date=${shift(date, 1)}`}>
            Next →
          </Link>
        </span>
      </nav>

      <div className="plan-budget card" aria-busy={pending}>
        <div className="card-body">
          <div className="plan-budget-head">
            <span>
              <strong>{duration(planned)}</strong> planned of a {duration(budget)} budget
              {doneMin > 0 && <> · {duration(doneMin)} done</>}
            </span>
            {planned > budget && <span className="plan-over">Over budget by {duration(planned - budget)}</span>}
          </div>
          <div
            className="plan-meter"
            role="meter"
            aria-label="Time budget used"
            aria-valuemin={0}
            aria-valuemax={budget}
            aria-valuenow={planned}
          >
            <span
              className="plan-meter-done"
              style={{ width: `${Math.min(100, (doneMin / Math.max(budget, 1)) * 100)}%` }}
            />
            <span
              className="plan-meter-planned"
              style={{ width: `${Math.min(100, ((planned - doneMin) / Math.max(budget, 1)) * 100)}%` }}
            />
          </div>
        </div>
      </div>

      {error && <p className="field-error">{error}</p>}
      {notice && <p className="plan-notice">{notice}</p>}

      <section className="plan-section">
        <div className="plan-section-head">
          <h2>Goals for the day</h2>
          {openYesterday > 0 && plan.goals.length === 0 && (
            <button
              type="button"
              className="button button-secondary button-small"
              disabled={pending}
              onClick={() => apply(carryOverGoals(date), () => setOpenYesterday(0))}
            >
              Carry over {openYesterday} unfinished from yesterday
            </button>
          )}
        </div>
        <GoalForm disabled={pending} onAdd={(text, reset) => apply(addGoal(date, text), reset)} />
        {plan.goals.length > 0 && (
          <ul className="card todo-list">
            {plan.goals.map((g) => (
              <li key={g.id} className={g.done ? "todo todo-done" : "todo"}>
                <input
                  type="checkbox"
                  checked={g.done}
                  aria-label={g.done ? `Mark "${g.text}" as not done` : `Mark "${g.text}" as done`}
                  onChange={(e) => apply(setGoalDone(date, g.id, e.target.checked))}
                />
                <div className="todo-body">
                  <span className="todo-text">{g.text}</span>
                </div>
                <div className="todo-actions">
                  <button
                    type="button"
                    className="icon-button"
                    aria-label={`Delete goal "${g.text}"`}
                    onClick={() => apply(deleteGoal(date, g.id))}
                  >
                    ✕
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="plan-section">
        <div className="plan-section-head">
          <h2>Time blocks</h2>
          <span className="plan-section-actions">
            {suggested.length > 0 && (
              <button
                type="button"
                className="button button-small"
                disabled={pending}
                onClick={() =>
                  apply(
                    acceptBlocks(
                      date,
                      suggested.map((b) => b.id),
                    ),
                  )
                }
              >
                Accept {suggested.length} suggested
              </button>
            )}
            {!isPast && (
              <button
                type="button"
                className="button button-secondary button-small"
                disabled={pending}
                onClick={() => apply(suggestNow(date))}
              >
                Suggest from new items
              </button>
            )}
          </span>
        </div>

        {plan.blocks.length === 0 ? (
          <p className="muted empty">No time blocked yet. Block time below, or let the planner suggest some.</p>
        ) : (
          <ol className="plan-blocks" aria-busy={pending}>
            {plan.blocks.map((b) =>
              editing === b.id ? (
                <li key={b.id} className="plan-block card">
                  <BlockForm
                    initial={b}
                    submitLabel="Save"
                    disabled={pending}
                    onCancel={() => setEditing(null)}
                    onSubmit={(input) => apply(editBlock(date, b.id, input), () => setEditing(null))}
                  />
                </li>
              ) : (
                <BlockRow
                  key={b.id}
                  b={b}
                  pending={pending}
                  onDone={(done) => apply(setBlockDone(date, b.id, done))}
                  onAccept={() => apply(acceptBlocks(date, [b.id]))}
                  onEdit={() => setEditing(b.id)}
                  onTomorrow={() => apply(moveBlockToTomorrow(date, b.id))}
                  onDelete={() => apply(deleteBlock(date, b.id))}
                />
              ),
            )}
          </ol>
        )}

        <details className="card plan-add" open={plan.blocks.length === 0}>
          <summary>Block time to learn something</summary>
          <BlockForm
            initial={{ start: date === today ? nextQuarterIst() : settings.windowStart, minutes: 45, kind: "learn" }}
            submitLabel="Block time"
            disabled={pending}
            onSubmit={(input, reset) => apply(addBlock(date, input), reset)}
          />
        </details>
      </section>

      {candidates.length > 0 && (
        <section className="plan-section">
          <div className="plan-section-head">
            <h2>Worth your attention</h2>
            <span className="muted small">New items, ranked by your roadmap and todos</span>
          </div>
          <ul className="card plan-candidates">
            {candidates.map((c) => (
              <li key={c.url}>
                <div>
                  <a href={c.url} target={c.url.startsWith("/") ? undefined : "_blank"} rel="noreferrer">
                    {c.title}
                  </a>
                  <span className="muted small">
                    {c.source} · {c.reasons.join("; ")}
                  </span>
                </div>
                <button
                  type="button"
                  className="button button-secondary button-small"
                  disabled={pending}
                  onClick={() =>
                    apply(
                      blockItem(date, {
                        title: c.title,
                        url: c.url,
                        minutes: c.minutes,
                        note: `${c.source}. Why: ${c.reasons.join("; ")}.`,
                      }),
                      () => setCandidates((cs) => cs.filter((x) => x.url !== c.url)),
                    )
                  }
                >
                  Block {c.minutes} min
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="plan-section">
        <h2>Next 7 days</h2>
        <ol className="plan-week">
          {week.map((d) => (
            <li key={d.date} className={d.date === date ? "current" : undefined}>
              <Link href={d.date === today ? "/admin/today" : `/admin/today?date=${d.date}`}>
                <span className="plan-week-day">
                  {d.date === today
                    ? "Today"
                    : formatDate(d.date, { weekday: "short", month: undefined, day: undefined, year: undefined })}
                  {d.date !== today && <span className="muted"> {Number(d.date.slice(8))}</span>}
                </span>
                <span className="plan-week-bar" aria-hidden="true">
                  <span style={{ height: `${Math.min(100, (d.minutes / Math.max(budget, 1)) * 100)}%` }} />
                </span>
                <span className="small">{d.minutes ? short(d.minutes) : "Free"}</span>
              </Link>
            </li>
          ))}
        </ol>
      </section>

      <section className="plan-section">
        <details className="card plan-add">
          <summary>Budget and planning window</summary>
          <SettingsForm
            settings={settings}
            disabled={pending}
            onSave={(s) => apply(updateSettings(s), () => setNotice("Saved. New suggestions will use these settings."))}
          />
        </details>
        <details className="card plan-add">
          <summary>Show the blocks in Google Calendar</summary>
          <div className="card-body plan-calendar">
            {feedUrl ? (
              <>
                <p>
                  In Google Calendar, open <strong>Other calendars → + → From URL</strong> and paste this private link.
                  Google refreshes it every few hours; suggestions show as tentative.
                </p>
                <input
                  readOnly
                  value={feedUrl}
                  onFocus={(e) => e.currentTarget.select()}
                  aria-label="Calendar feed link"
                />
                <p className="muted small">Keep the link to yourself: anyone with it can see your blocks.</p>
              </>
            ) : (
              <p className="muted">
                Set <code>CALENDAR_FEED_TOKEN</code> in Vercel (a random string of 16+ characters) to get a private
                calendar link. Until then, use the 📅 button on a block to add it to Google Calendar one at a time.
              </p>
            )}
          </div>
        </details>
      </section>
    </>
  );
}

function BlockRow(props: {
  b: Block;
  pending: boolean;
  onDone: (done: boolean) => void;
  onAccept: () => void;
  onEdit: () => void;
  onTomorrow: () => void;
  onDelete: () => void;
}) {
  const { b, pending } = props;
  const cls = ["plan-block", "card", `plan-kind-${b.kind}`, b.suggested && "plan-suggested", b.done && "plan-done"]
    .filter(Boolean)
    .join(" ");
  return (
    <li className={cls}>
      <div className="plan-time">
        <strong>{clock(b.start)}</strong>
        <span className="muted small">{duration(b.minutes)}</span>
      </div>
      <input
        type="checkbox"
        checked={!!b.done}
        aria-label={b.done ? `Mark "${b.title}" as not done` : `Mark "${b.title}" as done`}
        onChange={(e) => props.onDone(e.target.checked)}
      />
      <div className="plan-block-body">
        <span className="plan-block-title">
          {b.url ? (
            <a href={b.url} target={b.url.startsWith("/") ? undefined : "_blank"} rel="noreferrer">
              {b.title}
            </a>
          ) : (
            b.title
          )}
        </span>
        <span className="plan-block-meta">
          <span className="plan-kind">{KINDS.find((k) => k.value === b.kind)?.label}</span>
          {b.suggested && <span className="plan-tag">Suggested</span>}
          {b.note && <span className="muted">{b.note}</span>}
        </span>
      </div>
      <div className="todo-actions">
        {b.suggested && (
          <button type="button" className="button button-small" disabled={pending} onClick={props.onAccept}>
            Accept
          </button>
        )}
        <a
          className="icon-button"
          href={googleCalendarLink(b)}
          target="_blank"
          rel="noreferrer"
          aria-label="Add to Google Calendar"
          title="Add to Google Calendar"
        >
          📅
        </a>
        <button type="button" className="icon-button" aria-label="Edit" title="Edit" onClick={props.onEdit}>
          ✎
        </button>
        <button
          type="button"
          className="icon-button"
          aria-label="Move to tomorrow"
          title="Move to tomorrow"
          disabled={pending}
          onClick={props.onTomorrow}
        >
          ⤼
        </button>
        <button
          type="button"
          className="icon-button"
          aria-label={b.suggested ? "Dismiss suggestion" : "Delete"}
          title={b.suggested ? "Dismiss" : "Delete"}
          disabled={pending}
          onClick={props.onDelete}
        >
          ✕
        </button>
      </div>
    </li>
  );
}

function GoalForm({ disabled, onAdd }: { disabled: boolean; onAdd: (text: string, reset: () => void) => void }) {
  const [text, setText] = useState("");
  return (
    <form
      className="plan-goal-form"
      onSubmit={(e) => {
        e.preventDefault();
        if (text.trim()) onAdd(text, () => setText(""));
      }}
    >
      <input
        value={text}
        maxLength={200}
        placeholder="e.g. Finish the evals section of the agents post"
        aria-label="New goal for the day"
        onChange={(e) => setText(e.target.value)}
      />
      <button type="submit" className="button" disabled={disabled || !text.trim()}>
        Add goal
      </button>
    </form>
  );
}

function BlockForm(props: {
  initial: Partial<Block>;
  submitLabel: string;
  disabled: boolean;
  onSubmit: (input: BlockInput, reset: () => void) => void;
  onCancel?: () => void;
}) {
  const { initial } = props;
  const [title, setTitle] = useState(initial.title ?? "");
  const [startAt, setStartAt] = useState(initial.start ?? "07:00");
  const [minutes, setMinutes] = useState(initial.minutes ?? 45);
  const [kind, setKind] = useState<string>(initial.kind ?? "learn");
  const [note, setNote] = useState(initial.note ?? "");
  const durations = DURATIONS.includes(minutes) ? DURATIONS : [...DURATIONS, minutes].sort((a, b) => a - b);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    props.onSubmit({ title, start: startAt, minutes, kind, note, url: initial.url }, () => {
      setTitle("");
      setNote("");
    });
  };

  return (
    <form className="card-body admin-form plan-block-form" onSubmit={submit}>
      <div className="admin-form-row">
        <label className="grow">
          What for
          <input
            value={title}
            maxLength={160}
            placeholder="e.g. Learn LangGraph checkpointers"
            onChange={(e) => setTitle(e.target.value)}
            autoFocus={!!props.onCancel}
          />
        </label>
      </div>
      <div className="admin-form-row">
        <label>
          Starts
          <input type="time" step={300} value={startAt} onChange={(e) => setStartAt(e.target.value)} />
        </label>
        <label>
          For
          <select value={minutes} onChange={(e) => setMinutes(Number(e.target.value))}>
            {durations.map((m) => (
              <option key={m} value={m}>
                {duration(m)}
              </option>
            ))}
          </select>
        </label>
        <label>
          Kind
          <select value={kind} onChange={(e) => setKind(e.target.value)}>
            {KINDS.map((k) => (
              <option key={k.value} value={k.value}>
                {k.label}
              </option>
            ))}
          </select>
        </label>
        <span className="muted small plan-ends">
          Ends {clock(hhmm(Math.min(mins(startAt || "00:00") + minutes, 1439)))}
        </span>
      </div>
      <div className="admin-form-row">
        <label className="grow">
          Note (optional)
          <input
            value={note}
            maxLength={500}
            placeholder="Link, chapter, or what done looks like"
            onChange={(e) => setNote(e.target.value)}
          />
        </label>
      </div>
      <div className="plan-form-actions">
        <button type="submit" className="button" disabled={props.disabled || !title.trim() || !startAt}>
          {props.submitLabel}
        </button>
        {props.onCancel && (
          <button type="button" className="button button-secondary" onClick={props.onCancel}>
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}

function SettingsForm(props: { settings: PlanSettings; disabled: boolean; onSave: (s: PlanSettings) => void }) {
  const [s, setS] = useState(props.settings);
  return (
    <form
      className="card-body admin-form"
      onSubmit={(e) => {
        e.preventDefault();
        props.onSave(s);
      }}
    >
      <p className="muted small">
        The planner fills this much time per day with suggestions, inside this window. Blocks you add yourself can go
        anywhere and still count toward the budget.
      </p>
      <div className="admin-form-row">
        <label>
          Daily learning budget
          <select value={s.budgetMinutes} onChange={(e) => setS({ ...s, budgetMinutes: Number(e.target.value) })}>
            {[0, 30, 45, 60, 90, 120, 150, 180, 240].map((m) => (
              <option key={m} value={m}>
                {m ? duration(m) : "Off"}
              </option>
            ))}
          </select>
        </label>
        <label>
          From
          <input
            type="time"
            step={900}
            value={s.windowStart}
            onChange={(e) => setS({ ...s, windowStart: e.target.value })}
          />
        </label>
        <label>
          To
          <input
            type="time"
            step={900}
            value={s.windowEnd}
            onChange={(e) => setS({ ...s, windowEnd: e.target.value })}
          />
        </label>
      </div>
      <fieldset className="plan-days">
        <legend>Plan on</legend>
        {WEEKDAYS.map((d, i) => (
          <label key={d}>
            <input
              type="checkbox"
              checked={s.days.includes(i)}
              onChange={(e) =>
                setS({ ...s, days: e.target.checked ? [...s.days, i].sort() : s.days.filter((x) => x !== i) })
              }
            />
            {d}
          </label>
        ))}
      </fieldset>
      <div className="plan-form-actions">
        <button type="submit" className="button" disabled={props.disabled}>
          Save settings
        </button>
      </div>
    </form>
  );
}
