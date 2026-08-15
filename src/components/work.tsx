import { projects, type Project } from "@/src/data/site";
import { Container, Eyebrow, Media, Tags, TextLink } from "./primitives";

export function ProjectCard({ project, featured = false }: { project: Project; featured?: boolean }) {
  return (
    <article className={`project-card theme-${project.theme} ${featured ? "project-card--featured" : ""}`}>
      <a className="project-card__media-link" href={`/cases/${project.slug}/`} aria-label={`View ${project.title} case study`}>
        <Media src={project.hero} alt={`${project.title} project`} priority={featured} />
        <span className="project-card__view" aria-hidden="true">( View + )</span>
      </a>
      <div className="project-card__meta">
        <h3><a href={`/cases/${project.slug}/`}>{project.title}</a></h3>
        <Tags items={project.tags} />
        <p>{project.summary}</p>
        <TextLink href={`/cases/${project.slug}/`}>View case</TextLink>
      </div>
    </article>
  );
}

export function WorkGrid({ items = projects, limit }: { items?: Project[]; limit?: number }) {
  const visible = typeof limit === "number" ? items.slice(0, limit) : items;
  return (
    <div className="work-grid">
      {visible.map((project, index) => (
        <ProjectCard key={project.slug} project={project} featured={index === 0} />
      ))}
    </div>
  );
}

export function WorkSequence({ items = projects }: { items?: Project[] }) {
  return (
    <div className="work-sequence">
      {items.map((project, index) => (
        <article className="work-row" key={project.slug}>
          <a href={`/cases/${project.slug}/`}>
            <span className="work-row__number">{String(index + 1).padStart(2, "0")}</span>
            <h2>{project.title}</h2>
            <Tags items={project.tags} />
            <span className="work-row__view">( View + )</span>
            <Media src={project.hero} alt="" />
          </a>
        </article>
      ))}
    </div>
  );
}

export function CaseMediaStream({ project }: { project: Project }) {
  return (
    <section className="case-media-stream" aria-label={`${project.title} project gallery`}>
      {project.media.map((src, index) => (
        <Media
          key={`${src}-${index}`}
          src={src}
          alt={`${project.title} project view ${index + 1}`}
          className={index % 3 === 0 ? "media--wide" : index % 3 === 1 ? "media--portrait" : ""}
        />
      ))}
    </section>
  );
}

export function RelatedWork({ current, slugs }: { current?: string; slugs?: string[] }) {
  const items = slugs
    ? slugs.map((slug) => projects.find((project) => project.slug === slug)).filter(Boolean) as Project[]
    : projects.filter((project) => project.slug !== current).slice(0, 2);
  return (
    <section className="related-work section-pad">
      <Container>
        <div className="related-work__head">
          <Eyebrow>Related work</Eyebrow>
          <TextLink href="/work/">View all work</TextLink>
        </div>
        <div className="related-work__grid">
          {items.map((project) => <ProjectCard key={project.slug} project={project} />)}
        </div>
      </Container>
    </section>
  );
}
