import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getAdmin } from "@/lib/auth";
import {
  buildReport,
  getAlerts,
  getCompanionSettings,
  lessonsFor,
  starterFor,
  todaysFocus,
  type CompanionReport,
  type CompanionSettings,
  type LessonPick,
  type SentAlert,
} from "@/lib/companion";
import { kvConfigured } from "@/lib/kv";
import { alertsConfigured } from "@/lib/notify";
import { getRoadmap } from "@/lib/roadmap";
import AdminTabs from "../AdminTabs";
import CompanionClient from "./CompanionClient";

export const metadata: Metadata = { title: "Roadmap companion", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function CompanionPage() {
  if (!(await getAdmin())) redirect("/admin?next=/admin/companion");

  let report: CompanionReport | null = null;
  let alerts: SentAlert[] = [];
  let settings: CompanionSettings = { daily: true, weekly: true };
  let loadError = "";
  if (kvConfigured) {
    try {
      [report, alerts, settings] = await Promise.all([buildReport(), getAlerts(), getCompanionSettings()]);
    } catch (err) {
      console.error(err);
      loadError = "Couldn't reach Upstash Redis. Check the integration in Vercel.";
    }
  }
  const roadmap = getRoadmap();
  const reads: Record<string, LessonPick[]> = {};
  if (report)
    for (const g of report.goals) reads[g.id] = lessonsFor(g, roadmap.goals.find((x) => x.id === g.id)?.description);
  const canStart = report ? Object.keys(starterFor(roadmap.goals, report.plan)).length > 0 : false;
  const focus = report ? todaysFocus(report) : null;

  return (
    <div className="narrow admin">
      <section className="hero">
        <AdminTabs current="/admin/companion" />
        <h1>Roadmap companion</h1>
        <p className="muted">
          Private. Break each <Link href="/admin/roadmap">roadmap goal</Link> into dated milestones and the companion
          keeps watch: a Discord nudge every morning with today&apos;s focus, a review every Sunday evening, and a
          heads-up when a goal falls behind or goes quiet.
        </p>
        {!kvConfigured && (
          <p className="field-error small">
            Connect storage first: add <strong>Upstash for Redis</strong> in the Vercel project&apos;s Storage tab, then
            redeploy.
          </p>
        )}
        {loadError && <p className="field-error small">{loadError}</p>}
      </section>
      {report && (
        <CompanionClient
          today={report.today}
          goals={report.goals}
          checkIns={report.checkIns.slice(0, 20)}
          alerts={alerts.slice(0, 10)}
          settings={settings}
          reads={reads}
          focus={
            focus
              ? {
                  text: focus.text,
                  goalId: focus.goal.id,
                  goalTitle: focus.goal.title,
                  due: focus.due,
                  milestoneId: focus.milestoneId,
                }
              : null
          }
          canStart={canStart}
          alertsReady={alertsConfigured}
        />
      )}
    </div>
  );
}
