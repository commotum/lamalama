import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { CaseStudyTemplate } from "@/src/components/templates";
import { getProject, projects } from "@/src/data/site";

type Props = { params: Promise<{ slug: string }> };

const caseRedirects = {
  "jack-ai": "/cases/jack-and-ai/",
  bisque: "/cases/bisque-golf/",
} as const;

export function generateStaticParams() {
  return [...projects.map(({ slug }) => ({ slug })), { slug: "10-10" }];
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const project = getProject(slug);
  return project ? { title: project.title, description: project.summary } : { title: "Case study" };
}

export default async function CasePage({ params }: Props) {
  const { slug } = await params;
  const redirectTarget = caseRedirects[slug as keyof typeof caseRedirects];
  if (redirectTarget) redirect(redirectTarget);

  const project = getProject(slug);
  if (!project) notFound();
  return <CaseStudyTemplate project={project} routeSlug={slug} />;
}
