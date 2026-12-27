"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

const nav = [
  { href: "/", label: "Home" },
  { href: "/projects", label: "Projects" },
  { href: "/system-design", label: "System Design" },
  { href: "/articles", label: "Articles" },
  { href: "/daily", label: "Daily Dose" },
  { href: "/interview", label: "Interview" },
  { href: "/agentic-sdlc", label: "Agentic SDLC" },
  { href: "/about", label: "About" },
];

/**
 * One list of links for every width. Below the inline breakpoint (header-search.css) it is a
 * native popover, so Esc, a tap outside and focus handling come from the browser.
 */
export default function NavLinks({ followLabel }: { followLabel: string }) {
  const path = usePathname() ?? "/";
  const menu = useRef<HTMLUListElement>(null);

  // Client-side navigation keeps the page, so the open menu has to be closed by hand.
  const close = () => {
    if (menu.current?.matches(":popover-open")) menu.current.hidePopover();
  };

  // An open menu would stay in the top layer when the row becomes wide enough for inline links.
  useEffect(() => {
    const wide = window.matchMedia("(min-width: 79rem)");
    wide.addEventListener("change", close);
    return () => wide.removeEventListener("change", close);
  }, []);

  return (
    <nav className="nav" aria-label="Main">
      <button type="button" className="menu-button" popoverTarget="site-menu" aria-controls="site-menu">
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M4 7h16M4 12h16M4 17h16" />
        </svg>
        Menu
      </button>
      <ul id="site-menu" className="site-menu" popover="auto" ref={menu}>
        {nav.map((n) => {
          const active = n.href === "/" ? path === "/" : path.startsWith(n.href);
          return (
            <li key={n.href}>
              <Link href={n.href} aria-current={active ? "page" : undefined} onClick={close}>
                {n.label}
              </Link>
            </li>
          );
        })}
        <li className="menu-only">
          <Link href="/daily#subscribe" onClick={close}>
            {followLabel}
          </Link>
        </li>
      </ul>
    </nav>
  );
}
