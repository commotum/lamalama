import type { Project } from "@/src/data/site";
import { SourcePage } from "./source-page";

export function HomePageTemplate({ dutch = false }: { dutch?: boolean }) {
  return <SourcePage route={dutch ? "/nl/" : "/"} />;
}

export function WorkPageTemplate({ dutch = false }: { dutch?: boolean }) {
  return <SourcePage route={dutch ? "/nl/werk/" : "/work/"} />;
}

export function CaseStudyTemplate({
  project,
  dutch = false,
  routeSlug,
}: {
  project: Project;
  dutch?: boolean;
  routeSlug?: string;
}) {
  return <SourcePage route={`${dutch ? "/nl" : ""}/cases/${routeSlug ?? project.slug}/`} />;
}

export function AboutPageTemplate({ dutch = false }: { dutch?: boolean }) {
  return <SourcePage route={dutch ? "/nl/over-ons/" : "/about-us/"} />;
}

export function ContactPageTemplate({ dutch = false }: { dutch?: boolean }) {
  return <SourcePage route={dutch ? "/nl/contact/" : "/contact/"} />;
}
