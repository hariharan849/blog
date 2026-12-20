"use client";

import { useEffect, useMemo, useRef, useState, useTransition, type FormEvent } from "react";
import { STATUS_LABEL, STATUSES, type Goal, type GoalStatus } from "@/lib/roadmapTypes";
import { githubLabel, PROOF_KIND_LABEL, PROOF_KINDS, type ProofEntry, type ProofKind } from "@/lib/roadmapLogTypes";
import type { TrackReview } from "@/lib/review";
import { addProof, deleteProof, publishReview, type ReviewResult } from "./actions";

const MAX_SIDE = 1600;

/** Shrinks a screenshot in the browser (longest side 1600px, WebP) so uploads stay small. */
async function shrink(file: File): Promise<File> {
  if (!file.type.startsWith("image/")) return file;
  const bitmap = await createImageBitmap(file).catch(() => null);
  if (!bitmap) return file;
  const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/webp", 0.85));
  if (!blob || blob.type !== "image/webp") return file;
  return new File([blob], file.name.replace(/\.\w+$/, "") + ".webp", { type: "image/webp" });
}

const weekLabel = (d: string) =>
  new Date(`${d}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

function Status({ result }: { result: ReviewResult | null }) {
  if (!result) return null;
  return <span className={result.ok ? "success" : "field-error"}>{result.message}</span>;
}

export default function ReviewClient({
  goals,
  initialEntries,
  today,
  weeks,
  canSave,
}: {
  goals: Goal[];
  initialEntries: ProofEntry[];
  today: string;
  weeks: string[];
  canSave: boolean;
}) {
  const [entries, setEntries] = useState(initialEntries);
  const goalTitle = (id: string) => goals.find((g) => g.id === id)?.title ?? id;

  // ---------- Log proof ----------
  const open = goals.filter((g) => g.status !== "done");
  const [kind, setKind] = useState<ProofKind>("screenshot");
  const [goalId, setGoalId] = useState(open[0]?.id ?? goals[0]?.id ?? "");
  const [image, setImage] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [proofResult, setProofResult] = useState<ReviewResult | null>(null);
  const [adding, startAdd] = useTransition();
  const formRef = useRef<HTMLFormElement>(null);

  const pick = async (file: File | null | undefined) => {
    if (!file) return;
    const small = await shrink(file);
    setImage(small);
    setKind("screenshot");
    setPreview((old) => {
      if (old) URL.revokeObjectURL(old);
      return URL.createObjectURL(small);
    });
  };

  // Paste a screenshot straight from the clipboard anywhere on the page.
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const file = [...(e.clipboardData?.files ?? [])].find((f) => f.type.startsWith("image/"));
      if (file) {
        e.preventDefault();
        void pick(file);
      }
    };
    window.addEventListener("paste", onPaste);
    return () => window.removeEventListener("paste", onPaste);
  }, []);

  const submitProof = (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    form.set("kind", kind);
    if (kind === "screenshot" && image) form.set("image", image);
    else form.delete("image");
    setProofResult(null);
    startAdd(async () => {
      const r = await addProof(form);
      setProofResult(r);
      if (r.ok && r.entries) {
        setEntries(r.entries);
        formRef.current?.reset();
        setImage(null);
        setPreview("");
      }
    });
  };

  const remove = (id: string) => {
    if (!window.confirm("Remove this from the public proof log?")) return;
    startAdd(async () => {
      const r = await deleteProof(id);
      setProofResult(r);
      if (r.ok && r.entries) setEntries(r.entries);
    });
  };

  // ---------- Weekly review ----------
  const [week, setWeek] = useState(weeks[0]);
  const weekStart = useMemo(
    () => new Date(Date.parse(`${week}T00:00:00Z`) - 6 * 86400_000).toISOString().slice(0, 10),
    [week],
  );
  const weekProof = entries.filter((e) => e.date >= weekStart && e.date <= week);
  const blank = (): Record<string, TrackReview> =>
    Object.fromEntries(
      goals.map((g) => [g.id, { goalId: g.id, progress: g.progress, status: g.status, did: "", blocked: "" }]),
    );
  const [tracks, setTracks] = useState<Record<string, TrackReview>>(blank);
  const [learned, setLearned] = useState("");
  const [next, setNext] = useState("");
  const [reviewResult, setReviewResult] = useState<ReviewResult | null>(null);
  const [publishing, startPublish] = useTransition();
  const storageKey = `roadmap-review:${week}`;
  const loaded = useRef("");

  // Keep an unpublished review in this browser, per week, so a reload doesn't lose it.
  useEffect(() => {
    loaded.current = "";
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) ?? "null");
      setTracks({ ...blank(), ...(saved?.tracks ?? {}) });
      setLearned(saved?.learned ?? "");
      setNext(saved?.next ?? "");
    } catch {
      setTracks(blank());
    }
    loaded.current = storageKey;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [storageKey]);
  useEffect(() => {
    if (loaded.current !== storageKey) return;
    localStorage.setItem(storageKey, JSON.stringify({ tracks, learned, next }));
  }, [storageKey, tracks, learned, next]);

  const editTrack = (id: string, patch: Partial<TrackReview>) => {
    setTracks((all) => ({ ...all, [id]: { ...all[id], ...patch } }));
    setReviewResult(null);
  };

  const publish = () => {
    setReviewResult(null);
    startPublish(async () => {
      const r = await publishReview({ weekEnding: week, tracks: Object.values(tracks), learned, next });
      setReviewResult(r);
      if (r.ok) localStorage.removeItem(storageKey);
    });
  };

  return (
    <>
      <section className="section rv" aria-labelledby="rv-proof">
        <h2 id="rv-proof">Log proof</h2>
        <form ref={formRef} className="editor-item rv-form" onSubmit={submitProof}>
          <div className="rv-kinds" role="radiogroup" aria-label="Type of proof">
            {PROOF_KINDS.map((k) => (
              <button
                key={k}
                type="button"
                role="radio"
                aria-checked={kind === k}
                className={kind === k ? "rv-kind active" : "rv-kind"}
                onClick={() => setKind(k)}
              >
                {PROOF_KIND_LABEL[k]}
              </button>
            ))}
          </div>
          <div className="editor-grid">
            <label className="span-all">
              Goal
              <select name="goalId" value={goalId} onChange={(e) => setGoalId(e.target.value)}>
                {goals.map((g) => (
                  <option key={g.id} value={g.id}>
                    {g.title} ({STATUS_LABEL[g.status].toLowerCase()})
                  </option>
                ))}
              </select>
            </label>
            <label className="span-all">
              Title
              <input name="title" required maxLength={140} placeholder="What does this show?" />
            </label>
            {(kind === "github" || kind === "link") && (
              <label className="span-all">
                {kind === "github" ? "GitHub link (repo, PR or commit)" : "Link"}
                <input
                  name="url"
                  type="url"
                  required
                  placeholder={kind === "github" ? "https://github.com/you/repo/pull/12" : "https://"}
                />
              </label>
            )}
            {kind === "screenshot" && (
              <div className="span-all rv-drop">
                <label>
                  Screenshot
                  <input
                    name="image"
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    onChange={(e) => void pick(e.target.files?.[0])}
                  />
                </label>
                <p className="small muted">Or paste one from the clipboard. It&apos;s resized to 1600px before upload.</p>
                {preview && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={preview} alt="Screenshot to upload" className="rv-preview" />
                )}
              </div>
            )}
            <label>
              Date
              <input name="date" type="date" defaultValue={today} max={today} required />
            </label>
            <label className="span-all">
              Note (optional)
              <textarea name="note" rows={2} maxLength={1000} placeholder="One line of context" />
            </label>
          </div>
          <div className="editor-bar">
            <span className="grow small muted" role="status">
              <Status result={proofResult} />
            </span>
            <button type="submit" className="button" disabled={!canSave || adding}>
              {adding ? "Saving…" : "Add to the log"}
            </button>
          </div>
        </form>

        {entries.length > 0 && (
          <ul className="rv-log">
            {entries.slice(0, 20).map((e) => {
              const gh = e.kind === "github" && e.url ? githubLabel(e.url) : null;
              return (
                <li key={e.id}>
                  <span className="rv-log-kind">{PROOF_KIND_LABEL[e.kind]}</span>
                  <div className="grow">
                    <p className="rv-log-title">
                      {e.url ? (
                        <a href={e.url} target="_blank" rel="noopener noreferrer">
                          {e.title}
                        </a>
                      ) : (
                        e.title
                      )}
                    </p>
                    <p className="small muted">
                      {e.date} · {goalTitle(e.goalId)}
                      {gh ? ` · ${gh.repo}, ${gh.what}` : ""}
                    </p>
                  </div>
                  <button
                    type="button"
                    className="button button-danger button-small"
                    onClick={() => remove(e.id)}
                    disabled={!canSave || adding}
                  >
                    Remove
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </section>

      <section className="section rv" aria-labelledby="rv-review">
        <h2 id="rv-review">Weekly review</h2>
        <p className="muted">
          Move each goal&apos;s progress, say what moved and what&apos;s in the way. Publishing updates the roadmap and
          writes this week&apos;s progress update with the proof you logged. Saved in this browser until you publish.
        </p>
        <div className="rv-week" role="radiogroup" aria-label="Week">
          {weeks.map((w, i) => (
            <button
              key={w}
              type="button"
              role="radio"
              aria-checked={week === w}
              className={week === w ? "rv-kind active" : "rv-kind"}
              onClick={() => setWeek(w)}
            >
              {i === 0 ? "This week" : "Last week"} (to {weekLabel(w)})
            </button>
          ))}
        </div>

        <ol className="editor-list">
          {/* Goals that were already done stay as they are and aren't listed. */}
          {open.map((g) => {
            const t = tracks[g.id];
            if (!t) return null;
            const proof = weekProof.filter((e) => e.goalId === g.id);
            const delta = t.progress - g.progress;
            return (
              <li key={g.id} className="editor-item rv-track">
                <div className="rv-track-head">
                  <h3>{g.title}</h3>
                  <span className="small muted">
                    {g.quarter} · was {g.progress}%
                  </span>
                </div>
                <div className="rv-progress">
                  <input
                    type="range"
                    min={0}
                    max={100}
                    step={5}
                    value={t.progress}
                    aria-label={`${g.title} progress`}
                    onChange={(e) => editTrack(g.id, { progress: Number(e.target.value) })}
                  />
                  <span className="rv-progress-num">
                    {t.progress}%{delta !== 0 && <em>{delta > 0 ? ` +${delta}` : ` ${delta}`}</em>}
                  </span>
                  <select
                    value={t.status}
                    aria-label={`${g.title} status`}
                    onChange={(e) => editTrack(g.id, { status: e.target.value as GoalStatus })}
                  >
                    {STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {STATUS_LABEL[s]}
                      </option>
                    ))}
                  </select>
                </div>
                {proof.length > 0 && (
                  <p className="small muted">
                    Proof this week: {proof.map((p) => p.title).join(" · ")}
                  </p>
                )}
                <label>
                  What moved (one per line)
                  <textarea rows={2} value={t.did} onChange={(e) => editTrack(g.id, { did: e.target.value })} />
                </label>
                <label>
                  Blocked by
                  <input value={t.blocked} onChange={(e) => editTrack(g.id, { blocked: e.target.value })} />
                </label>
              </li>
            );
          })}
        </ol>

        <div className="editor-item">
          <label>
            What I learned (one per line)
            <textarea rows={3} value={learned} onChange={(e) => setLearned(e.target.value)} />
          </label>
          <label>
            Next week (one per line)
            <textarea rows={3} value={next} onChange={(e) => setNext(e.target.value)} />
          </label>
        </div>

        <div className="editor-bar">
          <span className="grow small muted" role="status">
            <Status result={reviewResult} />
          </span>
          <button type="button" className="button" onClick={publish} disabled={!canSave || publishing}>
            {publishing ? "Publishing…" : "Publish review"}
          </button>
        </div>
      </section>
    </>
  );
}
