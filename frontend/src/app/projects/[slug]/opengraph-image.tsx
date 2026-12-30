import { ogContentType, ogImage, ogSize } from "@/lib/ogImage";
import { getProject, projectSlug, projects } from "@/lib/projects";

export const alt = "Project";
export const size = ogSize;
export const contentType = ogContentType;

export function generateStaticParams() {
  return projects.map((p) => ({ slug: projectSlug(p) }));
}

export default async function Image({ params }: { params: Promise<{ slug: string }> }) {
  const project = getProject((await params).slug);
  return ogImage({ eyebrow: "Project", title: project?.name ?? "Projects" });
}
