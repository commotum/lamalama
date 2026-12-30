import { notFound, redirect } from "next/navigation";
import { CaseStudyTemplate } from "@/src/components/templates";
import { getProject, projects } from "@/src/data/site";

const dutchCaseRedirects = {
  "jack-ai": "/nl/cases/jack-and-ai/",
  "10-10": "/nl/cases/10-out-of-10/",
  "bisque-golf": "/nl/cases/bisque/",
} as const;

export function generateStaticParams() {
  return [
    ...projects.filter(({ slug }) => slug !== "bisque-golf").map(({ slug }) => ({ slug })),
    { slug: "bisque" },
  ];
}

export default async function DutchCasePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const redirectTarget = dutchCaseRedirects[slug as keyof typeof dutchCaseRedirects];
  if (redirectTarget) redirect(redirectTarget);

  const project = getProject(slug);
  if (!project) notFound();
  return <CaseStudyTemplate project={project} routeSlug={slug} dutch />;
}
