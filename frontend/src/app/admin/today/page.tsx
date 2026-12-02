import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getAdmin } from "@/lib/auth";
import { SITE_URL } from "@/lib/format";
import {
  addDays,
  DATE_RE,
  getDays,
  getSettings,
  plannedMinutes,
  rankCandidates,
  todayIst,
  type Candidate,
  type DayPlan,
  type PlanSettings,
} from "@/lib/dayplan";
import { kvConfigured } from "@/lib/kv";
import AdminTabs from "../AdminTabs";
import TodayPlanner from "./TodayPlanner";

export const metadata: Metadata = { title: "Today", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function AdminTodayPage({ searchParams }: { searchParams: Promise<{ date?: string }> }) {
  if (!(await getAdmin())) redirect("/admin?next=/admin/today");

  const today = todayIst();
  const { date: param } = await searchParams;
  const date = param && DATE_RE.test(param) ? param : today;

  let plan: DayPlan = { date, goals: [], blocks: [] };
  let settings: PlanSettings | null = null;
  let week: { date: string; minutes: number; blocks: number; done: number }[] = [];
  let openYesterday = 0;
  let candidates: Candidate[] = [];
  let loadError = "";
  if (kvConfigured) {
    try {
      // Yesterday, the day itself and the six after it, in one round trip.
      const [prev, day, ...rest] = await getDays(addDays(date, -1), 8);
      plan = day;
      openYesterday = prev.goals.filter((g) => !g.done).length;
      week = [day, ...rest].map((d) => ({
        date: d.date,
        minutes: plannedMinutes(d),
        blocks: d.blocks.length,
        done: d.blocks.filter((b) => b.done).length,
      }));
      settings = await getSettings();
      const blocked = new Set([...plan.blocks.map((b) => b.url), ...(plan.dismissed ?? [])]);
      candidates = (await rankCandidates(date)).filter((c) => !blocked.has(c.url)).slice(0, 8);
    } catch (err) {
      console.error(err);
      loadError = "Couldn't reach Upstash Redis. Check the integration in Vercel.";
    }
  }

  const feedToken = process.env.CALENDAR_FEED_TOKEN;
  const feedUrl = feedToken && feedToken.length >= 16 ? `${SITE_URL}/api/calendar/${feedToken}.ics` : null;

  return (
    <div className="narrow admin">
      <section className="hero">
        <AdminTabs current="/admin/today" />
        <h1>Today</h1>
        <p className="muted">
          Private: daily goals and time blocks. Each morning at 7:15 the new Daily Dose items are ranked against your
          roadmap and todos, and the best ones are suggested as reading blocks inside your time budget.
        </p>
        {!kvConfigured && (
          <p className="field-error small">
            Connect storage first: in Vercel, open the project&apos;s Storage tab, add{" "}
            <strong>Upstash for Redis</strong> (free plan) and connect it to this project, then redeploy.
          </p>
        )}
        {loadError && <p className="field-error small">{loadError}</p>}
      </section>
      {kvConfigured && !loadError && settings && (
        <TodayPlanner
          key={date}
          today={today}
          initial={plan}
          settings={settings}
          week={week}
          openYesterday={openYesterday}
          candidates={candidates}
          feedUrl={feedUrl}
        />
      )}
    </div>
  );
}
