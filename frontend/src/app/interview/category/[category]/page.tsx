import type { Metadata } from "next";
import { canonical } from "@/lib/seo";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getCategories, getQuestions } from "@/lib/interview";
import QuestionList from "@/components/QuestionList";
import CategoryChips from "@/components/CategoryChips";

type Props = { params: Promise<{ category: string }> };

export const dynamicParams = false;

export function generateStaticParams() {
  return getCategories().map((c) => ({ category: c.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const slug = (await params).category;
  const cat = getCategories().find((c) => c.slug === slug);
  if (!cat) return {};
  return { title: `${cat.name} · Interview Prep`, description: `Interview questions and answers on ${cat.name}.`, alternates: canonical(`/interview/category/${slug}`) };
}

export default async function CategoryPage({ params }: Props) {
  const slug = (await params).category;
  const cat = getCategories().find((c) => c.slug === slug);
  if (!cat) notFound();
  const questions = getQuestions().filter((q) => q.categorySlug === slug);

  return (
    <>
      <section className="hero">
        <p className="eyebrow">
          <Link href="/interview">Interview Prep</Link> · Category
        </p>
        <h1>{cat.name}</h1>
        <p className="lead">
          {cat.count} {cat.count === 1 ? "question" : "questions"} on {cat.name.toLowerCase()}, from every round.
        </p>
      </section>
      <CategoryChips active={slug} />
      <section className="section">
        <QuestionList questions={questions} showRound />
      </section>
    </>
  );
}
