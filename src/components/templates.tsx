import type { Project } from "@/src/data/site";
import { featuredProjects, projects } from "@/src/data/site";
import { DnaCameraExperience } from "./dna-camera";
import { Container, ContactCard, Eyebrow, Media, SectionHeading, Tags, TextLink } from "./primitives";
import {
  AwardsSection,
  BeliefSection,
  CultureTeaser,
  GlobalContactSection,
  HomeHero,
  LogoMarquee,
  ManifestoIntro,
  ServicesSection,
  TeamSection,
  ValuesSection,
} from "./sections";
import { CaseMediaStream, RelatedWork, WorkGrid } from "./work";
import { WorkArchive } from "./work-archive";

export function HomePageTemplate({ dutch = false }: { dutch?: boolean }) {
  return (
    <main>
      <HomeHero dutch={dutch} />
      <ManifestoIntro />
      <section className="featured-work section-pad theme-dark">
        <Container>
          <div className="featured-work__head"><Eyebrow>Featured work</Eyebrow><TextLink href="/work/">View more work</TextLink></div>
          <WorkGrid items={featuredProjects} />
        </Container>
      </section>
      <ServicesSection />
      <LogoMarquee />
      <CultureTeaser />
      <GlobalContactSection />
    </main>
  );
}

export function WorkPageTemplate() {
  return (
    <main>
      <section className="archive-hero theme-light">
        <Container>
          <Eyebrow>Nothing more, nothing less</Eyebrow>
          <h1>Work that<br />just works.</h1>
          <p>Brand systems, digital products and campaigns made with teams that dare to lead.</p>
        </Container>
      </section>
      <section className="work-archive theme-dark"><Container><WorkArchive items={projects} /></Container></section>
      <GlobalContactSection />
    </main>
  );
}

export function CaseStudyTemplate({ project }: { project: Project }) {
  return (
    <main className={`case-page theme-${project.theme}`}>
      <section className="case-hero">
        <Container>
          <a className="back-link" href="/work/">← Back to work</a>
          <div className="case-hero__title">
            <Eyebrow>{project.eyebrow}</Eyebrow>
            <h1>{project.title}</h1>
          </div>
          <div className="case-hero__meta">
            <Tags items={project.tags} />
            <p>{project.headline}</p>
          </div>
        </Container>
        <Media src={project.hero} alt={`${project.title} case study`} priority />
      </section>
      <section className="case-intro section-pad theme-light">
        <Container>
          <div className="case-intro__copy"><Eyebrow>The brief</Eyebrow><h2>{project.headline}</h2><p>{project.summary}</p></div>
          <div className="credits"><Eyebrow>Credits</Eyebrow>{project.credits.map(([role, name]) => <div key={role}><span>{role}</span><strong>{name}</strong></div>)}</div>
          {project.website ? <TextLink href={project.website} external>Visit site</TextLink> : null}
        </Container>
      </section>
      <CaseMediaStream project={project} />
      <RelatedWork current={project.slug} />
      <GlobalContactSection />
    </main>
  );
}

export function AboutPageTemplate() {
  return (
    <main>
      <section className="about-hero theme-red">
        <Media src="/media/our-vibe-1-1131x1200.jpg" alt="Lama Lama team" priority />
        <Container className="about-hero__copy">
          <Eyebrow>Full heart no shortcuts</Eyebrow>
          <h1>All in or nothing.</h1>
          <p>We craft brands, products and experiences that hit harder, work smarter and connect deeper.</p>
        </Container>
      </section>
      <section className="about-intro section-pad theme-light">
        <Container>
          <SectionHeading
            eyebrow="Who we are"
            title={<>Small team.<br />Big energy.<br />No fluff.</>}
            copy="Designers, coders, thinkers, project managers and makers. Pixel-perfect and people-first. Serious about work, not about ourselves."
          />
          <div className="about-gallery">
            <Media src="/media/lamalama-culture-11-800x1200.jpg" alt="Lama Lama culture" />
            <Media src="/media/image.jpg" alt="Developer at work in the Lama Lama studio" />
            <Media src="/media/lamalama-culture-13.jpg" alt="Lama Lama team member" />
          </div>
        </Container>
      </section>
      <TeamSection />
      <ValuesSection />
      <BeliefSection />
      <AwardsSection />
      <LogoMarquee />
      <GlobalContactSection />
    </main>
  );
}

export function ContactPageTemplate({ dutch = false }: { dutch?: boolean }) {
  return (
    <main>
      <section className="contact-hero theme-light">
        <Container>
          <div className="contact-hero__title"><Eyebrow>{dutch ? "Neem contact op" : "Get in touch"}</Eyebrow><h1>{dutch ? <>Vertel ons<br />alles.</> : <>Brief us<br />something.</>}</h1></div>
          <div className="contact-hero__details">
            <address>Nieuwe Teertuinen 23<br />1013 LV Amsterdam</address>
            <a href="tel:+31206220440">+31 20 622 0440</a>
            <a href="mailto:hi@lamalama.nl">hi@lamalama.nl</a>
            <div className="button-row"><TextLink href="mailto:hi@lamalama.nl">Start a project</TextLink><TextLink href="https://cal.com/" external>Schedule a call</TextLink></div>
          </div>
        </Container>
      </section>
      <section className="social-section section-pad theme-dark">
        <Container>
          <Eyebrow>Follow us</Eyebrow>
          <a href="https://instagram.com/lamalama.nl" target="_blank" rel="noreferrer">Instagram ↗</a>
          <a href="https://linkedin.com/company/lamalama" target="_blank" rel="noreferrer">LinkedIn ↗</a>
        </Container>
      </section>
      <DnaCameraExperience />
      <section className="contact-close section-pad theme-pink"><Container><ContactCard compact /></Container></section>
    </main>
  );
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
