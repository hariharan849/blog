"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Thin bar along the top of the window that fills as the reader scrolls through
 * the article. CSS drives the bar (article-extras.css); the script only fills in for
 * browsers without scroll-driven animations. With `minutes` (the estimated read time),
 * a small pill in the corner also shows how much reading is left.
 */
export default function ReadingProgress({ minutes }: { minutes?: number }) {
  const root = useRef<HTMLDivElement>(null);
  const bar = useRef<HTMLDivElement>(null);
  /** Minutes left, or null while the pill is hidden. Changes a few times per article, not on every scroll. */
  const [left, setLeft] = useState<number | null>(null);

  useEffect(() => {
    const article = root.current?.closest("article");
    if (!article) return;
    const native = CSS.supports("animation-timeline: view()");
    if (native && !minutes) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const { top, height } = article.getBoundingClientRect();
      const total = height - window.innerHeight;
      const progress = total <= 0 ? 1 : Math.min(1, Math.max(0, -top / total));
      if (!native && bar.current) bar.current.style.transform = `scaleX(${progress})`;
      if (minutes) setLeft(progress > 0.03 && progress < 0.98 ? Math.ceil(minutes * (1 - progress)) : null);
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [minutes]);

  return (
    <>
      <div className="reading-progress" aria-hidden="true" ref={root}>
        <div className="reading-progress-bar" ref={bar} />
      </div>
      {minutes ? (
        <p className="reading-left" data-show={left !== null} aria-hidden="true">
          {left === null || left <= 1 ? "Under a minute left" : `${left} min left`}
        </p>
      ) : null}
    </>
  );
}
