import type { CSSProperties, ReactNode } from "react";

export function Container({
  children,
  className = "",
}: {
  children: ReactNode;
  className?: string;
}) {
  return <div className={`ll-container ${className}`}>{children}</div>;
}

export function Eyebrow({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <span className={`eyebrow ${className}`}>[ {children} ]</span>;
}

export function Tag({ children }: { children: ReactNode }) {
  return <span className="tag">{children}</span>;
}

export function Tags({ items }: { items: string[] }) {
  return (
    <div className="tag-row" aria-label="Categories">
      {items.map((item) => (
        <Tag key={item}>{item}</Tag>
      ))}
    </div>
  );
}

export function TextLink({
  href,
  children,
  external = false,
  className = "",
}: {
  href: string;
  children: ReactNode;
  external?: boolean;
  className?: string;
}) {
  return (
    <a
      className={`text-link ${className}`}
      href={href}
      target={external ? "_blank" : undefined}
      rel={external ? "noreferrer" : undefined}
    >
      <span className="text-link__label">{children}</span>
      <span aria-hidden="true" className="text-link__arrow">
        ↗
      </span>
    </a>
  );
}

export function RoundControl({
  children,
  label,
  onClick,
  type = "button",
}: {
  children: ReactNode;
  label: string;
  onClick?: () => void;
  type?: "button" | "submit";
}) {
  return (
    <button className="round-control" aria-label={label} onClick={onClick} type={type}>
      {children}
    </button>
  );
}

export function SectionHeading({
  eyebrow,
  title,
  copy,
  align = "split",
}: {
  eyebrow: string;
  title: ReactNode;
  copy?: ReactNode;
  align?: "split" | "stack";
}) {
  return (
    <header className={`section-heading section-heading--${align}`}>
      <Eyebrow>{eyebrow}</Eyebrow>
      <h2>{title}</h2>
      {copy ? <p>{copy}</p> : null}
    </header>
  );
}

export function Media({
  src,
  alt,
  className = "",
  priority = false,
  ratio,
}: {
  src: string;
  alt: string;
  className?: string;
  priority?: boolean;
  ratio?: string;
}) {
  const style = ratio ? ({ "--media-ratio": ratio } as CSSProperties) : undefined;
  return (
    <figure className={`media ${className}`} style={style}>
      <img src={src} alt={alt} loading={priority ? "eager" : "lazy"} />
    </figure>
  );
}

export function Marquee({ children, reverse = false }: { children: ReactNode; reverse?: boolean }) {
  return (
    <div className={`marquee ${reverse ? "marquee--reverse" : ""}`} aria-hidden="true">
      <div className="marquee__track">
        <span>{children}</span>
        <span>{children}</span>
      </div>
    </div>
  );
}

export function ContactCard({ compact = false }: { compact?: boolean }) {
  return (
    <section className={`contact-card ${compact ? "contact-card--compact" : ""}`}>
      <div>
        <Eyebrow>Get in touch</Eyebrow>
        <h2>{compact ? "Brief us something." : <>Say no more.<br />It’s a match.</>}</h2>
      </div>
      <div className="contact-card__person">
        <Media src="/media/lars.jpg" alt="Lars from Lama Lama" />
        <a href="tel:+31206220440">+31 20 622 0440</a>
      </div>
      <div className="contact-card__actions">
        <p>Got a brand to build or a wild idea to chase? Drop us a line. We’ll bring the snacks.</p>
        <div className="button-row">
          <TextLink href="/contact/">Start a project</TextLink>
          <TextLink href="https://cal.com/" external>
            Schedule a call
          </TextLink>
        </div>
      </div>
    </section>
  );
}
