"use client";

import {
  createContext,
  type FormEvent,
  type ReactNode,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { usePathname } from "next/navigation";
import Link from "next/link";
import { navigation } from "@/src/data/site";

type OverlayName = "menu" | "pitchdeck" | "brief" | "reel" | null;

type SiteActions = {
  open: (name: Exclude<OverlayName, null>) => void;
  close: () => void;
};

const SiteActionsContext = createContext<SiteActions | null>(null);

const dutchNavigation = [
  { label: "Home", href: "/nl/" },
  { label: "Werk", href: "/nl/werk/" },
  { label: "Branding", href: "/nl/services/branding/" },
  { label: "Websites", href: "/nl/services/websites/" },
  { label: "Marketing", href: "/nl/services/marketing/" },
  { label: "E-commerce", href: "/nl/services/ecommerce/" },
  { label: "Over ons", href: "/nl/over-ons/" },
  { label: "Contact", href: "/nl/contact/" },
] as const;

function localeHref(pathname: string, locale: "en" | "nl") {
  if (locale === "en") {
    if (pathname === "/nl" || pathname === "/nl/") return "/";
    if (pathname.startsWith("/nl/werk")) return pathname.replace("/nl/werk", "/work");
    if (pathname.startsWith("/nl/over-ons")) return pathname.replace("/nl/over-ons", "/about-us");
    return pathname.replace(/^\/nl/, "") || "/";
  }
  if (pathname === "/") return "/nl/";
  if (pathname.startsWith("/work")) return pathname.replace("/work", "/nl/werk");
  if (pathname.startsWith("/about-us")) return pathname.replace("/about-us", "/nl/over-ons");
  if (pathname.startsWith("/contact")) return pathname.replace("/contact", "/nl/contact");
  if (pathname.startsWith("/services")) return pathname.replace("/services", "/nl/services");
  if (pathname.startsWith("/cases")) return pathname.replace("/cases", "/nl/cases");
  return "/nl/";
}

function useSiteActions() {
  const value = useContext(SiteActionsContext);
  if (!value) throw new Error("Site actions must be used inside SiteShell");
  return value;
}

export function SiteShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const dutch = pathname.startsWith("/nl");
  const [activeOverlay, setActiveOverlay] = useState<OverlayName>(null);
  const [loading, setLoading] = useState(true);
  const [progress, setProgress] = useState(0);

  useEffect(() => {
    const interval = window.setInterval(() => {
      setProgress((value) => Math.min(value + Math.ceil((100 - value) / 4), 100));
    }, 60);
    const finish = window.setTimeout(() => setLoading(false), 820);
    return () => {
      window.clearInterval(interval);
      window.clearTimeout(finish);
    };
  }, []);

  useEffect(() => {
    document.body.classList.toggle("overlay-open", activeOverlay !== null);
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setActiveOverlay(null);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.classList.remove("overlay-open");
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [activeOverlay]);

  useEffect(() => {
    document.documentElement.lang = dutch ? "nl" : "en";
  }, [dutch]);

  const actions = useMemo(
    () => ({ open: (name: Exclude<OverlayName, null>) => setActiveOverlay(name), close: () => setActiveOverlay(null) }),
    [],
  );

  return (
    <SiteActionsContext.Provider value={actions}>
      {loading ? (
        <div className="page-loader" aria-live="polite" aria-label="Loading page">
          <span>{progress}%</span>
        </div>
      ) : null}
      <a className="skip-link" href="#content">
        Skip to content
      </a>
      <header className="site-topline">
        <Link className="wordmark" href="/" aria-label="Lama Lama home">
          LAMA<br />LAMA
        </Link>
        <button className="site-topline__reel" onClick={() => actions.open("reel")} type="button">
          This is us <span aria-hidden="true">↗</span>
        </button>
      </header>
      <div id="content" className="site-content">
        {children}
      </div>
      <StickyBar active={activeOverlay === "menu"} dutch={dutch} pathname={pathname} />
      {activeOverlay === "menu" ? <MenuOverlay dutch={dutch} /> : null}
      {activeOverlay === "pitchdeck" ? <PitchdeckOverlay /> : null}
      {activeOverlay === "brief" ? <ProjectBriefOverlay /> : null}
      {activeOverlay === "reel" ? <ReelOverlay /> : null}
    </SiteActionsContext.Provider>
  );
}

function StickyBar({ active, dutch, pathname }: { active: boolean; dutch: boolean; pathname: string }) {
  const actions = useSiteActions();
  return (
    <div className="sticky-shell js-sticky-bar">
      <div className="sticky-shell__language ll-add-tag ll-part--lang-switch js-lang-switch">
        <a aria-current={dutch ? "page" : undefined} href={localeHref(pathname, "nl")}>NL</a>
        <span>/</span>
        <a aria-current={!dutch ? "page" : undefined} href={localeHref(pathname, "en")}>
          EN
        </a>
      </div>
      <button
        className={`menu-trigger js-menu-trigger ${active ? "is-active" : ""}`}
        onClick={() => (active ? actions.close() : actions.open("menu"))}
        type="button"
        aria-expanded={active}
      >
        <span>{active ? "Close" : "Menu"}</span>
        <span aria-hidden="true">{active ? "−" : "+"}</span>
      </button>
      <div className="sticky-shell__actions ll-part--buttons-label js-buttons-label">
        <button onClick={() => actions.open("pitchdeck")} type="button">
          Our pitchdeck
        </button>
        <button className="sticky-shell__primary" onClick={() => actions.open("brief")} type="button">
          Start a project ↗
        </button>
      </div>
    </div>
  );
}

function OverlayClose({ label = "Close" }: { label?: string }) {
  const actions = useSiteActions();
  return (
    <button className="overlay-close" onClick={actions.close} aria-label={label} type="button">
      <span aria-hidden="true">×</span>
    </button>
  );
}

function MenuOverlay({ dutch }: { dutch: boolean }) {
  const actions = useSiteActions();
  const items = dutch ? dutchNavigation : navigation;
  return (
    <div className="menu-scrim">
      <button className="menu-scrim__backdrop" onClick={actions.close} type="button" aria-label="Close navigation" />
      <nav className="floating-menu js-menu" aria-label="Primary navigation">
        <div className="floating-menu__header">
          <span className="eyebrow">[ Navigation ]</span>
          <OverlayClose label="Close navigation" />
        </div>
        <ul className="floating-menu__links">
          {items.map((item, index) => (
            <li key={item.href}>
              <a href={item.href}>
                <span>{String(index + 1).padStart(2, "0")}</span>
                <strong>{item.label}</strong>
                <span aria-hidden="true">↗</span>
              </a>
            </li>
          ))}
        </ul>
        <div className="floating-menu__footer">
          <a href="https://instagram.com/lamalama.nl" target="_blank" rel="noreferrer">
            Instagram
          </a>
          <a href="https://linkedin.com/company/lamalama" target="_blank" rel="noreferrer">
            LinkedIn
          </a>
          <span>Amsterdam based</span>
        </div>
      </nav>
    </div>
  );
}

const deckSlides = [
  {
    label: "Welcome",
    title: "Hi, we’re Lama Lama.",
    copy: "An Amsterdam digital agency for brands that want to mean more, move faster and make a lasting impression.",
    media: "/media/welcome.jpg",
    imageAlt: "Lama Lama studio introduction",
    theme: "red",
  },
  {
    label: "Who we are",
    title: "All in or nothing.",
    copy: "Twenty-plus digital freaks. Designers, coders, thinkers and makers. Serious about work, not about ourselves.",
    media: "/media/who-we-are.jpg",
    imageAlt: "The Lama Lama team at work",
    theme: "pink",
  },
  {
    label: "What we do",
    title: "Brands, products and experiences.",
    copy: "Strategy, identity, campaigns, websites, platforms, e-commerce and marketing—made as one connected experience.",
    media: "/media/what-we-do.jpg",
    imageAlt: "A selection of Lama Lama creative work",
    theme: "blue",
  },
  {
    label: "Our vibe",
    title: "Serious work. Zero theatre.",
    copy: "Curious minds, direct conversations and a healthy amount of chaos. We keep the process open, energetic and human.",
    media: "/media/our-vibe-1-1131x1200.jpg",
    imageAlt: "A candid moment inside the Lama Lama studio",
    theme: "green",
  },
  {
    label: "Core values",
    title: "Full heart. No shortcuts.",
    copy: "We show up with heart, push for better and never hold back. Sharp ideas, careful craft and momentum from start to finish.",
    media: "/media/core-values-1.jpg",
    imageAlt: "Lama Lama core values in action",
    theme: "red",
  },
  {
    label: "What we believe",
    title: "Work should just work.",
    copy: "Great ideas are only great when people feel them. That means brave thinking, useful design and technology that earns its place.",
    media: "/media/what-we-believe-1-1131x1200.jpg",
    imageAlt: "A visual expression of the Lama Lama point of view",
    theme: "pink",
  },
  {
    label: "The work",
    title: "Work that hits—and sticks.",
    copy: "Brand identities, digital products and campaigns designed to turn attention into action—and first visits into lasting relationships.",
    media: "/media/image_grid-1200x675.png",
    imageAlt: "A grid of Lama Lama case studies",
    theme: "blue",
  },
  {
    label: "Awards",
    title: "Nice work gets noticed.",
    copy: "Recognition from Awwwards, CSS Design Awards, Lovies and the Dutch Interactive Awards. We’ll take the trophy, then get back to work.",
    media: "/media/awards-1-1129x1200.jpg",
    imageAlt: "Awards received for Lama Lama projects",
    theme: "green",
  },
  {
    label: "Clients",
    title: "Good company, kept.",
    copy: "From ambitious challengers to household names, we partner closely with teams who care about making something genuinely better.",
    media: "/media/clients-1.jpg",
    imageAlt: "A collection of Lama Lama client identities",
    theme: "blue",
  },
  {
    label: "Let’s talk",
    title: "Bring us the ambition.",
    copy: "A new brand, a better platform or a problem that refuses to fit a neat category—tell us where you want to go.",
    media: "/media/lets-talk-1.jpg",
    imageAlt: "An invitation to start a project with Lama Lama",
    theme: "red",
  },
] as const;

function PitchdeckOverlay() {
  const [index, setIndex] = useState(0);
  const dialogRef = useRef<HTMLElement>(null);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const slide = deckSlides[index];

  useEffect(() => {
    dialogRef.current?.focus();
  }, []);

  const selectTabFromKey = (event: React.KeyboardEvent<HTMLButtonElement>, slideIndex: number) => {
    let nextIndex: number | null = null;
    if (event.key === "ArrowRight") nextIndex = (slideIndex + 1) % deckSlides.length;
    if (event.key === "ArrowLeft") nextIndex = (slideIndex - 1 + deckSlides.length) % deckSlides.length;
    if (event.key === "Home") nextIndex = 0;
    if (event.key === "End") nextIndex = deckSlides.length - 1;
    if (nextIndex === null) return;
    event.preventDefault();
    setIndex(nextIndex);
    tabRefs.current[nextIndex]?.focus();
  };

  return (
    <section
      className={`overlay pitchdeck theme-${slide.theme}`}
      role="dialog"
      aria-modal="true"
      aria-label="Lama Lama pitchdeck"
      ref={dialogRef}
      tabIndex={-1}
    >
      <div className="pitchdeck__top">
        <span className="eyebrow">[ Our pitchdeck ]</span>
        <div className="pitchdeck__pager" aria-label="Pitchdeck pagination">
          <button
            type="button"
            aria-label="Previous slide"
            onClick={() => setIndex((value) => (value - 1 + deckSlides.length) % deckSlides.length)}
          >
            ←
          </button>
          <span aria-live="polite">{String(index + 1).padStart(2, "0")} / {String(deckSlides.length).padStart(2, "0")}</span>
          <button
            type="button"
            aria-label="Next slide"
            onClick={() => setIndex((value) => (value + 1) % deckSlides.length)}
          >
            →
          </button>
        </div>
        <OverlayClose label="Close pitchdeck" />
      </div>
      <div
        className="pitchdeck__stage"
        id="pitchdeck-panel"
        role="tabpanel"
        aria-labelledby={`pitchdeck-tab-${index}`}
      >
        <div className="pitchdeck__copy">
          <span className="eyebrow">{String(index + 1).padStart(2, "0")} / {slide.label}</span>
          <h2>{slide.title}</h2>
          <p>{slide.copy}</p>
        </div>
        <img src={slide.media} alt={slide.imageAlt} />
      </div>
      <div className="pitchdeck__tabs" role="tablist" aria-label="Pitchdeck slides">
        {deckSlides.map((item, slideIndex) => (
          <button
            key={item.label}
            id={`pitchdeck-tab-${slideIndex}`}
            className={slideIndex === index ? "is-active" : ""}
            onClick={() => setIndex(slideIndex)}
            onKeyDown={(event) => selectTabFromKey(event, slideIndex)}
            role="tab"
            aria-selected={slideIndex === index}
            aria-controls="pitchdeck-panel"
            tabIndex={slideIndex === index ? 0 : -1}
            ref={(element) => {
              tabRefs.current[slideIndex] = element;
            }}
            type="button"
          >
            <span>{String(slideIndex + 1).padStart(2, "0")}</span>
            {item.label}
          </button>
        ))}
      </div>
    </section>
  );
}

const projectTypes = ["Website", "Branding", "E-commerce", "Marketing"];

function ProjectBriefOverlay() {
  const [step, setStep] = useState(0);
  const [projectType, setProjectType] = useState("");
  const [brief, setBrief] = useState({ name: "", email: "", company: "", message: "" });
  const [submitted, setSubmitted] = useState(false);
  const actions = useSiteActions();
  const dialogRef = useRef<HTMLElement>(null);
  const successRef = useRef<HTMLDivElement>(null);
  const fieldRef = useRef<HTMLInputElement | HTMLTextAreaElement>(null);

  useEffect(() => {
    dialogRef.current?.focus();
  }, []);

  useEffect(() => {
    if (submitted) successRef.current?.focus();
  }, [submitted]);

  useEffect(() => {
    if (!submitted) fieldRef.current?.focus();
  }, [step, submitted]);

  const stepIsComplete =
    step === 0
      ? Boolean(projectType)
      : step === 1
        ? Boolean(brief.name.trim())
        : step === 2
          ? /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(brief.email)
          : step === 3
            ? true
            : Boolean(brief.message.trim());

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!stepIsComplete) return;
    if (step < 4) {
      setStep((value) => value + 1);
      return;
    }
    setSubmitted(true);
  };

  return (
    <section
      className="overlay brief-overlay theme-light"
      role="dialog"
      aria-modal="true"
      aria-label="Start a project"
      ref={dialogRef}
      tabIndex={-1}
    >
      <div className="brief-overlay__top">
        <span className="eyebrow">[ Brief us something ]</span>
        <span>{String(step + 1).padStart(2, "0")} / 05</span>
        <OverlayClose label="Close project brief" />
      </div>
      {submitted ? (
        <div className="brief-success" role="status" tabIndex={-1} ref={successRef}>
          <span className="eyebrow">[ Sent with heart ]</span>
          <h2>You just made our day.</h2>
          <p>Now let’s see what we can make together. We’ll be in touch.</p>
          <OpenProjectButton className="text-link" onClickOverride={() => window.location.assign("/")}>
            Back home ↗
          </OpenProjectButton>
        </div>
      ) : (
        <form className="brief-form" onSubmit={submit}>
          {step === 0 ? (
            <fieldset>
              <legend>What kind of project?</legend>
              <div className="project-type-grid">
                {projectTypes.map((type, index) => (
                  <label className={projectType === type ? "is-selected" : ""} key={type}>
                    <input
                      type="radio"
                      name="projectType"
                      value={type}
                      checked={projectType === type}
                      onChange={() => setProjectType(type)}
                      ref={index === 0 ? fieldRef : undefined}
                    />
                    <span>{type}</span>
                    <span aria-hidden="true">{projectType === type ? "−" : "+"}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          ) : null}
          {step === 1 ? (
            <div className="brief-fields">
              <label>
                <span>What’s your name?</span>
                <input
                  name="name"
                  placeholder="Jane Doe"
                  value={brief.name}
                  onChange={(event) => setBrief((value) => ({ ...value, name: event.target.value }))}
                  autoComplete="name"
                  ref={fieldRef}
                  required
                />
              </label>
            </div>
          ) : null}
          {step === 2 ? (
            <div className="brief-fields">
              <label>
                <span>Your email</span>
                <input
                  name="email"
                  type="email"
                  placeholder="you@company.com"
                  value={brief.email}
                  onChange={(event) => setBrief((value) => ({ ...value, email: event.target.value }))}
                  autoComplete="email"
                  ref={fieldRef}
                  required
                />
              </label>
            </div>
          ) : null}
          {step === 3 ? (
            <div className="brief-fields">
              <label>
                <span>Company name <small>(optional)</small></span>
                <input
                  name="company"
                  placeholder="Acme Inc."
                  value={brief.company}
                  onChange={(event) => setBrief((value) => ({ ...value, company: event.target.value }))}
                  autoComplete="organization"
                  ref={fieldRef}
                />
              </label>
            </div>
          ) : null}
          {step === 4 ? (
            <label className="brief-message">
              <span>What should we know?</span>
              <textarea
                name="message"
                placeholder="Ambition, timing, context—give us the good stuff."
                value={brief.message}
                onChange={(event) => setBrief((value) => ({ ...value, message: event.target.value }))}
                ref={fieldRef}
                required
              />
            </label>
          ) : null}
          <div className="brief-form__actions">
            <button type="button" onClick={() => (step === 0 ? actions.close() : setStep((value) => value - 1))}>
              {step === 0 ? "Cancel" : "Back"}
            </button>
            {step < 4 ? (
              <button type="submit" disabled={!stepIsComplete}>
                Next ↗
              </button>
            ) : (
              <button type="submit" disabled={!stepIsComplete}>Get in touch ↗</button>
            )}
          </div>
        </form>
      )}
    </section>
  );
}

function ReelOverlay() {
  const [playing, setPlaying] = useState(true);
  const [muted, setMuted] = useState(true);
  return (
    <section className={`overlay reel-overlay ${playing ? "is-playing" : ""}`} role="dialog" aria-modal="true" aria-label="This is us">
      <img src="/media/all-in.jpg" alt="Abstract red fluid artwork with the words All in or nothing" />
      <div className="reel-overlay__shade" />
      <div className="reel-overlay__top">
        <span className="eyebrow">[ This is us ]</span>
        <OverlayClose label="Close video" />
      </div>
      <div className="reel-overlay__center">
        <p>20+ digital freaks</p>
        <h2>Full heart.<br />No shortcuts.</h2>
        <p>Amsterdam based</p>
      </div>
      <div className="reel-controls">
        <button onClick={() => setPlaying(!playing)} type="button">{playing ? "Pause" : "Play"}</button>
        <div className="reel-progress"><span /></div>
        <span>[ 0:00 ] 1:03</span>
        <button onClick={() => setMuted(!muted)} type="button">{muted ? "Unmute" : "Mute"}</button>
      </div>
    </section>
  );
}

export function OpenProjectButton({
  children = "Start a project",
  className = "",
  onClickOverride,
}: {
  children?: ReactNode;
  className?: string;
  onClickOverride?: () => void;
}) {
  const actions = useSiteActions();
  return (
    <button className={className} onClick={onClickOverride ?? (() => actions.open("brief"))} type="button">
      {children}
    </button>
  );
}

export function OpenPitchdeckButton({ children = "Our pitchdeck", className = "" }: { children?: ReactNode; className?: string }) {
  const actions = useSiteActions();
  return (
    <button className={className} onClick={() => actions.open("pitchdeck")} type="button">
      {children}
    </button>
  );
}
