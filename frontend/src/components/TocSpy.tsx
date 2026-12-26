"use client";

import { useEffect, useRef } from "react";

/** Marks the section being read in the enclosing contents list with aria-current, which also styles it. */
export default function TocSpy({ ids }: { ids: string[] }) {
  const ref = useRef<HTMLSpanElement>(null);
  const key = ids.join(" ");

  useEffect(() => {
    const nav = ref.current?.closest("nav");
    if (!nav) return;
    const order = key.split(" ");
    /** Headings at or above the reading line. The last of them is the current section. */
    const passed = new Set<string>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const e of entries) {
          if (e.isIntersecting) passed.add(e.target.id);
          else passed.delete(e.target.id);
        }
        const current = order.findLast((id) => passed.has(id));
        for (const a of nav.querySelectorAll("a")) {
          if (current && a.hash === `#${current}`) a.setAttribute("aria-current", "true");
          else a.removeAttribute("aria-current");
        }
      },
      // Everything above a line 35% down the window counts, however far up it has scrolled.
      { rootMargin: "1000000px 0px -65% 0px" },
    );
    for (const id of order) {
      const heading = document.getElementById(id);
      if (heading) observer.observe(heading);
    }
    return () => observer.disconnect();
  }, [key]);

  return <span ref={ref} hidden />;
}
