import "server-only";

/**
 * Reads and commits single files in this repository through the GitHub
 * contents API, for content edited from /admin. Needs a fine-grained token
 * with "Contents: read and write" on the repository: ADMIN_GITHUB_TOKEN, or
 * LESSONS_GITHUB_TOKEN if that one has the permission too.
 */
const TOKEN = process.env.ADMIN_GITHUB_TOKEN || process.env.LESSONS_GITHUB_TOKEN || "";
const REPO = process.env.LESSONS_GITHUB_REPO || "hariharan849/blog";
const BRANCH = process.env.LESSONS_GITHUB_REF || "main";

export const repoWritesConfigured = Boolean(TOKEN);

async function github(path: string, init: RequestInit = {}) {
  return fetch(`https://api.github.com/repos/${REPO}${path}`, {
    ...init,
    cache: "no-store",
    headers: {
      Accept: "application/vnd.github+json",
      Authorization: `Bearer ${TOKEN}`,
      "X-GitHub-Api-Version": "2022-11-28",
      ...(init.body ? { "Content-Type": "application/json" } : {}),
    },
  });
}

/** The file's text and blob sha on the branch, or null if it doesn't exist or can't be read. */
export async function readRepoFile(path: string): Promise<{ text: string; sha: string } | null> {
  if (!TOKEN) return null;
  const res = await github(`/contents/${encodeURI(path)}?ref=${encodeURIComponent(BRANCH)}`);
  if (!res.ok) return null;
  const data = (await res.json()) as { content?: string; sha: string };
  return { text: Buffer.from(data.content ?? "", "base64").toString("utf8"), sha: data.sha };
}

/** Commits new content. Pass the sha you read so a concurrent edit is refused instead of overwritten. */
export async function writeRepoFile(path: string, text: string, message: string, sha?: string) {
  if (!TOKEN) throw new Error("ADMIN_GITHUB_TOKEN isn't set on Vercel.");
  const res = await github(`/contents/${encodeURI(path)}`, {
    method: "PUT",
    body: JSON.stringify({
      message,
      content: Buffer.from(text, "utf8").toString("base64"),
      branch: BRANCH,
      ...(sha ? { sha } : {}),
    }),
  });
  if (res.status === 409 || res.status === 422) {
    throw new Error("The file changed on GitHub since this page loaded. Reload and try again.");
  }
  if (!res.ok) {
    const detail = await res.text().catch(() => "");
    throw new Error(`GitHub refused the save (${res.status}). ${detail.slice(0, 160)}`.trim());
  }
}

/** `content: null` deletes the file. */
export type RepoFileChange = { path: string; content: string | Buffer | null };

/**
 * Commits several files (text or binary) as one commit through the git data API,
 * so a screenshot and the JSON that points at it land together and Vercel deploys once.
 */
export async function commitRepoFiles(files: RepoFileChange[], message: string) {
  if (!TOKEN) throw new Error("ADMIN_GITHUB_TOKEN isn't set on Vercel.");
  const call = async <T>(path: string, init: RequestInit = {}): Promise<T> => {
    const res = await github(path, init);
    if (!res.ok) {
      const detail = await res.text().catch(() => "");
      throw new Error(`GitHub refused the save (${res.status}). ${detail.slice(0, 160)}`.trim());
    }
    return (await res.json()) as T;
  };
  const ref = await call<{ object: { sha: string } }>(`/git/ref/heads/${encodeURIComponent(BRANCH)}`);
  const parent = await call<{ tree: { sha: string } }>(`/git/commits/${ref.object.sha}`);
  const tree = await Promise.all(
    files.map(async (f) => {
      if (f.content === null) return { path: f.path, mode: "100644", type: "blob", sha: null };
      const blob = await call<{ sha: string }>("/git/blobs", {
        method: "POST",
        body: JSON.stringify({
          content: (typeof f.content === "string" ? Buffer.from(f.content, "utf8") : f.content).toString("base64"),
          encoding: "base64",
        }),
      });
      return { path: f.path, mode: "100644", type: "blob", sha: blob.sha };
    }),
  );
  const newTree = await call<{ sha: string }>("/git/trees", {
    method: "POST",
    body: JSON.stringify({ base_tree: parent.tree.sha, tree }),
  });
  const commit = await call<{ sha: string }>("/git/commits", {
    method: "POST",
    body: JSON.stringify({ message, tree: newTree.sha, parents: [ref.object.sha] }),
  });
  const res = await github(`/git/refs/heads/${encodeURIComponent(BRANCH)}`, {
    method: "PATCH",
    body: JSON.stringify({ sha: commit.sha, force: false }),
  });
  if (res.status === 422) throw new Error("Something else was committed at the same moment. Try again.");
  if (!res.ok) throw new Error(`GitHub refused the save (${res.status}).`);
}
