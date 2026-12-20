/** Proof-of-work log types, safe to import from client components (no fs). */
export const PROOF_KINDS = ["screenshot", "github", "link", "note"] as const;
export type ProofKind = (typeof PROOF_KINDS)[number];

export const PROOF_KIND_LABEL: Record<ProofKind, string> = {
  screenshot: "Screenshot",
  github: "GitHub",
  link: "Link",
  note: "Note",
};

export type ProofEntry = {
  id: string;
  /** YYYY-MM-DD */
  date: string;
  /** Roadmap goal id this entry moves forward. */
  goalId: string;
  kind: ProofKind;
  title: string;
  note: string;
  /** For github and link entries. */
  url?: string;
  /** Site path of an uploaded screenshot, e.g. /roadmap-proof/2027-01-12-ab12cd.webp */
  image?: string;
};

export type RoadmapLog = { entries: ProofEntry[] };

/** "owner/repo", plus what kind of GitHub page the link is (pull request, commit, issue, repo). */
export function githubLabel(url: string): { repo: string; what: string } | null {
  const m = url.match(/^https:\/\/github\.com\/([\w.-]+)\/([\w.-]+)(?:\/(pull|commit|issues|tree|blob)\/([^/?#]+))?/);
  if (!m) return null;
  const what =
    m[3] === "pull"
      ? `PR #${m[4]}`
      : m[3] === "issues"
        ? `Issue #${m[4]}`
        : m[3] === "commit"
          ? `Commit ${m[4].slice(0, 7)}`
          : m[3]
            ? "Code"
            : "Repository";
  return { repo: `${m[1]}/${m[2]}`, what };
}
