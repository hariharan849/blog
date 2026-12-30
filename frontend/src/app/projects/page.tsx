import type { Metadata } from "next";
import { canonical } from "@/lib/seo";
import Link from "next/link";
import { projectCategories, projects, projectSlug } from "@/lib/projects";
import { getProjectWriteup } from "@/lib/posts";
import { profile } from "@/lib/profile";
import ArchSwitcher, { type Architecture } from "./ArchSwitcher";
import "./projects.css";

export const metadata: Metadata = {
  title: "Projects",
  description:
    "Things I've built, from multi-agent systems and production RAG to MLOps pipelines and desktop tools. Everything is on GitHub.",
  alternates: canonical("/projects"),
};

/** Short tab labels for the architecture switcher in the hero. */
const SHORT: Record<string, string> = {
  "production-grade-rag-for-nuke": "Nuke RAG",
  "multi-agent-course-creator": "Course agents",
  "vllm-serve": "vLLM serve",
};

const anchor = (cat: string) => cat.toLowerCase().replace(/[^a-z]+/g, "-");

export default function ProjectsPage() {
  const github = profile.links.find((l) => l.label === "GitHub");

  // Projects that have a write-up, with the first diagram (<pre>) from that write-up.
  const architectures: Architecture[] = projects.flatMap((p) => {
    const slug = projectSlug(p);
    const pre = getProjectWriteup(slug)?.html.match(/<pre[^>]*>[\s\S]*?<\/pre>/)?.[0];
    return pre ? [{ slug, name: p.name, short: SHORT[slug] ?? p.name, diagram: pre.replace(/<pre[^>]*>/, "<pre>") }] : [];
  });
  const withWriteup = new Set(architectures.map((a) => a.slug));
  const groups = projectCategories
    .map((cat) => ({ cat, list: projects.filter((p) => p.category === cat) }))
    .filter((g) => g.list.length);

  let n = 0;
  return (
    <div className="pj">
      <section className="pj-hero" aria-labelledby="pj-title">
        <div className="pj-hero-text">
          <h1 id="pj-title">Things I&apos;ve built</h1>
          <p className="pj-lead">Agents, production RAG, MLOps pipelines and desktop tools, all on GitHub.</p>
          <p className="pj-actions">
            <a className="pj-btn" href="#index">
              Browse all {projects.length} projects
            </a>
            {github && (
              <a className="pj-btn-quiet" href={github.href} target="_blank" rel="noopener noreferrer">
                GitHub
              </a>
            )}
          </p>
        </div>
        <ArchSwitcher items={architectures} />
      </section>

      <section id="index" className="pj-index" aria-labelledby="pj-index-title">
        <nav className="pj-rail" aria-labelledby="pj-index-title">
          <h2 id="pj-index-title" className="pj-rail-title">
            Index
          </h2>
          <ul>
            {groups.map(({ cat, list }) => (
              <li key={cat}>
                <a href={`#${anchor(cat)}`}>
                  <span>{cat}</span>
                  <span className="pj-count">{list.length}</span>
                </a>
              </li>
            ))}
          </ul>
        </nav>

        <div className="pj-groups">
          {groups.map(({ cat, list }) => (
            <section key={cat} id={anchor(cat)} className="pj-group" aria-labelledby={`${anchor(cat)}-title`}>
              <h2 id={`${anchor(cat)}-title`}>{cat}</h2>
              <ol className="pj-list">
                {list.map((p) => {
                  n += 1;
                  const slug = projectSlug(p);
                  return (
                    <li key={p.name} className="pj-row">
                      <span className="pj-num" aria-hidden="true">
                        {String(n).padStart(2, "0")}
                      </span>
                      <div className="pj-row-body">
                        <h3>
                          <Link href={`/projects/${slug}`}>{p.name}</Link>
                        </h3>
                        <p className="pj-summary">{p.summary}</p>
                        {withWriteup.has(slug) && <p className="pj-note">Includes an architecture write-up</p>}
                      </div>
                      <ul className="pj-tags" aria-label="Stack">
                        {p.tags.map((t) => (
                          <li key={t}>{t}</li>
                        ))}
                      </ul>
                    </li>
                  );
                })}
              </ol>
            </section>
          ))}
        </div>
      </section>
    </div>
  );
}
