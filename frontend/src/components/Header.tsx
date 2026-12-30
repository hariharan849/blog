import Link from "next/link";
import { profile } from "@/lib/profile";
import { feedConfigured } from "@/lib/feed";
import NavLinks from "./NavLinks";
import HeaderSearch from "./HeaderSearch";

function initials(name: string) {
  return name
    .split(" ")
    .map((w) => w[0])
    .join("")
    .slice(0, 2);
}

export default function Header() {
  return (
    <header className="site-header">
      <div className="container header-inner">
        <Link href="/" className="brand">
          <span className="brand-mark" aria-hidden="true">
            {initials(profile.name)}
          </span>
          <span className="brand-name">{profile.name}</span>
        </Link>
        <HeaderSearch />
        <Link href="/search" className="search-link" aria-label="Search the site">
          <svg viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-3.5-3.5" />
          </svg>
        </Link>
        <Link href="/daily#subscribe" className="button button-small header-cta">
          {feedConfigured ? "Subscribe" : "Follow"}
        </Link>
        <NavLinks followLabel={feedConfigured ? "Subscribe by email" : "Follow by RSS"} />
      </div>
    </header>
  );
}
