import type { Metadata } from "next";
import { canonical } from "@/lib/seo";
import { fullInstall, groundRules, phases, pluginById, plugins } from "@/lib/agenticSdlc";
import CopyButton from "./CopyButton";
import "./agentic-sdlc.css";

export const metadata: Metadata = {
  title: "Agentic SDLC",
  description:
    "The Claude Code plugins and skill packs I recommend for each phase of building software with agents: plan, build, polish, review, ship and learn.",
  alternates: canonical("/agentic-sdlc"),
};

export default function AgenticSdlcPage() {
  return (
    <div className="as">
      <section className="as-hero" aria-labelledby="as-title">
        <div className="as-hero-text">
          <h1 id="as-title">My agentic SDLC setup</h1>
          <p className="as-lead">
            The plugins and skills I install in Claude Code, and where each one fits from first idea to merged PR.
          </p>
          <p className="as-actions">
            <a className="as-btn" href="#install">
              Install the setup
            </a>
            <a className="as-btn-quiet" href="#plugins">
              See all {plugins.length} packs
            </a>
          </p>
        </div>

        <ol className="as-cycle" aria-label="The six phases and the tools I use in each">
          {phases.map((ph) => (
            <li key={ph.id}>
              <a className="as-cycle-step" href={`#phase-${ph.id}`}>
                <span className="as-cycle-num num">{ph.step}</span>
                <span className="as-cycle-name">{ph.name}</span>
                <span className="as-cycle-tools">
                  {[...new Set(ph.flow.map((f) => pluginById(f.plugin)?.name ?? f.plugin))].join(" · ")}
                </span>
              </a>
            </li>
          ))}
        </ol>
      </section>

      <section className="as-phases" aria-labelledby="as-phases-title">
        <h2 id="as-phases-title" className="as-section-title">
          The cycle, phase by phase
        </h2>
        <p className="as-section-lead">The order I reach for each command. You do not need every step on every change.</p>
        <div className="as-phase-list">
          {phases.map((ph) => (
            <article key={ph.id} id={`phase-${ph.id}`} className="as-phase">
              <header className="as-phase-head">
                <span className="as-phase-num num">{ph.step}</span>
                <div>
                  <h3>{ph.name}</h3>
                  <p className="as-phase-goal">{ph.goal}</p>
                </div>
              </header>
              <ol className="as-flow">
                {ph.flow.map((f) => (
                  <li key={f.cmd + f.plugin}>
                    <code>{f.cmd}</code>
                    <span className="as-flow-does">{f.does}</span>
                    <a className="as-flow-from" href={`#plugin-${f.plugin}`}>
                      {pluginById(f.plugin)?.name}
                    </a>
                  </li>
                ))}
              </ol>
            </article>
          ))}
        </div>
      </section>

      <section id="plugins" className="as-plugins" aria-labelledby="as-plugins-title">
        <h2 id="as-plugins-title" className="as-section-title">
          The packs I recommend
        </h2>
        <p className="as-section-lead">In the order I would install them. Each links to its original repo.</p>
        <div className="as-plugin-list">
          {plugins.map((p, i) => {
            const commands = p.install.join("\n");
            return (
              <article key={p.id} id={`plugin-${p.id}`} className="as-plugin">
                <div className="as-plugin-main">
                  <p className="as-plugin-meta">
                    <span className="num">{String(i + 1).padStart(2, "0")}</span>
                    <span>by {p.author}</span>
                  </p>
                  <h3>
                    <a href={p.repo} target="_blank" rel="noopener noreferrer">
                      {p.name}
                    </a>
                  </h3>
                  <p className="as-plugin-tagline">{p.tagline}</p>
                  <p className="as-plugin-why">{p.why}</p>
                  <ul className="as-phase-chips" aria-label="Phases">
                    {p.phases.map((id) => {
                      const ph = phases.find((x) => x.id === id);
                      return ph ? (
                        <li key={id}>
                          <a href={`#phase-${id}`}>{ph.name}</a>
                        </li>
                      ) : null;
                    })}
                  </ul>
                </div>
                <div className="as-plugin-side">
                  <div className="as-code">
                    <div className="as-code-bar">
                      <span>Install</span>
                      <CopyButton text={commands} />
                    </div>
                    <pre tabIndex={0} role="group" aria-label={`Install commands for ${p.name}`}>
                      <code>{commands}</code>
                    </pre>
                  </div>
                  {p.setup && (
                    <p className="as-setup">
                      <span>{p.setup.cmd ? "Then run:" : "Then:"}</span> {p.setup.cmd && <code>{p.setup.cmd}</code>}{" "}
                      {p.setup.text}
                    </p>
                  )}
                  <dl className="as-commands">
                    {p.commands.map((c) => (
                      <div key={c.cmd}>
                        <dt>
                          <code>{c.cmd}</code>
                        </dt>
                        <dd>{c.does}</dd>
                      </div>
                    ))}
                  </dl>
                  {p.note && <p className="as-note">{p.note}</p>}
                </div>
              </article>
            );
          })}
        </div>
      </section>

      <section id="install" className="as-install" aria-labelledby="as-install-title">
        <div className="as-install-text">
          <h2 id="as-install-title" className="as-section-title">
            Install it all
          </h2>
          <p className="as-section-lead">
            Paste this in a terminal with Claude Code, Node.js, Homebrew and uv installed, then start a new session and run the setup
            commands. Inside a session, the plugin lines also work as <code>/plugin</code>.
          </p>
          <h3 className="as-rules-title">Ground rules</h3>
          <ul className="as-rules">
            {groundRules.map((r) => (
              <li key={r.title}>
                <strong>{r.title}.</strong> {r.body}
              </li>
            ))}
          </ul>
        </div>
        <div className="as-code as-code-full">
          <div className="as-code-bar">
            <span>setup.sh</span>
            <CopyButton text={fullInstall} label="Copy all" />
          </div>
          <pre tabIndex={0} role="group" aria-label="Full setup script">
            <code>{fullInstall}</code>
          </pre>
        </div>
      </section>
    </div>
  );
}
