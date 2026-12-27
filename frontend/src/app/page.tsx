import type { Metadata } from "next";
import Link from "next/link";
import { profile } from "@/lib/profile";
import { projectSlug, projects } from "@/lib/projects";
import { getLessons, getPosts } from "@/lib/posts";
import { getQuestions } from "@/lib/interview";
import { formatDate, SITE_URL, todayInIndia } from "@/lib/format";
import { feedConfigured } from "@/lib/feed";
import JsonLd from "@/components/JsonLd";
import SubscribeForm from "@/components/SubscribeForm";
import { canonical } from "@/lib/seo";
import "./landing.css";

export const metadata: Metadata = { alternates: canonical("/") };
export const revalidate = 300;

/** Interview rounds that count as system design (same split as /system-design). */
const SD_ROUNDS = new Set([2, 4, 5]);

/** Lines shown one by one in the hero's "agent run" window. */
const TRACE = [
  { who: "planner", text: "split the question into 3 sub-tasks" },
  { who: "retriever", text: "hybrid search → top 4 of 12 chunks" },
  { who: "researcher", text: "called tool docs.search via MCP" },
  { who: "judge", text: "checked every claim against its source" },
  { who: "writer", text: "streamed the answer with citations" },
];

export default function HomePage() {
  const lessons = getLessons();
  const lesson = lessons[0];
  const questions = getQuestions();
  const sdLessons = lessons.filter((l) => l.topic === "system-design").length;
  const sdQuestions = questions.filter((q) => SD_ROUNDS.has(q.round)).length;
  const featured = projects.filter((p) => p.featured).slice(0, 3);
  const stack = Array.from(new Set(profile.skills.flatMap((s) => s.items)));
  const recent = [
    ...lessons.map((l) => ({ ...l, kind: "Daily lesson", href: `/daily/lessons/${l.slug}` })),
    ...getPosts().map((p) => ({ ...p, kind: "Blog", href: `/blog/${p.slug}` })),
  ]
    .sort((a, b) => b.date.localeCompare(a.date))
    .slice(0, 3);

  const stats = [
    { value: "9+", label: "years building software" },
    { value: String(projects.length), label: "open-source projects" },
    { value: String(lessons.length), label: "Daily Dose lessons" },
    { value: String(questions.length), label: "interview answers" },
  ];

  return (
    <div className="lp">
      <JsonLd
        data={{
          "@type": "Person",
          name: profile.name,
          jobTitle: profile.role.split(" · ")[0],
          url: SITE_URL,
          sameAs: profile.links.map((l) => l.href),
        }}
      />
      <section className="banner lp-hero">
        <div className="lp-hero-inner">
          <div className="lp-hero-copy">
            <p className="lp-pill">
              <span className="lp-dot" aria-hidden="true" />
              {profile.role.split(" · ")[0]} · open to interesting problems
            </p>
            <h1>
              I build <span className="lp-gradient">agents</span> and{" "}
              <span className="lp-gradient">RAG systems</span> that run in production.
            </h1>
            <p className="lp-lead">
              Hi, I&apos;m {profile.shortName}. I design multi-agent workflows with LangGraph, A2A and MCP, retrieval that
              holds up under evaluation, and GPU-backed LLM serving. This site is my portfolio, plus short
              engineering lessons.
            </p>
            <div className="lp-actions">
              <Link href="/projects" className="lp-btn lp-btn-primary">
                Explore my work <span aria-hidden="true">→</span>
              </Link>
              <Link href={lesson ? `/daily/lessons/${lesson.slug}` : "/daily"} className="lp-btn lp-btn-ghost">
                Read {lesson?.date === todayInIndia() ? "today’s" : "the latest"} lesson
              </Link>
            </div>
          </div>

          <div className="lp-window" role="img" aria-label="Illustration: a multi-agent run, step by step">
            <div className="lp-window-bar" aria-hidden="true">
              <i />
              <i />
              <i />
              <span>agent-run.log</span>
              <em className="lp-window-note">Illustration</em>
            </div>
            <ol className="lp-trace" aria-hidden="true">
              {TRACE.map((t, i) => (
                <li key={t.who} style={{ animationDelay: `${0.5 + i * 0.6}s` }}>
                  <span className="lp-trace-who">{t.who}</span>
                  <span>{t.text}</span>
                </li>
              ))}
            </ol>
            <p className="lp-trace-done" aria-hidden="true">
              <span className="lp-dot" /> run complete
            </p>
          </div>
        </div>

        <dl className="lp-stats">
          {stats.map((s) => (
            <div key={s.label}>
              <dt>{s.label}</dt>
              <dd>{s.value}</dd>
            </div>
          ))}
        </dl>
      </section>

      <section className="lp-tools" aria-label="Tools I work with">
        <ul>
          {stack.map((s) => (
            <li key={s}>{s}</li>
          ))}
        </ul>
      </section>

      <section className="lp-section">
        <p className="lp-kicker">Everything in one place</p>
        <h2 className="lp-title">Projects, lessons and prep</h2>

        <div className="lp-bento">
          <div className="lp-tile lp-tile-projects lp-reveal">
            <p className="lp-tile-kicker">Projects</p>
            <h3>Agents, RAG and MLOps I&apos;ve shipped</h3>
            <ul className="lp-project-list">
              {featured.map((p) => (
                <li key={p.name}>
                  <Link href={`/projects/${projectSlug(p)}`}>{p.name}</Link>
                  <p>{p.tags.slice(0, 4).join(" · ")}</p>
                </li>
              ))}
            </ul>
            <Link href="/projects" className="lp-tile-link">
              See all {projects.length} projects <span aria-hidden="true">→</span>
            </Link>
          </div>

          <div className="lp-tile lp-tile-wide lp-tile-daily lp-reveal">
            <p className="lp-tile-kicker">Daily Dose</p>
            <h3>Short engineering lessons, a few minutes each</h3>
            {lesson && (
              <p className="lp-tile-latest">
                Latest: <Link href={`/daily/lessons/${lesson.slug}`}>{lesson.title}</Link>
                <span> · {formatDate(lesson.date)}</span>
              </p>
            )}
            <Link href="/daily" className="lp-tile-link">
              Browse {lessons.length} lessons <span aria-hidden="true">→</span>
            </Link>
          </div>

          <div className="lp-tile lp-reveal">
            <p className="lp-tile-kicker">Interview Prep</p>
            <p className="lp-big">{questions.length}</p>
            <p className="lp-tile-text">written answers, from LLM internals to ML coding.</p>
            <Link href="/interview" className="lp-tile-link">
              Start practising <span aria-hidden="true">→</span>
            </Link>
          </div>

          <div className="lp-tile lp-reveal">
            <p className="lp-tile-kicker">System Design</p>
            <p className="lp-big">{sdLessons + sdQuestions}</p>
            <p className="lp-tile-text">
              lessons and answers on how real systems scale.
            </p>
            <Link href="/system-design" className="lp-tile-link">
              Open the tab <span aria-hidden="true">→</span>
            </Link>
          </div>

          <div className="lp-tile lp-tile-wide lp-tile-about lp-reveal">
            {profile.avatar && (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={profile.avatar} alt="" width={72} height={72} className="lp-avatar" loading="lazy" />
            )}
            <div>
              <p className="lp-tile-kicker">About me</p>
              <h3>{profile.name}</h3>
              <p className="lp-tile-text">{profile.intro}</p>
              <Link href="/about" className="lp-tile-link">
                Read my story <span aria-hidden="true">→</span>
              </Link>
            </div>
          </div>

          <div className="lp-tile lp-reveal">
            <p className="lp-tile-kicker">Articles</p>
            <h3>Long-form writing</h3>
            <p className="lp-tile-text">Deeper dives I publish on Medium.</p>
            <Link href="/articles" className="lp-tile-link">
              Read articles <span aria-hidden="true">→</span>
            </Link>
          </div>

          <div className="lp-tile lp-reveal">
            <p className="lp-tile-kicker">Roadmap</p>
            <h3>What I&apos;m learning next</h3>
            <p className="lp-tile-text">My public learning plan and progress.</p>
            <Link href="/roadmap" className="lp-tile-link">
              See the roadmap <span aria-hidden="true">→</span>
            </Link>
          </div>
        </div>
      </section>

      {recent.length > 0 && (
        <section className="lp-section">
          <div className="lp-section-head">
            <div>
              <p className="lp-kicker">Fresh</p>
              <h2 className="lp-title">Latest lessons and posts</h2>
            </div>
            <Link href="/daily/lessons">See all →</Link>
          </div>
          <div className="lp-recent">
            {recent.map((r) => (
              <Link key={r.href} href={r.href} className="lp-recent-card lp-reveal">
                <span className="lp-recent-kind">{r.kind}</span>
                <span className="lp-recent-title">{r.title}</span>
                <span className="lp-recent-meta">
                  <time dateTime={r.date}>{formatDate(r.date)}</time> · {r.readingMinutes} min read
                </span>
              </Link>
            ))}
          </div>
        </section>
      )}

      <section className="banner lp-cta">
        <div className="lp-cta-inner">
          <div>
            <h2>Get short, sharp engineering lessons.</h2>
            <p>
              The Daily Dose turns a talk, article or repo worth knowing into a few minutes of reading. Free
              {feedConfigured ? ", and one click to unsubscribe" : ", with no sign-up"}.
            </p>
          </div>
          <SubscribeForm />
        </div>
      </section>
    </div>
  );
}
