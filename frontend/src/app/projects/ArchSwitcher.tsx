"use client";

import Link from "next/link";
import { useRef, useState, type KeyboardEvent } from "react";

export type Architecture = {
  slug: string;
  name: string;
  short: string;
  /** The write-up's architecture diagram, already rendered to a <pre> block. */
  diagram: string;
};

/**
 * Tabs over the projects that have a write-up, each showing that write-up's own
 * architecture diagram. Without scripting the first diagram is server-rendered.
 */
export default function ArchSwitcher({ items }: { items: Architecture[] }) {
  const [active, setActive] = useState(0);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  if (!items.length) return null;
  const current = items[active];

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const step = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
    const to = e.key === "Home" ? 0 : e.key === "End" ? items.length - 1 : step ? (active + step + items.length) % items.length : -1;
    if (to < 0) return;
    e.preventDefault();
    setActive(to);
    tabs.current[to]?.focus();
  };

  return (
    <figure className="pj-arch">
      <div className="pj-tabs" role="tablist" aria-label="Project architectures" onKeyDown={onKey}>
        {items.map((it, i) => (
          <button
            key={it.slug}
            ref={(el) => {
              tabs.current[i] = el;
            }}
            type="button"
            role="tab"
            id={`pj-tab-${it.slug}`}
            aria-selected={i === active}
            aria-controls="pj-arch-panel"
            tabIndex={i === active ? 0 : -1}
            className="pj-tab"
            onClick={() => setActive(i)}
          >
            {it.short}
          </button>
        ))}
      </div>
      <div className="pj-panel" role="tabpanel" id="pj-arch-panel" aria-labelledby={`pj-tab-${current.slug}`}>
        <div className="pj-diagram" tabIndex={0} role="group" aria-label={`${current.name} architecture`} dangerouslySetInnerHTML={{ __html: current.diagram }} />
        <figcaption className="pj-caption">
          <span>{current.name}</span>
          <Link href={`/projects/${current.slug}`} className="pj-link">
            How it is built
          </Link>
        </figcaption>
      </div>
    </figure>
  );
}
