import { awards, clientLogos, teamMembers, values } from "@/src/data/site";
import { Container, ContactCard, Eyebrow, Marquee, Media, SectionHeading, TextLink } from "./primitives";
import { ServiceTabs } from "./service-tabs";

export function HomeHero({ dutch = false }: { dutch?: boolean }) {
  return (
    <section className="home-hero theme-dark">
      <img className="home-hero__backdrop" src="/media/all-in.jpg" alt="" />
      <div className="home-hero__veil" />
      <Container className="home-hero__inner">
        <div className="home-hero__title">
          <Eyebrow>{dutch ? "Wij zijn Lama Lama" : "We are Lama Lama"}</Eyebrow>
          <h1>
            {dutch ? (
              <>Een creatief digitaal bureau dat alles geeft. Of niets.</>
            ) : (
              <>A creative digital agency that goes all in or not at all.</>
            )}
          </h1>
        </div>
        <p>
          {dutch
            ? "We maken merken, producten en ervaringen die harder raken, slimmer werken en dieper verbinden. Met hart, vakmanschap en een team dat alles geeft."
            : "We craft brands, products and experiences that hit harder, work smarter and connect deeper. With heart, with craft, and with a team that’s all in or not at all."}
        </p>
      </Container>
      <div className="home-hero__signal" aria-hidden="true">Scroll to feel it ↓</div>
    </section>
  );
}

export function ManifestoIntro() {
  return (
    <section className="manifesto section-pad theme-dark">
      <Container>
        <Eyebrow>Not just pretty</Eyebrow>
        <h2>
          We partner with brands that dare to lead and help them grow through digital. Here’s a taste of the work we’ve loved making—and others have loved using.
        </h2>
      </Container>
    </section>
  );
}

export function ServicesSection() {
  return (
    <section className="services-section section-pad theme-light">
      <Container>
        <SectionHeading
          eyebrow="What we do"
          title={<>One team.<br />Every touchpoint.</>}
          copy="Brand, product and growth work best when they speak to each other. Ours do."
        />
        <ServiceTabs />
      </Container>
    </section>
  );
}

export function LogoMarquee() {
  return (
    <section className="logo-section section-pad theme-dark">
      <Container>
        <SectionHeading
          eyebrow="Happy clients"
          title={<>Clients<br />with a heart.</>}
          copy="We partner with brands that lead with purpose. Logos here. Results there. Impact everywhere."
        />
      </Container>
      <div className="logo-marquee" aria-label="Selected clients">
        {[0, 1].map((row) => (
          <div className={`logo-marquee__track ${row === 1 ? "logo-marquee__track--reverse" : ""}`} key={row}>
            {[...clientLogos, ...clientLogos].map((logo, index) => (
              <div className="logo-chip" key={`${row}-${logo}-${index}`}>
                <img src={`/media/${logo}`} alt={index < clientLogos.length ? logo.replace(/\.(png|jpg)$/i, "") : ""} />
              </div>
            ))}
          </div>
        ))}
      </div>
    </section>
  );
}

export function CultureTeaser() {
  return (
    <section className="culture-teaser theme-pink">
      <Container className="culture-teaser__grid">
        <div className="culture-teaser__copy">
          <Eyebrow>Our vibe</Eyebrow>
          <h2>Rock ’n roll minds with warm hearts.</h2>
          <p>Feels more like a band than a business. We play hard, work harder, and give a shit. Call it culture. We call it Tuesday.</p>
          <TextLink href="/about-us/">Our culture</TextLink>
        </div>
        <div className="culture-teaser__media-stack">
          <Media src="/media/lamalama-culture-11-800x1200.jpg" alt="Lama Lama team culture" />
          <Media src="/media/lamalama-culture-13.jpg" alt="Lama Lama team member at work" />
          <Media src="/media/lamalama-culture-08-922x1200.jpg" alt="Lama Lama studio culture" />
        </div>
      </Container>
    </section>
  );
}

export function ValuesSection() {
  return (
    <section className="values-section section-pad theme-light">
      <Container>
        <SectionHeading
          eyebrow="Core values"
          title={<>Four ways<br />we show up.</>}
          copy="The principles that keep the work sharp and the humans happy."
        />
        <div className="value-grid">
          {values.map((value) => (
            <article className="value-card" key={value.number}>
              <span>{value.number}</span>
              <h3>{value.title}</h3>
              <p>{value.copy}</p>
            </article>
          ))}
        </div>
      </Container>
    </section>
  );
}

export function BeliefSection() {
  return (
    <section className="belief-section theme-red">
      <Media src="/media/what-we-believe-1-1131x1200.jpg" alt="Lama Lama creative work" />
      <div className="belief-section__copy">
        <Eyebrow>What we believe</Eyebrow>
        <h2>All in or nothing.</h2>
        <p>We don’t do halfway. We’re here to move people with ideas that hit and work that sticks. We show up with heart, push for better and never hold back.</p>
      </div>
      <Marquee>Full heart · No shortcuts · </Marquee>
    </section>
  );
}

export function AwardsSection() {
  return (
    <section className="awards-section section-pad theme-dark">
      <Container>
        <SectionHeading
          eyebrow="We like shiny things too"
          title={<>Results first.<br />Awards second.</>}
          copy="Recognition is nice. Sales, loyalty and visitors who turn into fans are nicer."
        />
        <div className="awards-layout">
          <Media src="/media/awards-1-1129x1200.jpg" alt="Lama Lama awards" />
          <div className="awards-table" role="table" aria-label="Awards">
            {awards.map(([body, prize, count]) => (
              <div className="award-row" role="row" key={`${body}-${prize}`}>
                <span role="cell">{body}</span>
                <span role="cell">{prize}</span>
                <span role="cell">{count}</span>
              </div>
            ))}
          </div>
        </div>
      </Container>
    </section>
  );
}

export function TeamSection() {
  return (
    <section className="team-section section-pad theme-blue">
      <Container>
        <SectionHeading
          eyebrow="Who we are"
          title={<>Small team.<br />Big energy.<br />No fluff.</>}
          copy="Designers, coders, thinkers, project managers and makers. Pixel-perfect and people-first."
        />
        <div className="team-roster" role="list" aria-label="Lama Lama team">
          {teamMembers.map((member) => (
            <article className="team-member" key={member.name} role="listitem">
              <span className="team-member__mark" aria-hidden="true">✣</span>
              <h3>{member.name}</h3>
              <span className="team-member__role">[ {member.role} ]</span>
              <span className="team-member__note">{member.note}</span>
              <img
                className="team-member__backdrop"
                src={member.image}
                alt=""
                loading="lazy"
                aria-hidden="true"
              />
            </article>
          ))}
        </div>
      </Container>
    </section>
  );
}

export function GlobalContactSection() {
  return (
    <section className="global-contact section-pad theme-light">
      <Container><ContactCard /></Container>
    </section>
  );
}
