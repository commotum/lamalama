import type { Service } from "@/src/data/site";
import { clientLogos } from "@/src/data/site";
import { Container, ContactCard, Eyebrow, Media, Tags, TextLink } from "./primitives";
import { RelatedWork } from "./work";

export function ServicePageTemplate({ service }: { service: Service }) {
  return (
    <main className={`service-page theme-${service.theme}`}>
      <ServiceHero service={service} />
      <ServiceEditorial service={service} />
      <StatsSection service={service} />
      <ClientStrip />
      <FeaturePair service={service} />
      <ProcessSection service={service} />
      <PlatformStatement service={service} />
      <RelatedWork slugs={service.relatedProjects} />
      <section className="global-contact section-pad theme-light"><Container><ContactCard /></Container></section>
    </main>
  );
}

function ServiceHero({ service }: { service: Service }) {
  return (
    <section className="service-hero">
      <Container className="service-hero__inner">
        <div className="service-hero__heading">
          <Eyebrow>{service.eyebrow}</Eyebrow>
          <h1>{service.title}</h1>
        </div>
        <div className="service-hero__details">
          <Tags items={service.tags} />
          <p>{service.intro}</p>
          <TextLink href="/contact/">Schedule a call</TextLink>
        </div>
      </Container>
      <Media src={service.hero} alt={`${service.slug} service`} priority />
      <a className="next-service" href={nextService(service.slug)}>
        <span>Next service</span><span>( + )</span>
      </a>
    </section>
  );
}

function ServiceEditorial({ service }: { service: Service }) {
  return (
    <section className="service-editorial section-pad theme-dark">
      <Container>
        <p className="service-editorial__lead">{service.statement}</p>
        <div className="service-editorial__quote">
          <Media src={service.featureImages[0]} alt="" />
          <div>
            <Eyebrow>{service.quoteRole}</Eyebrow>
            <blockquote>{service.quote}</blockquote>
          </div>
        </div>
      </Container>
    </section>
  );
}

function StatsSection({ service }: { service: Service }) {
  return (
    <section className={`stats-section section-pad theme-${service.theme}`}>
      <Container>
        <Eyebrow>Impact in numbers</Eyebrow>
        <div className="stats-grid">
          {service.metrics.map((metric) => (
            <article className="stat" key={metric.label}>
              <strong>{metric.value}</strong>
              <span>{metric.label}</span>
            </article>
          ))}
        </div>
      </Container>
    </section>
  );
}

function ClientStrip() {
  return (
    <section className="client-strip theme-light" aria-label="Selected clients">
      <div className="client-strip__track">
        {[...clientLogos, ...clientLogos].map((logo, index) => (
          <img key={`${logo}-${index}`} src={`/media/${logo}`} alt={index < clientLogos.length ? logo.replace(".png", "") : ""} />
        ))}
      </div>
    </section>
  );
}

function FeaturePair({ service }: { service: Service }) {
  return (
    <section className="feature-pair section-pad theme-light">
      <Container>
        <div className="feature-pair__intro">
          <Eyebrow>Built with intent</Eyebrow>
          <h2>{service.platformTitle}</h2>
          <p>{service.platformCopy}</p>
        </div>
        <div className="feature-pair__grid">
          <article><Media src={service.featureImages[0]} alt="" /><span>Award winning</span></article>
          <article><Media src={service.featureImages[1]} alt="" /><span>Mobile first</span></article>
        </div>
      </Container>
    </section>
  );
}

function ProcessSection({ service }: { service: Service }) {
  return (
    <section className="process-section section-pad theme-dark">
      <Container>
        <header className="process-section__head">
          <Eyebrow>Our approach</Eyebrow>
          <h2>Sharp from first thought to final touch.</h2>
        </header>
        <div className="process-list">
          {service.process.map((step) => (
            <article className="process-step" key={step.number}>
              <span className="process-step__number">{step.number}</span>
              <div><Eyebrow>{step.eyebrow}</Eyebrow><h3>{step.title}</h3></div>
              <ul>{step.capabilities.map((capability) => <li key={capability}>{capability}</li>)}</ul>
              <p>{step.description}</p>
            </article>
          ))}
        </div>
      </Container>
    </section>
  );
}

function PlatformStatement({ service }: { service: Service }) {
  return (
    <section className={`platform-statement theme-${service.theme}`}>
      <Container>
        <Eyebrow>Built beyond launch</Eyebrow>
        <h2>{service.platformTitle}</h2>
        <p>{service.platformCopy}</p>
        <TextLink href="/contact/">Talk to us</TextLink>
      </Container>
      <Media src={service.featureImages[1]} alt="" />
    </section>
  );
}

function nextService(slug: string) {
  const next: Record<string, string> = {
    branding: "ecommerce",
    websites: "ecommerce",
    ecommerce: "branding",
    marketing: "websites",
  };
  return `/services/${next[slug] ?? "branding"}/`;
}
