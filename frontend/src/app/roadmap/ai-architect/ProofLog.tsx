"use client";

import { useEffect, useRef, useState } from "react";
import { githubLabel, PROOF_KIND_LABEL, type ProofEntry } from "@/lib/roadmapLogTypes";

type TrackRef = { id: string; name: string };

const fmt = (d: string) =>
  new Date(`${d}T00:00:00Z`).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

const PAGE = 9;

/**
 * The public proof log: screenshots, GitHub links, links and notes, filterable by
 * track. A link to #log-<track id> anywhere on the page opens the log on that track.
 */
export default function ProofLog({ entries, tracks }: { entries: ProofEntry[]; tracks: TrackRef[] }) {
  const [track, setTrack] = useState("all");
  const [shown, setShown] = useState(PAGE);
  const [zoom, setZoom] = useState<ProofEntry | null>(null);
  const section = useRef<HTMLElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const name = (id: string) => tracks.find((t) => t.id === id)?.name ?? id;

  useEffect(() => {
    const fromHash = () => {
      const m = window.location.hash.match(/^#log-([\w-]+)$/);
      if (!m || !tracks.some((t) => t.id === m[1])) return;
      setTrack(m[1]);
      setShown(PAGE);
      section.current?.scrollIntoView({ behavior: "smooth", block: "start" });
    };
    fromHash();
    window.addEventListener("hashchange", fromHash);
    return () => window.removeEventListener("hashchange", fromHash);
  }, [tracks]);

  useEffect(() => {
    if (zoom) dialog.current?.showModal();
    else dialog.current?.close();
  }, [zoom]);

  const filtered = track === "all" ? entries : entries.filter((e) => e.goalId === track);
  const count = (id: string) => entries.filter((e) => e.goalId === id).length;

  return (
    <section id="log" ref={section} className="ar-log" aria-labelledby="ar-log-title">
      <div className="ar-log-head">
        <div>
          <h2 id="ar-log-title" className="ar-section-title">
            Proof log
          </h2>
          <p className="ar-section-lead">
            Screenshots, code and notes from working through each track, newest first. Weekly reviews are in the{" "}
            <a href="/progress">progress updates</a>.
          </p>
        </div>
        <p className="ar-log-total num">
          {entries.length} <span>{entries.length === 1 ? "entry" : "entries"}</span>
        </p>
      </div>

      <div className="ar-filter" role="group" aria-label="Filter by track">
        {[{ id: "all", name: "All" }, ...tracks].map((t) => (
          <button
            key={t.id}
            type="button"
            aria-pressed={track === t.id}
            onClick={() => {
              setTrack(t.id);
              setShown(PAGE);
            }}
          >
            {t.name} <span className="num">{t.id === "all" ? entries.length : count(t.id)}</span>
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <p className="ar-log-empty">
          Nothing logged {track === "all" ? "yet" : "for this track yet"}. Screenshots, GitHub links and notes show up
          here as I work through the plan.
        </p>
      ) : (
        <ul className="ar-log-grid">
          {filtered.slice(0, shown).map((e) => {
            const gh = e.kind === "github" && e.url ? githubLabel(e.url) : null;
            return (
              <li key={e.id} className={`ar-proof-card ar-proof-${e.kind}`}>
                {e.image && (
                  <button type="button" className="ar-proof-thumb" onClick={() => setZoom(e)} aria-label={`Enlarge: ${e.title}`}>
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={e.image} alt="" loading="lazy" />
                  </button>
                )}
                <div className="ar-proof-body">
                  <p className="ar-proof-meta">
                    <span className="ar-proof-kind">{PROOF_KIND_LABEL[e.kind]}</span>
                    <time dateTime={e.date}>{fmt(e.date)}</time>
                  </p>
                  <h3>
                    {e.url ? (
                      <a href={e.url} target="_blank" rel="noopener noreferrer">
                        {e.title} <span aria-hidden="true">↗</span>
                      </a>
                    ) : (
                      e.title
                    )}
                  </h3>
                  {gh && (
                    <p className="ar-proof-gh num">
                      {gh.repo} · {gh.what}
                    </p>
                  )}
                  {e.note && <p className="ar-proof-note">{e.note}</p>}
                  {track === "all" && (
                    <a className="ar-proof-track" href={`#log-${e.goalId}`}>
                      {name(e.goalId)}
                    </a>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
      {filtered.length > shown && (
        <button type="button" className="ar-more" onClick={() => setShown((n) => n + PAGE)}>
          Show {Math.min(PAGE, filtered.length - shown)} more
        </button>
      )}

      <dialog ref={dialog} className="ar-zoom" onClose={() => setZoom(null)} onClick={() => setZoom(null)}>
        {zoom?.image && (
          <figure>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={zoom.image} alt={zoom.title} />
            <figcaption>
              {zoom.title} · {fmt(zoom.date)}
            </figcaption>
          </figure>
        )}
        <button type="button" className="ar-zoom-close" onClick={() => setZoom(null)} aria-label="Close">
          ×
        </button>
      </dialog>
    </section>
  );
}
