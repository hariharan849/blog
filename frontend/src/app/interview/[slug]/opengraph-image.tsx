import { ogContentType, ogImage, ogSize } from "@/lib/ogImage";
import { getAnswer, getQuestions } from "@/lib/interview";

export const alt = "Interview question";
export const size = ogSize;
export const contentType = ogContentType;

export function generateStaticParams() {
  return getQuestions().map((q) => ({ slug: q.slug }));
}

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const answer = getAnswer((await params).slug);
  return ogImage({ eyebrow: "Interview Prep", title: answer?.title ?? "Interview Prep" });
}
