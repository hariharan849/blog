"use client";

import type { PointerEvent, ReactNode } from "react";

/**
 * Wraps a landing-page tile and passes the pointer position to CSS (--mx, --my),
 * which draws a soft blue glow that follows the cursor. Purely decorative.
 */
export default function Spotlight({ className = "", children }: { className?: string; children: ReactNode }) {
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect();
    e.currentTarget.style.setProperty("--mx", `${e.clientX - r.left}px`);
    e.currentTarget.style.setProperty("--my", `${e.clientY - r.top}px`);
  };
  return (
    <div className={`spot ${className}`} onPointerMove={move}>
      {children}
    </div>
  );
}
