"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

/** Seconds without scrolling, typing or moving the mouse before the reader counts as away. */
const IDLE_AFTER = 30;
/** Active seconds are also sent every this often, so a beacon lost when the tab closes costs little. */
const FLUSH_EVERY = 30;

function send(event: Record<string, unknown>) {
  const body = JSON.stringify(event);
  if (navigator.sendBeacon?.("/api/track", new Blob([body], { type: "application/json" }))) return;
  fetch("/api/track", { method: "POST", body, keepalive: true }).catch(() => {});
}

/**
 * Cookie-free activity beacons for the owner's /admin/activity page: a page
 * view, the seconds the reader was actually active on the page (visible tab,
 * some input in the last 30 s), and a "read" once they reach the end of an
 * article. Admin pages aren't tracked.
 */
export default function ActivityTracker() {
  const pathname = usePathname();

  useEffect(() => {
    if (!pathname || pathname.startsWith("/admin")) return;
    const path = pathname;

    // Only the first page of a visit has a useful referrer; later ones are this site.
    const first = !sessionStorage.getItem("at-seen");
    sessionStorage.setItem("at-seen", "1");
    send({ t: "view", p: path, ...(first && document.referrer ? { r: document.referrer } : {}) });

    let active = 0;
    let lastInput = Date.now();
    let readSent = false;
    const flush = () => {
      if (active >= 1) send({ t: "time", p: path, s: active });
      active = 0;
    };
    const tick = window.setInterval(() => {
      if (document.visibilityState === "visible" && Date.now() - lastInput < IDLE_AFTER * 1000) active += 1;
      if (active >= FLUSH_EVERY) flush();
    }, 1000);
    const onInput = () => {
      lastInput = Date.now();
    };
    const checkRead = () => {
      onInput();
      if (readSent) return;
      const article = document.querySelector("article .prose");
      if (!article) return;
      const { bottom } = article.getBoundingClientRect();
      if (bottom <= window.innerHeight + 80) {
        readSent = true;
        send({ t: "read", p: path });
      }
    };
    const onHide = () => {
      if (document.visibilityState === "hidden") flush();
    };

    const opts = { passive: true } as const;
    window.addEventListener("scroll", checkRead, opts);
    window.addEventListener("pointermove", onInput, opts);
    window.addEventListener("pointerdown", onInput, opts);
    window.addEventListener("keydown", onInput, opts);
    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", onHide);
    return () => {
      flush();
      window.clearInterval(tick);
      window.removeEventListener("scroll", checkRead);
      window.removeEventListener("pointermove", onInput);
      window.removeEventListener("pointerdown", onInput);
      window.removeEventListener("keydown", onInput);
      window.removeEventListener("pagehide", flush);
      document.removeEventListener("visibilitychange", onHide);
    };
  }, [pathname]);

  return null;
}
