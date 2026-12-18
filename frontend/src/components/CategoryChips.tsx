import Link from "next/link";
import { getCategories } from "@/lib/interview";

/** Category filter for the Interview Prep pages; `active` is the current category slug. */
export default function CategoryChips({ active }: { active?: string }) {
  const cats = getCategories();
  const total = cats.reduce((n, c) => n + c.count, 0);
  return (
    <nav className="iq-chips" aria-label="Interview categories">
      <Link href="/interview" className={`chip${active ? "" : " chip-active"}`}>
        All rounds <span className="chip-count">{total}</span>
      </Link>
      {cats.map((c) => (
        <Link
          key={c.slug}
          href={`/interview/category/${c.slug}`}
          className={`chip${active === c.slug ? " chip-active" : ""}`}
          aria-current={active === c.slug ? "page" : undefined}
        >
          {c.name} <span className="chip-count">{c.count}</span>
        </Link>
      ))}
    </nav>
  );
}
