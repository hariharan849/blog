import type { Metadata } from "next";
import { feedApi, feedConfigured, safeFeed } from "@/lib/feed";
import { getLessonAuthors, getLessons } from "@/lib/posts";
import { TOPICS } from "@/lib/topics";
import { canonical } from "@/lib/seo";
import DailyView from "./DailyView";

export const metadata: Metadata = {
  title: "Daily Dose",
  description: "Short engineering lessons on AI, machine learning and system design, written from talks, articles and repositories worth knowing.",
  alternates: canonical("/daily"),
};
export const revalidate = 300;

export default async function DailyPage() {
  const [feed, days] = await Promise.all([safeFeed(feedApi.day()), safeFeed(feedApi.days(14))]);
  const lessons = getLessons();
  const topicShelves = TOPICS.map((t) => {
    const inTopic = lessons.filter((l) => l.topic === t.id);
    return { ...t, count: inTopic.length, lessons: inTopic.slice(0, 3) };
  });
  return (
    <DailyView
      feed={feed}
      recentDays={days ?? []}
      lesson={lessons[0]}
      lessonCount={lessons.length}
      lessonAuthors={getLessonAuthors()}
      topicShelves={topicShelves}
      feedNote={feedConfigured ? "The feed is temporarily unavailable. Please try again shortly." : undefined}
    />
  );
}
