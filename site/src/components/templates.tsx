import type { Project } from "@/src/data/site";
import { projects } from "@/src/data/site";
import { Container, ContactCard, Eyebrow, Tags, TextLink } from "./primitives";
import { ServicesSection, ValuesSection } from "./sections";
import { WorkGrid } from "./work";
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

export function ComponentLibraryTemplate() {
  return (
    <main className="library-page theme-light">
      <section className="library-hero"><Container><Eyebrow>Reusable system</Eyebrow><h1>Lama Lama component library.</h1><p>A working index of the composable building blocks used throughout the clone.</p></Container></section>
      <section className="library-section"><Container><Eyebrow>Typography & actions</Eyebrow><h2>Display heading.</h2><h3>Section heading with energy.</h3><p>Body copy stays clean, direct and useful. The mono label does the quiet structural work.</p><div className="button-row"><TextLink href="/">Text action</TextLink><Tags items={["Branding", "Digital", "Motion"]} /></div></Container></section>
      <section className="library-section theme-dark"><Container><Eyebrow>Project cards</Eyebrow><WorkGrid items={projects.slice(0, 2)} /></Container></section>
      <ServicesSection />
      <ValuesSection />
      <section className="library-section theme-light"><Container><ContactCard /></Container></section>
    </main>
  );
}
