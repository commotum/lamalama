import { notFound } from "next/navigation";
import { CaseStudyTemplate } from "@/src/components/templates";
import { getProject, projects } from "@/src/data/site";

export function generateStaticParams() {
  return projects.map(({ slug }) => ({ slug }));
}

export default async function DutchCasePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const project = getProject(slug);
  if (!project) notFound();
  return <CaseStudyTemplate project={project} />;
}
