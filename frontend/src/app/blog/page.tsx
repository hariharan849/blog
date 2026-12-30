import type { Metadata } from "next";
import { canonical } from "@/lib/seo";
import Link from "next/link";
import { getPosts, getTags } from "@/lib/posts";
import PostCard from "@/components/PostCard";
import Pagination from "@/components/Pagination";
import { paginate, withPage } from "@/lib/paginate";

const PER_PAGE = 10;


type Props = { searchParams: Promise<{ page?: string }> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const page = Number((await searchParams).page) || 1;
  return {
    title: `Blog${page > 1 ? ` · Page ${page}` : ""}`,
    description: "Posts on what I build and how this site works.",
    alternates: canonical(withPage("/blog", page)),
  };
}

export default async function BlogPage({ searchParams }: Props) {
  const { items: posts, pager } = paginate(getPosts(), (await searchParams).page, PER_PAGE);
  const tags = getTags();
  return (
    <>
      <section className="hero">
        <h1>Blog</h1>
        <p className="lead">Notes on GenAI, agents and ML engineering.</p>
        {tags.length > 0 && (
          <p className="tag-row">
            {tags.map(({ tag, count }) => (
              <Link key={tag} href={`/blog/tag/${tag}`} className="badge badge-muted">
                #{tag} <span className="count">{count}</span>
              </Link>
            ))}
          </p>
        )}
      </section>
      {pager.total ? (
        <div className="stack">
          <h2 className="visually-hidden">All posts</h2>
          {posts.map((p) => (
            <PostCard key={p.slug} post={p} />
          ))}
        </div>
      ) : (
        <p className="muted empty">No posts yet.</p>
      )}
      <Pagination base="/blog" noun="posts" {...pager} />
    </>
  );
}
