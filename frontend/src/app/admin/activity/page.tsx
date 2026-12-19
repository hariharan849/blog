import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getAdmin } from "@/lib/auth";
import { kvConfigured } from "@/lib/kv";
import { activityReport, type ActivityReport } from "@/lib/activity";
import { getLessons, getPosts, getProjectWriteup } from "@/lib/posts";
import { getQuestions } from "@/lib/interview";
import { projects, projectSlug } from "@/lib/projects";
import AdminTabs from "../AdminTabs";

export const metadata: Metadata = { title: "Activity", robots: { index: false } };
export const dynamic = "force-dynamic";

const RANGES = [7, 30, 90] as const;

const SECTION_NAMES: Record<string, string> = {
  "/": "Home",
  "/about": "About",
  "/articles": "Articles",
  "/blog": "Blog",
  "/daily": "Daily Dose",
  "/daily/lessons": "All lessons",
  "/interview": "Interview Prep",
  "/projects": "Projects",
  "/roadmap": "Roadmap",
  "/progress": "Weekly progress",
  "/search": "Search",
  "/system-design": "System Design",
};

type PageInfo = { title: string; minutes?: number };

/** Page titles and estimated read times, keyed by path. */
function pageIndex(): Map<string, PageInfo> {
  const m = new Map<string, PageInfo>(Object.entries(SECTION_NAMES).map(([p, title]) => [p, { title }]));
  for (const p of getPosts()) m.set(`/blog/${p.slug}`, { title: p.title, minutes: p.readingMinutes });
  for (const l of getLessons()) m.set(`/daily/lessons/${l.slug}`, { title: l.title, minutes: l.readingMinutes });
  for (const q of getQuestions()) m.set(`/interview/${q.slug}`, { title: q.title, minutes: q.readingMinutes });
  for (const pr of projects) {
    const slug = projectSlug(pr);
    m.set(`/projects/${slug}`, { title: pr.name, minutes: getProjectWriteup(slug)?.readingMinutes });
  }
  return m;
}

const fmt = (n: number) => n.toLocaleString("en-IN");

function duration(seconds: number): string {
  if (seconds < 60) return `${Math.round(seconds)}s`;
  const m = Math.floor(seconds / 60);
  const s = Math.round(seconds % 60);
  if (m < 60) return s ? `${m}m ${s}s` : `${m}m`;
  return `${Math.floor(m / 60)}h ${m % 60}m`;
}

const shortDay = (day: string) =>
  new Date(`${day}T00:00:00Z`).toLocaleDateString("en-IN", { day: "numeric", month: "short", timeZone: "UTC" });

type Props = { searchParams: Promise<{ days?: string }> };

export default async function AdminActivityPage({ searchParams }: Props) {
  if (!(await getAdmin())) redirect("/admin?next=/admin/activity");
  const asked = Number((await searchParams).days);
  const range = (RANGES as readonly number[]).includes(asked) ? asked : 30;

  let report: ActivityReport | null = null;
  let loadError = "";
  if (kvConfigured) {
    try {
      report = await activityReport(range);
    } catch (err) {
      console.error(err);
      loadError = "Couldn't reach Upstash Redis. Check the integration in Vercel.";
    }
  }

  return (
    <div className="narrow admin activity">
      <section className="hero">
        <AdminTabs current="/admin/activity" />
        <h1>Activity</h1>
        <p className="muted">
          What readers open, how long they stay and how many reach the end. Counted on this site with no cookies; your
          own visits, bots and browsers that ask not to be tracked are left out. Days are in India time.
        </p>
        <nav className="activity-range" aria-label="Time range">
          {RANGES.map((r) => (
            <Link key={r} href={`/admin/activity?days=${r}`} aria-current={r === range ? "page" : undefined}>
              {r} days
            </Link>
          ))}
        </nav>
        {!kvConfigured && (
          <p className="field-error small">
            Connect storage first: in Vercel, open the project&apos;s Storage tab, add{" "}
            <strong>Upstash for Redis</strong> (free plan) and connect it to this project, then redeploy.
          </p>
        )}
        {loadError && <p className="field-error small">{loadError}</p>}
      </section>
      {report && <Report report={report} range={range} />}
    </div>
  );
}

function Report({ report, range }: { report: ActivityReport; range: number }) {
  const { totals, days, pages } = report;
  const index = pageIndex();
  const maxViews = Math.max(1, ...days.map((d) => d.views));
  const articleViews = pages.filter((p) => index.get(p.path)?.minutes).reduce((a, p) => a + p.views, 0);
  const finishRate = articleViews ? Math.round((totals.reads / articleViews) * 100) : 0;

  if (totals.views === 0) {
    return (
      <p className="muted activity-empty">
        No visits recorded in the last {range} days yet. Counts start once this version is deployed with Upstash
        connected.
      </p>
    );
  }

  return (
    <>
      <section className="activity-tiles" aria-label="Totals">
        <Tile label="Page views" value={fmt(totals.views)} />
        <Tile label="Visitors" value={fmt(totals.visitors)} hint="each counted once a day" />
        <Tile label="Reads finished" value={fmt(totals.reads)} hint={`${finishRate}% of article views`} />
        <Tile
          label="Time reading"
          value={duration(totals.seconds)}
          hint={`${duration(totals.seconds / Math.max(1, totals.views))} per view`}
        />
      </section>

      <section className="activity-card">
        <h2>Page views per day</h2>
        <div className="activity-bars" role="img" aria-label={`Page views per day for the last ${range} days`}>
          {days.map((d) => (
            <div key={d.day} className="activity-bar" title={`${shortDay(d.day)}: ${d.views} views, ${d.visitors} visitors`}>
              <span style={{ height: `${(d.views / maxViews) * 100}%` }} />
            </div>
          ))}
        </div>
        <div className="activity-axis">
          <span>{shortDay(days[0].day)}</span>
          <span>peak {fmt(maxViews)} views</span>
          <span>{shortDay(days[days.length - 1].day)}</span>
        </div>
        <details className="activity-table-toggle">
          <summary>Show as a table</summary>
          <table className="activity-table">
            <thead>
              <tr>
                <th>Day</th>
                <th className="num">Views</th>
                <th className="num">Visitors</th>
              </tr>
            </thead>
            <tbody>
              {[...days].reverse().map((d) => (
                <tr key={d.day}>
                  <td>{shortDay(d.day)}</td>
                  <td className="num">{fmt(d.views)}</td>
                  <td className="num">{fmt(d.visitors)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      </section>

      <section className="activity-card">
        <h2>Pages</h2>
        <p className="muted small">
          Finished means the reader scrolled to the end of the article. Avg time counts only seconds they were active on
          the page, next to the estimated read time.
        </p>
        <div className="activity-scroll">
          <table className="activity-table">
            <thead>
              <tr>
                <th>Page</th>
                <th className="num">Views</th>
                <th className="num">Finished</th>
                <th className="num">Avg time</th>
                <th className="num">Read time</th>
                <th className="num">All time</th>
              </tr>
            </thead>
            <tbody>
              {pages.slice(0, 40).map((p) => {
                const info = index.get(p.path);
                return (
                  <tr key={p.path}>
                    <td>
                      <Link href={p.path}>{info?.title ?? p.path}</Link>
                      {info && p.path !== "/" && <span className="activity-path">{p.path}</span>}
                    </td>
                    <td className="num">{fmt(p.views)}</td>
                    <td className="num">
                      {info?.minutes ? `${fmt(p.reads)} (${Math.round((p.reads / Math.max(1, p.views)) * 100)}%)` : "–"}
                    </td>
                    <td className="num">{duration(p.seconds / Math.max(1, p.views))}</td>
                    <td className="num">{info?.minutes ? `${info.minutes} min` : "–"}</td>
                    <td className="num">{fmt(p.allTime)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      <div className="activity-lists">
        <RankList title="Where readers come from" rows={report.referrers} empty="No referring sites yet (direct visits only)." />
        <RankList title="Countries" rows={report.countries} empty="Country is only known on Vercel." />
        <RankList title="Devices" rows={report.devices} empty="No data yet." />
      </div>
    </>
  );
}

function Tile({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="activity-tile">
      <p className="activity-tile-label">{label}</p>
      <p className="activity-tile-value">{value}</p>
      {hint && <p className="activity-tile-hint">{hint}</p>}
    </div>
  );
}

function RankList({ title, rows, empty }: { title: string; rows: [string, number][]; empty: string }) {
  const total = rows.reduce((a, [, n]) => a + n, 0);
  return (
    <section className="activity-card">
      <h2>{title}</h2>
      {rows.length === 0 ? (
        <p className="muted small">{empty}</p>
      ) : (
        <ul className="activity-rank">
          {rows.map(([name, n]) => (
            <li key={name}>
              <span className="activity-rank-name">{name}</span>
              <span className="activity-rank-meter" aria-hidden="true">
                <span style={{ width: `${(n / total) * 100}%` }} />
              </span>
              <span className="num">{fmt(n)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
