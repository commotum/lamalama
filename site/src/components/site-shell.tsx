"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { pitchdeckSlidesMarkup } from "@/src/data/pitchdeck-slides";
import { enhanceSourceButtons } from "@/src/replica-kit/enhance-source-buttons";
import {
  createContext,
  type CSSProperties,
  type FormEvent,
  type MouseEvent as ReactMouseEvent,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";

type ShellAction = "menu" | "brief" | "pitchdeck" | "reel";
type FullscreenOverlay = "pitchdeck" | "reel" | null;
type MenuMode = "navigation" | "brief";
type HeaderIcon = "logo" | "stars" | "star" | "smile" | "checker" | "heart";
type HeaderChrome = { label: string; icon: HeaderIcon; theme: "dark" | "light" };
type BriefPreviewState = {
  data?: Partial<BriefData>;
  error?: string;
  step?: number;
  submitted?: boolean;
};

type SiteActions = {
  open: (name: ShellAction) => void;
  close: () => void;
};

const SiteActionsContext = createContext<SiteActions | null>(null);

const services = [
  { label: "Branding", href: "/services/branding/" },
  { label: "Websites", href: "/services/websites/" },
  { label: "E-commerce", href: "/services/ecommerce/" },
  { label: "Marketing", href: "/services/marketing/" },
] as const;

const servicesNl = [
  { label: "Branding", href: "/nl/services/branding/" },
  { label: "Websites", href: "/nl/services/websites/" },
  { label: "E-commerce", href: "/nl/services/ecommerce/" },
  { label: "Marketing", href: "/nl/services/marketing/" },
] as const;

const pixelIcons: Record<HeaderIcon, string> = {
  logo: "000000000000/000000000000/001100000000/001100000000/001100110000/001100110000/001100110000/001100110000/000011001100/000011001100/000000000000/000000000000",
  stars: "001100000000/001100000000/110011000000/110011000000/001100000000/001100001100/000000001100/000000110011/000000110011/000000001100/000000001100/000000000000",
  star: "000000000000/000000000000/000001100000/000001100000/000001100000/001110011100/001110011100/000001100000/000001100000/000001100000/000000000000/000000000000",
  smile: "000000000000/000000000000/000110011000/000110011000/000000000000/000000000000/011000000110/011000000110/000111111000/000111111000/000000000000/000000000000",
  checker: "000000000000/011001100110/011001100110/000110011000/000110011000/011001100110/011001100110/000110011000/000110011000/011001100110/011001100110/000000000000",
  heart: "000000000000/000000000000/000110011000/000110011000/011001100110/011001100110/000110011000/000110011000/000001100000/000001100000/000000000000/000000000000",
};

const deckTabs = [
  { label: "Welcome", image: "/media/welcome.jpg" },
  { label: "Who we are", image: "/media/who-we-are.jpg" },
  { label: "What we do", image: "/media/what-we-do.jpg" },
  { label: "Our vibe", image: "/media/our-vibe.jpg" },
  { label: "Core values", image: "/media/core-values.jpg" },
  { label: "What we believe", image: "/media/what-we-believe.jpg" },
  { label: "The work", image: "/media/Cinekid01-960x1200.jpg" },
  { label: "Awards", image: "/media/awards.jpg" },
  { label: "Clients", image: "/media/clients-1.jpg" },
  { label: "Let's talk", image: "/media/lets-talk-1.jpg" },
] as const;

const pitchdeckSlidesInnerHtml = {
  __html: pitchdeckSlidesMarkup.join(""),
};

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

  // The component browser is a development/reference surface, not part of the
  // public-site composition. Keeping it outside the shell also gives every
  // specimen iframe a clean document boundary for fixed and global styles.
  if (pathname.startsWith("/library")) return <>{children}</>;

  return <CoreSiteShell pathname={pathname}>{children}</CoreSiteShell>;
}

function CoreSiteShell({ children, pathname }: { children: ReactNode; pathname: string }) {
  const dutch = pathname.startsWith("/nl");
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuMode, setMenuMode] = useState<MenuMode>("navigation");
  const [overlay, setOverlay] = useState<FullscreenOverlay>(null);
  const [overlayClosing, setOverlayClosing] = useState(false);
  const [pitchdeckIndex, setPitchdeckIndex] = useState(0);
  const [pitchdeckHashOpening, setPitchdeckHashOpening] = useState(false);
  const pendingMenuMode = useRef<MenuMode | null>(null);
  const [loading, setLoading] = useState(true);
  const [progress, setProgress] = useState(0);
  const [bottomRailVisible, setBottomRailVisible] = useState(false);
  const [headerChrome, setHeaderChrome] = useState<HeaderChrome>({
    label: dutch ? "JE BENT ER" : "YOU MADE IT",
    icon: "logo",
    theme: "dark",
  });

  useEffect(() => {
    const started = performance.now();
    let animationFrame = 0;
    const update = (now: number) => {
      const elapsed = now - started;
      const next = Math.min(100, Math.round((elapsed / 1050) * 100));
      setProgress(next);
      if (next < 100) animationFrame = requestAnimationFrame(update);
      else window.setTimeout(() => setLoading(false), 360);
    };
    animationFrame = requestAnimationFrame(update);
    return () => cancelAnimationFrame(animationFrame);
  }, []);

  const close = useCallback(() => {
    if (overlay === "pitchdeck") {
      pendingMenuMode.current = null;
      const url = new URL(window.location.href);
      if (url.hash === "#pitchdeck") {
        url.hash = "";
        window.history.replaceState(null, "", url);
      }
      setOverlayClosing(true);
      return;
    }
    if (overlay) {
      setOverlay(null);
      return;
    }
    if (menuMode === "brief") {
      setMenuMode("navigation");
      return;
    }
    setMenuOpen(false);
  }, [menuMode, overlay]);

  const open = useCallback((name: ShellAction) => {
    if (name === "pitchdeck" || name === "reel") {
      setMenuOpen(false);
      setMenuMode("navigation");
      setOverlayClosing(false);
      setPitchdeckHashOpening(false);
      setOverlay(name);
      if (name === "pitchdeck") {
        const url = new URL(window.location.href);
        if (url.hash !== "#pitchdeck") {
          url.hash = "pitchdeck";
          window.history.replaceState(null, "", url);
        }
      }
      return;
    }
    if (overlay === "pitchdeck") {
      pendingMenuMode.current = name === "brief" ? "brief" : "navigation";
      const url = new URL(window.location.href);
      if (url.hash === "#pitchdeck") {
        url.hash = "";
        window.history.replaceState(null, "", url);
      }
      setOverlayClosing(true);
      return;
    }
    setOverlay(null);
    setMenuOpen(true);
    setMenuMode(name === "brief" ? "brief" : "navigation");
  }, [overlay]);

  useEffect(() => {
    if (!overlayClosing) return;
    const timer = window.setTimeout(() => {
      setOverlay(null);
      setOverlayClosing(false);
      if (pendingMenuMode.current) {
        setMenuMode(pendingMenuMode.current);
        setMenuOpen(true);
        pendingMenuMode.current = null;
      }
    }, 650);
    return () => window.clearTimeout(timer);
  }, [overlayClosing]);

  useEffect(() => {
    const syncPitchdeckHash = () => {
      if (window.location.hash === "#pitchdeck") {
        if (!loading && overlay !== "pitchdeck") {
          setMenuOpen(false);
          setMenuMode("navigation");
          setOverlayClosing(false);
          setPitchdeckHashOpening(true);
          setOverlay("pitchdeck");
        }
      } else if (overlay === "pitchdeck" && !overlayClosing) {
        close();
      }
    };
    window.addEventListener("hashchange", syncPitchdeckHash);
    syncPitchdeckHash();
    return () => window.removeEventListener("hashchange", syncPitchdeckHash);
  }, [close, loading, open, overlay, overlayClosing]);

  useEffect(() => {
    const openFromSourcePage = (event: Event) => {
      const detail = (event as CustomEvent<"reel" | "brief" | "pitchdeck">).detail;
      if (detail === "reel" || detail === "brief" || detail === "pitchdeck") open(detail);
    };
    window.addEventListener("ll:open-overlay", openFromSourcePage);
    return () => window.removeEventListener("ll:open-overlay", openFromSourcePage);
  }, [open]);

  useEffect(() => {
    const updateHeaderChrome = (event: Event) => {
      const detail = (event as CustomEvent<HeaderChrome>).detail;
      if (detail?.label && detail?.icon) setHeaderChrome(detail);
    };
    window.addEventListener("ll:header-chrome", updateHeaderChrome);
    return () => window.removeEventListener("ll:header-chrome", updateHeaderChrome);
  }, []);

  useEffect(() => {
    const updateBottomRail = (event?: Event) => {
      const detail = (event as CustomEvent<boolean> | undefined)?.detail;
      setBottomRailVisible(
        typeof detail === "boolean"
          ? detail
          : document.documentElement.dataset.bottomRail === "visible",
      );
    };
    window.addEventListener("ll:bottom-rail", updateBottomRail);
    updateBottomRail();
    return () => window.removeEventListener("ll:bottom-rail", updateBottomRail);
  }, [pathname]);

  useEffect(() => {
    const shellOpen = menuOpen || overlay !== null;
    document.body.classList.toggle("overlay-open", shellOpen);
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (event.key === "Escape" && shellOpen && overlay !== "pitchdeck") close();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      document.body.classList.remove("overlay-open");
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [close, menuOpen, overlay]);

  useEffect(() => {
    document.documentElement.lang = dutch ? "nl-NL" : "en-US";
  }, [dutch]);

  const actions = useMemo(() => ({ open, close }), [close, open]);

  return (
    <SiteActionsContext.Provider value={actions}>
      <div className={`replica-shell ${headerChrome.theme === "light" ? "is-light" : "is-dark"}`}>
        {loading ? <IntroLoader progress={progress} /> : null}
        <a className="replica-skip-link" href="#content">Skip to content</a>
        <GlobalHeader
          dutch={dutch}
          headerChrome={headerChrome}
          menuMode={menuMode}
          menuOpen={menuOpen}
          showContactCard={!["/contact", "/nl/contact"].includes(pathname.replace(/\/$/, ""))}
          setMenuMode={setMenuMode}
          setMenuOpen={setMenuOpen}
        />
        <div id="content" className="replica-content">{children}</div>
        <BottomRail dutch={dutch} pathname={pathname} visible={bottomRailVisible} />
        {overlay === "reel" ? <ShowreelOverlay /> : null}
        {overlay === "pitchdeck" ? (
          <PitchdeckOverlay
            closing={overlayClosing}
            hashOpening={pitchdeckHashOpening}
            initialIndex={pitchdeckIndex}
            onIndexChange={setPitchdeckIndex}
          />
        ) : null}
      </div>
    </SiteActionsContext.Provider>
  );
}

export function ReplicaGlobalSpecimen({ demo, preset }: { demo: string; preset: string }) {
  const [menuOpen, setMenuOpen] = useState(
    demo === "menu" ||
      demo === "brief-form" ||
      (demo === "pitchdeck-control" && preset !== "close") ||
      (demo === "menu-control" && preset === "close"),
  );
  const [menuMode, setMenuMode] = useState<MenuMode>(demo === "brief-form" ? "brief" : "navigation");
  const [activeOverlay, setActiveOverlay] = useState<"pitchdeck" | "reel" | null>(() => {
    if (demo === "pitchdeck" || (demo === "pitchdeck-control" && preset === "close")) return "pitchdeck";
    if (demo === "video-player") return "reel";
    return null;
  });
  const [loaderProgress, setLoaderProgress] = useState(5);

  useEffect(() => {
    if (demo !== "loader") return;
    let frame = 0;
    let resetTimer = 0;
    const started = performance.now();
    const tick = (now: number) => {
      const next = Math.min(100, 5 + Math.round(((now - started) / 1500) * 95));
      setLoaderProgress(next);
      if (next < 100) frame = requestAnimationFrame(tick);
      else resetTimer = window.setTimeout(() => setLoaderProgress(5), 650);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      window.clearTimeout(resetTimer);
    };
  }, [demo]);

  const actions = useMemo<SiteActions>(() => ({
    close: () => setActiveOverlay(null),
    open: (name) => {
      if (name === "menu" || name === "brief") {
        setMenuMode(name === "brief" ? "brief" : "navigation");
        setMenuOpen(true);
      }
      if (name === "pitchdeck" || name === "reel") setActiveOverlay(name);
    },
  }), []);

  const briefPreview = useMemo<BriefPreviewState>(() => {
    const filled: BriefData = {
      projectTypes: ["Branding"],
      name: "Jane Doe",
      email: "jane@studio.com",
      company: "Studio",
      message: "A new identity and digital platform.",
    };
    const step = preset === "name-input"
      ? 1
      : preset === "email-input"
        ? 2
        : preset === "company-input"
          ? 3
          : preset === "details-textarea" || preset === "submit-action"
            ? 4
            : 0;
    return {
      data: step > 0 || preset === "success" ? filled : undefined,
      error: preset === "error" ? "Select at least one option" : undefined,
      step,
      submitted: preset === "success",
    };
  }, [preset]);

  const pitchdeckIndex = preset === "split-media"
    ? 3
    : preset === "multi-list"
      ? 2
      : preset === "image-grid"
        ? 1
        : preset === "belief"
          ? 5
          : preset === "work"
            ? 6
            : preset === "clients" || preset === "client-marquee"
              ? 8
        : 0;

  let specimen: ReactNode;
  if (demo === "loader") {
    specimen = <IntroLoader progress={loaderProgress} />;
  } else if (demo === "sticky-bar" || demo === "language") {
    specimen = <BottomRail dutch={preset === "dutch" || preset === "translated"} pathname="/" visible />;
  } else if (activeOverlay === "pitchdeck") {
    specimen = <PitchdeckOverlay closing={false} hashOpening={false} initialIndex={pitchdeckIndex} onIndexChange={() => undefined} />;
  } else if (activeOverlay === "reel") {
    specimen = <ShowreelOverlay />;
  } else {
    specimen = (
      <GlobalHeader
        briefPreview={briefPreview}
        dutch={false}
        headerChrome={{ label: "YOU MADE IT", icon: "logo", theme: "dark" }}
        menuMode={menuMode}
        menuOpen={menuOpen}
        showContactCard={false}
        setMenuMode={setMenuMode}
        setMenuOpen={setMenuOpen}
      />
    );
  }

  return (
    <SiteActionsContext.Provider value={actions}>
      <div className="replica-shell replica-global-specimen is-dark">
        <div className="replica-global-specimen__backdrop" aria-hidden="true" />
        {specimen}
        {demo === "site-shell" ? <BottomRail dutch={false} pathname="/" visible /> : null}
      </div>
    </SiteActionsContext.Provider>
  );
}

function IntroLoader({ progress }: { progress: number }) {
  return (
    <div className={`replica-loader ${progress === 100 ? "is-complete" : ""}`} aria-live="polite" aria-label="Loading page">
      <div className="replica-loader__counter"><span>{progress}</span>%</div>
    </div>
  );
}

type GlobalHeaderProps = {
  briefPreview?: BriefPreviewState;
  dutch: boolean;
  headerChrome: HeaderChrome;
  menuMode: MenuMode;
  menuOpen: boolean;
  showContactCard: boolean;
  setMenuMode: (mode: MenuMode) => void;
  setMenuOpen: (open: boolean | ((current: boolean) => boolean)) => void;
};

function GlobalHeader({
  briefPreview,
  dutch,
  headerChrome,
  menuMode,
  menuOpen,
  showContactCard,
  setMenuMode,
  setMenuOpen,
}: GlobalHeaderProps) {
  const actions = useSiteActions();
  const menuExpandRef = useRef<HTMLDivElement>(null);
  const menuHeightAnimationRef = useRef<Animation | null>(null);

  useLayoutEffect(() => {
    const expand = menuExpandRef.current;
    if (!expand) return;

    const from = expand.getBoundingClientRect().height;
    const to = menuOpen ? expand.scrollHeight : 0;
    menuHeightAnimationRef.current?.cancel();

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      expand.style.height = menuOpen ? "auto" : "0px";
      return;
    }

    expand.style.height = `${from}px`;
    const animation = expand.animate(
      [{ height: `${from}px` }, { height: `${to}px` }],
      {
        duration: 450,
        easing: "linear(0, .194755, .35158, .477863, .579552, .661436, .727373, .780468, .823223, .857651, .885374, .907698, .925675, .94015, .951806, .961192, .96875, .974836, .979737, .983683, .986861, .98942, .99148, .99314, .994476, .995552, .996418, .997116, .997677, .99813, .998494, .998787, 1)",
        fill: "both",
      },
    );
    menuHeightAnimationRef.current = animation;
    animation.onfinish = () => {
      if (menuHeightAnimationRef.current !== animation) return;
      expand.style.height = menuOpen ? "auto" : "0px";
      animation.cancel();
      menuHeightAnimationRef.current = null;
    };
  }, [menuOpen]);

  useEffect(() => () => menuHeightAnimationRef.current?.cancel(), []);

  const toggleMenu = () => {
    if (menuOpen) {
      setMenuMode("navigation");
      setMenuOpen(false);
    } else {
      setMenuMode("navigation");
      setMenuOpen(true);
    }
  };

  return (
    <header className="ll-header replica-header">
      <div className={`replica-menu js-menu ${menuOpen ? "is-open" : ""} ${menuMode === "brief" ? "is-form" : ""}`}>
        <div className="replica-menu__glass" />
        <div className="replica-menu__topline">
          <button
            className="replica-menu__topline-hit"
            onClick={toggleMenu}
            type="button"
            aria-controls="replica-primary-menu"
            aria-expanded={menuOpen}
            aria-label={menuOpen ? "Close menu" : "Open menu"}
          />
          <Link
            className="replica-pixel-logo"
            href={dutch ? "/nl/" : "/"}
            prefetch={false}
            aria-label="Go to Lama Lama homepage"
          >
            {Array.from(pixelIcons[headerChrome.icon].replaceAll("/", "")).map((pixel, index) => (
              <i className={pixel === "1" ? "is-on" : ""} key={index} />
            ))}
          </Link>
          <span className="replica-menu__message">{headerChrome.label}</span>
          <button className="replica-hamburger" onClick={toggleMenu} type="button" aria-label={menuOpen ? "Close menu" : "Open menu"} aria-expanded={menuOpen}>
            <i /><i /><i />
          </button>
        </div>
        <div
          className="replica-menu__expand"
          id="replica-primary-menu"
          ref={menuExpandRef}
          aria-hidden={!menuOpen}
          inert={menuOpen ? undefined : true}
        >
          <div className="replica-menu__clip">
            <div className="replica-menu__scroll">
              {menuMode === "brief" ? (
                <ProjectBrief onCancel={() => setMenuMode("navigation")} dutch={dutch} preview={briefPreview} />
              ) : (
                <MenuNavigation
                  dutch={dutch}
                  menuOpen={menuOpen}
                  onOpenBrief={() => setMenuMode("brief")}
                  onOpenPitchdeck={() => actions.open("pitchdeck")}
                />
              )}
            </div>
          </div>
        </div>
      </div>

      <button
        className={`replica-menu-scrim ${menuOpen ? "is-open" : ""}`}
        onClick={() => { setMenuOpen(false); setMenuMode("navigation"); }}
        type="button"
        aria-label="Close navigation"
        tabIndex={menuOpen ? 0 : -1}
      />

      {showContactCard ? <DesktopContactCard dutch={dutch} /> : null}

      <button className={`replica-mobile-reel ${menuOpen && menuMode === "navigation" ? "is-visible" : ""}`} onClick={() => actions.open("reel")} type="button">
        <span className="replica-mobile-reel__preview"><video src="/Showreel.mp4" autoPlay loop muted playsInline preload="metadata" /></span>
        <span>{dutch ? "Dit zijn wij" : "This is us"}</span>
      </button>
    </header>
  );
}

function PixelGlyph() {
  return (
    <span className="replica-pixel-glyph" aria-hidden="true">
      <svg viewBox="0 0 10 10" fill="currentColor">
        <path d="M2 8H0v2h2V8Zm2-2H2v2h2V6Zm2 2H4v2h2V8Zm4 0H8v2h2V8ZM8 6H6v2h2V6ZM6 4H4v2h2V4Zm4 0H8v2h2V4ZM2 4H0v2h2V4Zm6-2H6v2h2V2ZM4 2H2v2h2V2Zm2-2H4v2h2V0ZM2 0H0v2h2V0Zm8 0H8v2h2V0Z" />
      </svg>
    </span>
  );
}

function ExternalGlyph() {
  return (
    <span className="replica-external-glyph" aria-hidden="true">
      <svg viewBox="0 0 10 10" fill="currentColor">
        <path d="M2 8H0v2h2V8ZM6 0H4v2h2V0Zm4 0H8v2h2V0Zm0 4H8v2h2V4Z" />
      </svg>
    </span>
  );
}

function ShellMonoLabel({ className = "", label }: { className?: string; label: string }) {
  return (
    <span className={`replica-shell-mono relative ll-part--mono-text-reveal js-mono-text-reveal ${className}`}>
      <span className="js-animation-target absolute left-0 right-0 js-text-container">{label}</span>
      <span className="opacity-0 js-text-container">{label}</span>
    </span>
  );
}

type ShellMotionButtonProps = {
  className: string;
  href?: string;
  label: string;
  onClick?: () => void;
  type?: "button" | "submit";
};

function ShellMotionButton({
  className,
  href,
  label,
  onClick,
  type = "button",
}: ShellMotionButtonProps) {
  const contents = (
    <>
      <span className="replica-shell-motion-button__hover-backdrop js-backdrop-hover" />
      <span className="replica-shell-motion-button__inner js-inner">
        <span className="replica-shell-motion-button__backdrop js-backdrop" />
        <ShellMonoLabel className="js-text" label={label} />
      </span>
      <span className="replica-shell-motion-button__hover js-hover-inner">
        <ShellMonoLabel className="js-text-hover opacity-0" label={label} />
      </span>
    </>
  );
  const sharedProps = {
    className: `${className} replica-shell-motion-button ll-part--buttons-button`,
    "data-component": "parts/buttons/button",
    "data-replica-shell-button": "true",
  } as const;

  if (href) {
    return (
      <a {...sharedProps} href={href} onClick={onClick}>
        {contents}
      </a>
    );
  }
  return (
    <button {...sharedProps} onClick={onClick} type={type}>
      {contents}
    </button>
  );
}

function ShellLabelContents({ label, plus = true }: { label: string; plus?: boolean }) {
  return (
    <span className="replica-shell-label-contents">
      <span className="replica-shell-label-copy">
        <ShellMonoLabel className="js-mono-text-reveal-text" label={label} />
        <ShellMonoLabel className="js-mono-text-reveal-hover" label={label} />
      </span>
      {plus ? <span className="replica-shell-label-plus js-plus"><SocialPlus /></span> : null}
    </span>
  );
}

function MenuNavigation({ dutch, menuOpen, onOpenBrief, onOpenPitchdeck }: { dutch: boolean; menuOpen: boolean; onOpenBrief: () => void; onOpenPitchdeck: () => void }) {
  const [servicesOpen, setServicesOpen] = useState(false);
  const navRef = useRef<HTMLElement>(null);
  const serviceListRef = useRef<HTMLDivElement>(null);
  const serviceListAnimationRef = useRef<Animation | null>(null);
  const serviceItems = dutch ? servicesNl : services;
  const dropdownOpen = menuOpen && servicesOpen;

  useLayoutEffect(() => {
    const nav = navRef.current;
    if (!nav) return;
    return enhanceSourceButtons(nav);
  }, [dutch]);

  useLayoutEffect(() => {
    const list = serviceListRef.current;
    if (!list) return;

    const from = list.getBoundingClientRect().height;
    const to = dropdownOpen
      ? list.firstElementChild?.getBoundingClientRect().height ?? list.scrollHeight
      : 0;
    serviceListAnimationRef.current?.cancel();

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      list.style.height = dropdownOpen ? "auto" : "0px";
      return;
    }

    list.style.height = `${from}px`;
    const animation = list.animate(
      [{ height: `${from}px` }, { height: `${to}px` }],
      {
        duration: 450,
        easing: "linear(0, .194755, .35158, .477863, .579552, .661436, .727373, .780468, .823223, .857651, .885374, .907698, .925675, .94015, .951806, .961192, .96875, .974836, .979737, .983683, .986861, .98942, .99148, .99314, .994476, .995552, .996418, .997116, .997677, .99813, .998494, .998787, 1)",
        fill: "both",
      },
    );
    serviceListAnimationRef.current = animation;
    animation.onfinish = () => {
      if (serviceListAnimationRef.current !== animation) return;
      list.style.height = dropdownOpen ? "auto" : "0px";
      animation.cancel();
      serviceListAnimationRef.current = null;
    };
  }, [dropdownOpen]);

  useEffect(() => () => serviceListAnimationRef.current?.cancel(), []);

  useEffect(() => {
    if (menuOpen) return;
    const reset = window.setTimeout(() => setServicesOpen(false), 0);
    return () => window.clearTimeout(reset);
  }, [menuOpen]);

  return (
    <nav className="replica-menu-nav" aria-label="Primary navigation" ref={navRef}>
      <MenuRow href={dutch ? "/nl/werk/" : "/work/"} label={dutch ? "Werk" : "Work"} revealDelay={0} />
      <div className={`replica-menu-services ${dropdownOpen ? "is-open" : ""}`}>
        <button
          className="replica-menu-row"
          onClick={() => setServicesOpen((value) => !value)}
          style={{ "--replica-menu-row-delay": ".05s" } as CSSProperties}
          type="button"
          aria-expanded={dropdownOpen}
        >
          <PixelGlyph />
          <span className="replica-menu-row__label">{dutch ? "Wat wij doen" : "What we do"}</span>
          <span className="replica-service-toggle" aria-hidden="true"><i /><i /><i /><i /><i /></span>
        </button>
        <div
          className="replica-service-list"
          ref={serviceListRef}
          aria-hidden={!dropdownOpen}
          inert={dropdownOpen ? undefined : true}
        >
          <div>
            {serviceItems.map((item, index) => <MenuRow child href={item.href} key={item.href} label={item.label} revealDelay={index * .05} />)}
          </div>
        </div>
      </div>
      <MenuRow href={dutch ? "/nl/over-ons/" : "/about-us/"} label={dutch ? "Over ons" : "About us"} revealDelay={.1} />
      <MenuRow external href="https://lamalama.homerun.co/" label={dutch ? "Vacatures" : "Careers"} revealDelay={.15} />
      <MenuRow href={dutch ? "/nl/contact/" : "/contact/"} label="Contact" revealDelay={.2} />

      <div className="replica-menu-nav__pitchdeck">
        <ShellMotionButton className="replica-outline-button" label={dutch ? "Ons pitchdeck" : "Our pitchdeck"} onClick={onOpenPitchdeck} />
      </div>
      <div className="replica-menu-nav__actions">
        <ShellMotionButton className="replica-solid-button" href="#cal" label={dutch ? "Plan een gesprek" : "Schedule a call"} />
        <ShellMotionButton className="replica-solid-button" label={dutch ? "Start een project" : "Start a project"} onClick={onOpenBrief} />
      </div>
    </nav>
  );
}

function MenuRow({ child = false, external = false, href, label, revealDelay = 0 }: { child?: boolean; external?: boolean; href: string; label: string; revealDelay?: number }) {
  return (
    <a
      className={`replica-menu-row ${child ? "is-child" : ""}`}
      href={href}
      target={external ? "_blank" : undefined}
      rel={external ? "noopener noreferrer" : undefined}
      style={{ "--replica-menu-row-delay": `${revealDelay}s` } as CSSProperties}
    >
      {child ? <span className="replica-menu-child-dot" aria-hidden="true" /> : null}
      {!child && !external ? <PixelGlyph /> : null}
      <span className={`replica-menu-row__label ${external ? "" : "has-inner-offset"}`}>{label}</span>
      {external ? <ExternalGlyph /> : null}
    </a>
  );
}

type BriefData = {
  projectTypes: string[];
  name: string;
  email: string;
  company: string;
  message: string;
};

const emptyBrief: BriefData = { projectTypes: [], name: "", email: "", company: "", message: "" };

function ProjectBrief({ dutch, onCancel, preview }: { dutch: boolean; onCancel: () => void; preview?: BriefPreviewState }) {
  const [step, setStep] = useState(() => Math.min(4, Math.max(0, preview?.step ?? 0)));
  const [data, setData] = useState<BriefData>(() => ({ ...emptyBrief, ...preview?.data }));
  const [error, setError] = useState(preview?.error ?? "");
  const [submitted, setSubmitted] = useState(preview?.submitted ?? false);
  const scrollRef = useRef<HTMLDivElement>(null);
  const rootRef = useRef<HTMLDivElement | HTMLFormElement>(null);
  const fieldRefs = useRef<Array<HTMLDivElement | null>>([]);

  const labels = dutch
    ? ["Wat voor project?", "Wat is je naam?", "Je e-mailadres", "Hoe heet je bedrijf?", "Wat moeten we weten?"]
    : ["What kind of project?", "What's your name?", "Your email", "What is your company's name?", "What should we know?"];

  useLayoutEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    return enhanceSourceButtons(root);
  }, [dutch, step, submitted]);

  const validate = () => {
    const valid = [data.projectTypes.length > 0, data.name.trim().length > 0, /^\S+@\S+\.\S+$/.test(data.email), true, data.message.trim().length > 0][step];
    setError(valid ? "" : (dutch ? "Dit veld is verplicht" : step === 0 ? "Select at least one option" : "This field is required"));
    return valid;
  };

  const moveTo = (next: number) => {
    setStep(next);
    setError("");
    window.setTimeout(() => fieldRefs.current[next]?.scrollIntoView({ behavior: "smooth", block: "center" }), 40);
  };

  const advance = () => {
    if (!validate()) return;
    if (step === 4) {
      setSubmitted(true);
      scrollRef.current?.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    moveTo(step + 1);
  };

  const onSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    advance();
  };

  if (submitted) {
    return (
      <div className="replica-brief replica-brief--message" ref={rootRef}>
        <div className="replica-brief__status is-success" />
        <div><p>{dutch ? "Je hebt onze dag gemaakt." : "You just made our day."}</p><p>{dutch ? "We nemen snel contact op." : "Now let’s see what we can make together. We’ll be in touch."}</p></div>
        <div className="replica-brief__buttons"><ShellMotionButton className="replica-solid-button" label="Close" onClick={onCancel} /></div>
      </div>
    );
  }

  return (
    <form className="replica-brief" onSubmit={onSubmit} ref={rootRef}>
      <div className="replica-brief__progress"><i style={{ transform: `scaleX(${(step + 1) / 5})` }} /></div>
      <div className="replica-brief__fields" ref={scrollRef}>
        <div className={`replica-brief__field ${step === 0 ? "is-active" : ""}`} ref={(node) => { fieldRefs.current[0] = node; }}>
          <span className="replica-brief__label">{labels[0]}</span>
          <div className="replica-brief__choices">
            {["Website", "Branding", "E-commerce", "Marketing"].map((type) => (
              <label key={type}><input checked={data.projectTypes.includes(type)} onChange={() => setData((current) => ({ ...current, projectTypes: current.projectTypes.includes(type) ? current.projectTypes.filter((item) => item !== type) : [...current.projectTypes, type] }))} type="checkbox" /><span>{type}</span></label>
            ))}
          </div>
          {step === 0 && error ? <small>{error}</small> : null}
        </div>
        <BriefInput active={step === 1} error={step === 1 ? error : ""} inputRef={(node) => { fieldRefs.current[1] = node; }} label={labels[1]} placeholder="Jane Doe" value={data.name} onChange={(value) => setData((current) => ({ ...current, name: value }))} />
        <BriefInput active={step === 2} error={step === 2 ? error : ""} inputRef={(node) => { fieldRefs.current[2] = node; }} label={labels[2]} placeholder="you@company.com" type="email" value={data.email} onChange={(value) => setData((current) => ({ ...current, email: value }))} />
        <BriefInput active={step === 3} inputRef={(node) => { fieldRefs.current[3] = node; }} label={`${labels[3]} ${dutch ? "(optioneel)" : "(optional)"}`} placeholder="Acme Inc." value={data.company} onChange={(value) => setData((current) => ({ ...current, company: value }))} />
        <div className={`replica-brief__field ${step === 4 ? "is-active" : ""}`} ref={(node) => { fieldRefs.current[4] = node; }}>
          <label className="replica-brief__label" htmlFor="brief-message">{labels[4]}</label>
          <textarea id="brief-message" value={data.message} onChange={(event) => setData((current) => ({ ...current, message: event.target.value }))} placeholder="Goals, timeline, budget - whatever you've got" />
          {step === 4 && error ? <small>{error}</small> : null}
        </div>
      </div>
      <div className="replica-brief__buttons">
        <ShellMotionButton className="replica-outline-button" key={step === 0 ? "cancel" : "back"} label={step === 0 ? "Cancel" : "Back"} onClick={step === 0 ? onCancel : () => moveTo(step - 1)} />
        <ShellMotionButton className="replica-solid-button" key={step === 4 ? "submit" : "next"} label={step === 4 ? "Submit" : "Next"} type="submit" />
      </div>
    </form>
  );
}

function BriefInput({ active, error = "", inputRef, label, onChange, placeholder, type = "text", value }: { active: boolean; error?: string; inputRef: (node: HTMLDivElement | null) => void; label: string; onChange: (value: string) => void; placeholder: string; type?: string; value: string }) {
  const id = `brief-${label.toLowerCase().replace(/[^a-z]+/g, "-")}`;
  return (
    <div className={`replica-brief__field ${active ? "is-active" : ""}`} ref={inputRef}>
      <label className="replica-brief__label" htmlFor={id}>{label}</label>
      <input id={id} onChange={(event) => onChange(event.target.value)} placeholder={placeholder} type={type} value={value} />
      {error ? <small>{error}</small> : null}
    </div>
  );
}

function DesktopContactCard({ dutch }: { dutch: boolean }) {
  const cardRef = useRef<HTMLAnchorElement>(null);
  useLayoutEffect(() => {
    const card = cardRef.current;
    if (!card) return;
    const cleanupButtons = enhanceSourceButtons(card);
    const previousOpacity = card.style.opacity;
    const previousPointerEvents = card.style.pointerEvents;
    card.style.opacity = "0";
    card.style.pointerEvents = "none";
    let frame = 0;
    let entrance: Animation | null = null;
    const waitForLoader = () => {
      if (document.querySelector(".replica-loader")) {
        frame = requestAnimationFrame(waitForLoader);
        return;
      }
      card.style.pointerEvents = "auto";
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        card.style.opacity = "1";
        return;
      }
      entrance = card.animate([{ opacity: 0 }, { opacity: 1 }], {
        duration: 950,
        easing: "cubic-bezier(.165, .84, .44, 1)",
        fill: "both",
      });
      entrance.addEventListener("finish", () => {
        card.style.opacity = "1";
        entrance?.cancel();
        entrance = null;
      }, { once: true });
    };
    frame = requestAnimationFrame(waitForLoader);
    return () => {
      if (frame) cancelAnimationFrame(frame);
      entrance?.cancel();
      card.style.opacity = previousOpacity;
      card.style.pointerEvents = previousPointerEvents;
      cleanupButtons();
    };
  }, [dutch]);

  const label = dutch ? "Contact" : "Get in touch";
  return (
    <a
      className="replica-contact-card"
      data-component="blocks/contact_card"
      href={dutch ? "/nl/contact/" : "/contact/"}
      ref={cardRef}
    >
      <span className="replica-contact-card__backdrop" />
      <span className="replica-contact-card__hover-backdrop js-backdrop" />
      <img src="/media/lars.jpg" alt="" />
      <ShellMonoLabel className="replica-contact-card__hover-label js-contact-card-reveal-hover" label={label} />
      <ShellMonoLabel className="replica-contact-card__label js-contact-card-reveal" label={label} />
    </a>
  );
}

function BottomRail({ dutch, pathname, visible }: { dutch: boolean; pathname: string; visible: boolean }) {
  const [time, setTime] = useState(["--", "--", "--"]);
  const railRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const update = () => setTime(
      new Intl.DateTimeFormat("en-GB", {
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false,
        timeZone: "Europe/Amsterdam",
      }).format(new Date()).split(":"),
    );
    update();
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, []);
  useLayoutEffect(() => {
    const rail = railRef.current;
    if (!rail || !visible) return;
    return enhanceSourceButtons(rail);
  }, [dutch, pathname, visible]);
  return (
    <div className={`replica-bottom-rail js-sticky-bar ${visible ? "is-visible" : ""}`} ref={railRef}>
      <div className="replica-bottom-rail__inner">
        <span>20+ digital freaks</span>
        <span>Amsterdam based</span>
        <span className="replica-bottom-rail__clock">
          <span className="replica-bottom-rail__clock-part">[</span>{" "}
          <span className="replica-bottom-rail__clock-dot" aria-hidden="true"><i /></span>{" "}
          <span className="replica-bottom-rail__clock-part" suppressHydrationWarning>{time[0]}</span>{" "}
          <span className="replica-bottom-rail__clock-part">:</span>{" "}
          <span className="replica-bottom-rail__clock-part" suppressHydrationWarning>{time[1]}</span>{" "}
          <span className="replica-bottom-rail__clock-part">:</span>{" "}
          <span className="replica-bottom-rail__clock-part" suppressHydrationWarning>{time[2]}</span>{" "}
          <span className="replica-bottom-rail__clock-part">]</span>
        </span>
        <span className="replica-bottom-rail__follow">Follow us</span>
        <a className="ll-part--buttons-label" href="https://instagram.com/lamalamaNL" target="_blank" rel="noreferrer"><ShellLabelContents label="instagram" /></a>
        <a className="ll-part--buttons-label" href="https://www.linkedin.com/company/lama-lama/" target="_blank" rel="noreferrer"><ShellLabelContents label="linkedin" /></a>
        <span className="replica-language-switch ll-part--lang-switch" data-component="parts/lang_switch">
          <a className={dutch ? "" : "is-muted"} href={localeHref(pathname, "nl")}><ShellMonoLabel className="js-first-label" label="nl" /></a>
          <a className="replica-language-switch__toggle js-lang-switch-toggle" href={localeHref(pathname, dutch ? "en" : "nl")} aria-label={dutch ? "Switch to English" : "Switch to Nederlands"}><i className={dutch ? "" : "is-right"} /></a>
          <a className={dutch ? "is-muted" : ""} href={localeHref(pathname, "en")}><ShellMonoLabel className="js-second-label" label="en" /></a>
        </span>
      </div>
    </div>
  );
}

function SocialPlus() {
  return (
    <svg aria-hidden="true" viewBox="0 0 7 7" width="7" height="7">
      <path fill="currentColor" d="M3 0h1v7H3z" />
      <path fill="currentColor" d="M7 3v1H0V3z" />
    </svg>
  );
}

function OverlayClose({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <button className="replica-overlay-close replica-icon-button" data-replica-icon-button onClick={onClick} type="button" aria-label={label}>
      <span className="replica-icon-button__backdrop js-backdrop" />
      <span className="replica-icon-button__backdrop-hover js-backdrop-hover" />
      <span className="replica-icon-button__icon js-icon"><i /><i /></span>
      <span className="replica-icon-button__icon replica-icon-button__icon--hover js-icon-hover"><i /><i /></span>
    </button>
  );
}

function PitchdeckIconGlyph({ kind }: { kind: "list" | "toggle" | "close" }) {
  if (kind === "close") {
    return (
      <svg aria-hidden="true" viewBox="0 0 20 20">
        <path fill="currentColor" d="M4 15.314 15.314 4l1.414 1.414L5.414 16.728z" />
        <path fill="currentColor" d="M16.729 15.314 5.415 4 4 5.414l11.313 11.314z" />
      </svg>
    );
  }
  if (kind === "list") {
    return (
      <svg aria-hidden="true" viewBox="0 0 20 20">
        <path fill="currentColor" d="M8 4h10v2H8zM8 9h10v2H8zM8 14h10v2H8zM6 4H2v2h4zM6 9H2v2h4zM6 14H2v2h4z" />
      </svg>
    );
  }
  return (
    <svg aria-hidden="true" viewBox="0 0 20 20">
      <rect className="js-mini-bar" x="2" y="14" width="4" height="2" fill="currentColor" />
      <rect className="js-mini-bar" x="8" y="14" width="4" height="2" fill="currentColor" />
      <rect className="js-mini-bar" x="14" y="14" width="4" height="2" fill="currentColor" />
      <rect width="16" height="2" transform="matrix(1 0 0 -1 2 6)" fill="currentColor" />
      <rect width="16" height="2" transform="matrix(1 0 0 -1 2 11)" fill="currentColor" />
      <rect className="js-bottom-bar" x="2" y="14" width="16" height="2" fill="currentColor" />
    </svg>
  );
}

function PitchdeckIconButton({
  className,
  expanded,
  kind,
  label,
  onClick,
  onMouseEnter,
  preventHover = false,
}: {
  className: string;
  expanded?: boolean;
  kind: "list" | "toggle" | "close";
  label: string;
  onClick: () => void;
  onMouseEnter?: () => void;
  preventHover?: boolean;
}) {
  return (
    <button
      aria-expanded={expanded}
      aria-label={label}
      className={`flex items-center justify-center w-12 h-12 ll-part--buttons-icon z-10 mix-blend-exclusion text-white ${className}`}
      data-component="parts/buttons/icon"
      data-prevent-hover={preventHover ? "" : undefined}
      onClick={onClick}
      onMouseEnter={onMouseEnter}
      type="button"
    >
      <span className="absolute inset-0 h-full w-full bg-white/60 opacity-0 rounded !bg-white js-backdrop-hover" />
      <span className="absolute inset-0 h-full w-full border border-solid border-current opacity-20 rounded js-backdrop" />
      <span className="relative size-5">
        <i className="ll-part--icon relative inset-0 h-full w-full text-current js-icon inline-block">
          <PitchdeckIconGlyph kind={kind} />
        </i>
        <i className="ll-part--icon absolute inset-0 h-full w-full text-black opacity-0 js-icon-hover !text-black inline-block">
          <PitchdeckIconGlyph kind={kind} />
        </i>
      </span>
    </button>
  );
}

function ShowreelOverlay() {
  const actions = useSiteActions();
  const overlayRef = useRef<HTMLElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const progressRef = useRef<HTMLButtonElement>(null);
  const hideTimer = useRef<number | null>(null);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [current, setCurrent] = useState(0);
  const [duration, setDuration] = useState(0);
  const [controlsVisible, setControlsVisible] = useState(true);

  const showControls = useCallback(() => {
    setControlsVisible(true);
    if (hideTimer.current) window.clearTimeout(hideTimer.current);
    hideTimer.current = window.setTimeout(() => setControlsVisible(false), 2000);
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.currentTime = 0;
    video.muted = false;
    setMuted(false);
    void video.play().catch(() => setPlaying(false));
    showControls();
    return () => {
      if (hideTimer.current) window.clearTimeout(hideTimer.current);
      video.pause();
    };
  }, [showControls]);

  useLayoutEffect(() => {
    const overlay = overlayRef.current;
    if (!overlay) return;
    return enhanceSourceButtons(overlay);
  }, [muted, playing]);

  const togglePlaying = () => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused) {
      void video.play();
    } else {
      video.pause();
      setPlaying(false);
    }
    showControls();
  };

  const toggleMute = () => {
    const video = videoRef.current;
    if (!video) return;
    video.muted = !video.muted;
    setMuted(video.muted);
    showControls();
  };

  const seek = (event: ReactMouseEvent<HTMLButtonElement>) => {
    const video = videoRef.current;
    const line = progressRef.current;
    if (!video || !line || !duration) return;
    const bounds = line.getBoundingClientRect();
    video.currentTime = Math.min(1, Math.max(0, (event.clientX - bounds.left) / bounds.width)) * duration;
  };

  return (
    <section className={`replica-video-modal ${controlsVisible ? "show-controls" : ""}`} role="dialog" aria-modal="true" aria-label="Lama Lama showreel" onMouseMove={showControls} ref={overlayRef}>
      <video
        className="replica-video-modal__video"
        onClick={togglePlaying}
        onDurationChange={(event) => setDuration(event.currentTarget.duration || 0)}
        onEnded={() => setPlaying(false)}
        onPlay={() => setPlaying(true)}
        onTimeUpdate={(event) => setCurrent(event.currentTarget.currentTime)}
        playsInline
        preload="metadata"
        ref={videoRef}
        src="/Showreel.mp4"
      >
        <track kind="captions" label="English captions" src="data:text/vtt,WEBVTT%0A%0A" srcLang="en" />
      </video>
      <OverlayClose label="Close video" onClick={actions.close} />
      <div className="replica-video-controls">
        <button className="replica-video-controls__progress" onClick={seek} ref={progressRef} type="button" aria-label="Seek video"><i style={{ transform: `scaleX(${duration ? current / duration : 0})` }} /></button>
        <div className="replica-video-controls__left">
          <button className="replica-video-control-label ll-part--buttons-label" key={playing ? "pause" : "play"} onClick={togglePlaying} type="button"><ShellLabelContents label={playing ? "Pause" : "Play"} plus={false} /></button>
          <span>[ <i /> {formatTime(current)} ] {formatTime(duration)}</span>
        </div>
        <button className="replica-video-control-label ll-part--buttons-label" key={muted ? "unmute" : "mute"} onClick={toggleMute} type="button"><ShellLabelContents label={muted ? "Unmute" : "Mute"} plus={false} /></button>
      </div>
    </section>
  );
}

function formatTime(seconds: number) {
  if (!Number.isFinite(seconds)) return "0:00";
  const whole = Math.max(0, Math.floor(seconds));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}

function PitchdeckOverlay({
  closing,
  hashOpening,
  initialIndex,
  onIndexChange,
}: {
  closing: boolean;
  hashOpening: boolean;
  initialIndex: number;
  onIndexChange: (index: number) => void;
}) {
  const actions = useSiteActions();
  const overlayRef = useRef<HTMLElement>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const slidesRef = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(initialIndex);
  const [thumbnailsOpen, setThumbnailsOpen] = useState(false);
  const thumbnailsRef = useRef<HTMLDivElement>(null);
  const indexRef = useRef(initialIndex);
  const transitionLocked = useRef(false);
  const transitionTimer = useRef<number | null>(null);
  const thumbnailsTimer = useRef<number | null>(null);
  const wheelResetTimer = useRef<number | null>(null);
  const wheelProgress = useRef(0);
  const pointerStart = useRef<{
    x: number;
    y: number;
    leftHalf: boolean;
    ignored: boolean;
    pointerType: string;
  } | null>(null);
  const railScrollFrame = useRef(0);
  const initialRailFrame = useRef(0);
  const overlayOpacityAnimation = useRef<Animation | null>(null);
  const overlayAnimationStarted = useRef(false);
  const thumbnailsOpenRef = useRef(false);
  const pendingThumbnailFlip = useRef<Map<HTMLElement, DOMRect> | null>(null);
  const thumbnailFlipAnimations = useRef(new Set<Animation>());
  const pitchdeckButtonEnhancer = useRef<ReturnType<typeof enhanceSourceButtons> | null>(null);

  const reducedMotion = () =>
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const desktopVersion = () => window.innerWidth > 1000;
  const desktopLayout = () => window.innerWidth >= 1000;

  const enterActiveSlideControls = useCallback(() => {
    const slide = slidesRef.current?.querySelectorAll<HTMLElement>(
      ".js-pitchdeck-slide",
    )[indexRef.current];
    if (slide) pitchdeckButtonEnhancer.current?.enterWithin(slide);
  }, []);

  const setThumbnailState = useCallback((nextOpen: boolean, flip = true) => {
    if (nextOpen === thumbnailsOpenRef.current) return;
    const overlay = overlayRef.current;
    const wrapper = wrapperRef.current;
    const rail = thumbnailsRef.current;
    if (
      flip &&
      !window.matchMedia("(prefers-reduced-motion: reduce)").matches &&
      overlay &&
      wrapper &&
      rail
    ) {
      const mobileController = window.innerWidth <= 1000;
      const elements = [
        rail,
        wrapper,
        ...(mobileController
          ? rail.querySelectorAll<HTMLElement>(".js-pitchdeck-thumbnail")
          : []),
      ];
      pendingThumbnailFlip.current = new Map(
        elements.map((element) => [element, element.getBoundingClientRect()]),
      );
      for (const animation of thumbnailFlipAnimations.current) animation.cancel();
      thumbnailFlipAnimations.current.clear();
      overlay.classList.add("is-flipping-thumbnails");
    }
    thumbnailsOpenRef.current = nextOpen;
    setThumbnailsOpen(nextOpen);
  }, []);

  useLayoutEffect(() => {
    const firstRects = pendingThumbnailFlip.current;
    if (!firstRects) return;
    pendingThumbnailFlip.current = null;
    const overlay = overlayRef.current;
    const rail = thumbnailsRef.current;
    if (!overlay || !rail) return;
    overlay.classList.add("is-flipping-thumbnails");
    const lastRects = new Map(
      [...firstRects.keys()]
        .filter((element) => element.isConnected)
        .map((element) => [element, element.getBoundingClientRect()]),
    );
    const railFirst = firstRects.get(rail);
    const railLast = lastRects.get(rail) ?? rail.getBoundingClientRect();
    const railScaleX = railFirst && railLast.width ? railFirst.width / railLast.width : 1;
    const railScaleY = railFirst && railLast.height ? railFirst.height / railLast.height : 1;
    const desktopFlip = window.innerWidth > 1000;
    const animations = [...firstRects].flatMap(([element, first]) => {
      if (!element.isConnected) return [];
      const last = lastRects.get(element);
      if (!last) return [];
      if (!last.width || !last.height) return [];
      const nestedInRail = element !== rail && rail.contains(element) && railFirst;
      const deltaX = nestedInRail
        ? (first.x - railFirst.x) / railScaleX - (last.x - railLast.x)
        : first.x - last.x;
      const deltaY = nestedInRail
        ? (first.y - railFirst.y) / railScaleY - (last.y - railLast.y)
        : first.y - last.y;
      const scaleX = nestedInRail
        ? first.width / (last.width * railScaleX)
        : first.width / last.width;
      const scaleY = nestedInRail
        ? first.height / (last.height * railScaleY)
        : first.height / last.height;
      const animation = element.animate(
        [
          {
            transform: `translate(${deltaX}px, ${deltaY}px) scale(${scaleX}, ${scaleY})`,
            transformOrigin: "top left",
            composite: desktopFlip ? "add" : "replace",
          },
          {
            transform: "translate(0, 0) scale(1, 1)",
            transformOrigin: "top left",
            composite: desktopFlip ? "add" : "replace",
          },
        ],
        {
          duration: window.innerWidth > 1000 && thumbnailsOpen ? 750 : 500,
          easing: "cubic-bezier(.16, 1, .3, 1)",
          fill: "both",
        },
      );
      thumbnailFlipAnimations.current.add(animation);
      return [animation];
    });
    if (animations.length === 0) {
      overlay.classList.remove("is-flipping-thumbnails");
      return;
    }
    let remaining = animations.length;
    for (const animation of animations) {
      animation.addEventListener("finish", () => {
        thumbnailFlipAnimations.current.delete(animation);
        animation.cancel();
        remaining -= 1;
        if (remaining === 0) overlay.classList.remove("is-flipping-thumbnails");
      }, { once: true });
    }
  }, [thumbnailsOpen]);

  useLayoutEffect(() => {
    const overlay = overlayRef.current;
    if (!overlay) return;
    const parsedOpacity = Number.parseFloat(getComputedStyle(overlay).opacity);
    const firstRun = !overlayAnimationStarted.current;
    const currentOpacity = firstRun
      ? 0
      : Number.isFinite(parsedOpacity)
        ? parsedOpacity
        : closing
          ? 1
          : 0;
    overlayAnimationStarted.current = true;
    overlayOpacityAnimation.current?.cancel();
    overlay.style.opacity = String(currentOpacity);
    const targetOpacity = closing ? 0 : 1;
    const openingDuration = hashOpening ? 1250 : 850;
    const animation = overlay.animate(
      [{ opacity: currentOpacity }, { opacity: targetOpacity }],
      {
        duration: reducedMotion() ? 0 : closing ? 650 : openingDuration,
        easing: "cubic-bezier(.16, 1, .3, 1)",
        fill: "forwards",
      },
    );
    overlayOpacityAnimation.current = animation;
    animation.addEventListener("finish", () => {
      if (overlayOpacityAnimation.current !== animation) return;
      overlay.style.opacity = String(targetOpacity);
      overlayOpacityAnimation.current = null;
      animation.cancel();
      if (!closing) enterActiveSlideControls();
    }, { once: true });
  }, [closing, enterActiveSlideControls, hashOpening]);

  const clearThumbnailTimer = useCallback(() => {
    if (thumbnailsTimer.current) window.clearTimeout(thumbnailsTimer.current);
    thumbnailsTimer.current = null;
  }, []);

  const positionSlides = useCallback((animate = true) => {
    const slides = slidesRef.current;
    const slide = slides?.querySelectorAll<HTMLElement>(".js-pitchdeck-slide")[
      indexRef.current
    ];
    if (!slides || !slide) return;
    slides.style.transitionDuration =
      animate && !reducedMotion() ? "400ms" : "0ms";
    slides.style.transform = desktopLayout()
      ? `translate3d(0, ${-slide.offsetTop}px, 0)`
      : `translate3d(${-slide.offsetLeft}px, 0, 0)`;
  }, []);

  const animateRailToActive = useCallback((tabIndex: number) => {
    const rail = thumbnailsRef.current;
    const button = rail?.querySelectorAll<HTMLButtonElement>(
      ".js-pitchdeck-thumbnail",
    )[tabIndex];
    if (!rail || !button || desktopVersion()) return;
    cancelAnimationFrame(railScrollFrame.current);
    const start = rail.scrollLeft;
    const destination = Math.max(0, button.offsetLeft - 8);
    const distance = destination - start;
    if (reducedMotion() || Math.abs(distance) < 1) {
      rail.scrollLeft = destination;
      return;
    }
    const started = performance.now();
    const tick = (now: number) => {
      const progress = Math.min(1, (now - started) / 650);
      const eased = progress === 1 ? 1 : 1 - 2 ** (-10 * progress);
      rail.scrollLeft = start + distance * eased;
      if (progress < 1) railScrollFrame.current = requestAnimationFrame(tick);
    };
    railScrollFrame.current = requestAnimationFrame(tick);
  }, []);

  const goTo = useCallback(
    (next: number, direct = false) => {
      const clamped = Math.max(0, Math.min(deckTabs.length - 1, next));
      if (clamped === indexRef.current) return;
      if (transitionLocked.current && !direct) return;
      indexRef.current = clamped;
      setIndex(clamped);
      onIndexChange(clamped);
      if (clamped === deckTabs.length - 1) {
        clearThumbnailTimer();
        setThumbnailState(true);
      }
      if (!reducedMotion()) {
        transitionLocked.current = true;
        if (transitionTimer.current) window.clearTimeout(transitionTimer.current);
        transitionTimer.current = window.setTimeout(() => {
          transitionLocked.current = false;
          transitionTimer.current = null;
          enterActiveSlideControls();
        }, 400);
      } else {
        enterActiveSlideControls();
      }
      window.requestAnimationFrame(() => {
        positionSlides(true);
        animateRailToActive(clamped);
      });
    },
    [animateRailToActive, clearThumbnailTimer, enterActiveSlideControls, onIndexChange, positionSlides, setThumbnailState],
  );

  useLayoutEffect(() => {
    const overlay = overlayRef.current;
    if (!overlay) return;
    const railWidth = thumbnailsRef.current?.scrollWidth ?? 181;
    overlay.style.setProperty("--replica-pitchdeck-rail-width", `${railWidth}px`);
    positionSlides(false);
    const cleanupButtons = enhanceSourceButtons(overlay, { manualEntry: true });
    pitchdeckButtonEnhancer.current = cleanupButtons;
    overlay
      .querySelectorAll<HTMLElement>(".js-pitchdeck-slide")
      .forEach((slide) => slide.removeAttribute("role"));
    const videos = [...overlay.querySelectorAll<HTMLVideoElement>("video")];
    for (const video of videos) video.muted = true;
    initialRailFrame.current = window.requestAnimationFrame(() => {
      setThumbnailState(true);
    });
    return () => {
      cancelAnimationFrame(initialRailFrame.current);
      pitchdeckButtonEnhancer.current = null;
      cleanupButtons();
      for (const video of videos) video.pause();
    };
  }, [positionSlides, setThumbnailState]);

  useEffect(() => {
    const slides = overlayRef.current?.querySelectorAll<HTMLElement>(
      ".js-pitchdeck-slide",
    );
    slides?.forEach((slide, slideIndex) => {
      slide.setAttribute("aria-hidden", slideIndex === index ? "false" : "true");
      for (const video of slide.querySelectorAll<HTMLVideoElement>("video")) {
        if (slideIndex === index && !closing) {
          void video.play().catch(() => undefined);
        } else {
          video.pause();
        }
      }
    });
  }, [closing, index]);

  useEffect(() => {
    clearThumbnailTimer();
    thumbnailsTimer.current = window.setTimeout(() => {
      if (indexRef.current !== deckTabs.length - 1) setThumbnailState(false);
    }, 2500);
    return clearThumbnailTimer;
  }, [clearThumbnailTimer, setThumbnailState]);

  useEffect(() => {
    if (closing) return;
    const onKeyDown = (event: globalThis.KeyboardEvent) => {
      if (closing) return;
      if (event.key === "ArrowRight" || event.key === "ArrowDown") {
        goTo(indexRef.current + 1, true);
      }
      if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
        goTo(indexRef.current - 1, true);
      }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [closing, goTo]);

  useEffect(() => {
    if (closing) return;
    const slides = slidesRef.current;
    if (!slides) return;
    const ignoredTarget = (target: EventTarget | null) => {
      const ignored = target instanceof Element ? target.closest<HTMLElement>("[data-ignore]") : null;
      if (!ignored) return false;
      return ignored.dataset.ignore !== "mobile-only" || window.innerWidth < 600;
    };
    const onWheel = (event: globalThis.WheelEvent) => {
      if (closing) return;
      if (ignoredTarget(event.target)) return;
      event.preventDefault();
      if (transitionLocked.current) return;
      if (!desktopVersion() && Math.abs(event.deltaX) <= Math.abs(event.deltaY)) return;
      const delta = desktopVersion() ? event.deltaY : event.deltaX;
      wheelProgress.current += delta;
      if (wheelResetTimer.current) window.clearTimeout(wheelResetTimer.current);
      wheelResetTimer.current = window.setTimeout(() => {
        wheelProgress.current = 0;
      }, 140);
      const tolerance = desktopLayout() ? 300 : 40;
      if (Math.abs(wheelProgress.current) < tolerance) return;
      goTo(indexRef.current + (wheelProgress.current > 0 ? 1 : -1));
      wheelProgress.current = 0;
    };
    const onPointerDown = (event: globalThis.PointerEvent) => {
      if (closing || transitionLocked.current) {
        pointerStart.current = null;
        return;
      }
      if (ignoredTarget(event.target)) {
        pointerStart.current = {
          x: event.clientX,
          y: event.clientY,
          leftHalf: false,
          ignored: true,
          pointerType: event.pointerType,
        };
        return;
      }
      if (event.pointerType !== "mouse") event.preventDefault();
      pointerStart.current = {
        x: event.clientX,
        y: event.clientY,
        leftHalf:
          event.clientX <
          slides.getBoundingClientRect().left + slides.getBoundingClientRect().width / 2,
        ignored: false,
        pointerType: event.pointerType,
      };
    };
    const onPointerUp = (event: globalThis.PointerEvent) => {
      const start = pointerStart.current;
      pointerStart.current = null;
      if (!start || start.ignored || transitionLocked.current) return;
      if (start.pointerType !== "mouse") event.preventDefault();
      const deltaX = event.clientX - start.x;
      const deltaY = event.clientY - start.y;
      if (desktopVersion()) {
        if (start.pointerType !== "mouse" && Math.abs(deltaY) >= 300) {
          goTo(indexRef.current + (deltaY > 0 ? 1 : -1));
        }
        return;
      }
      const tolerance = desktopLayout() ? 300 : 40;
      if (Math.abs(deltaX) >= tolerance && Math.abs(deltaX) > Math.abs(deltaY)) {
        goTo(indexRef.current + (deltaX < 0 ? 1 : -1));
        return;
      }
      if (Math.abs(deltaY) >= tolerance && Math.abs(deltaY) >= Math.abs(deltaX)) {
        return;
      }
      const bounds = slides.getBoundingClientRect();
      const releasedLeft = event.clientX < bounds.left + bounds.width / 2;
      if (releasedLeft === start.leftHalf) {
        goTo(indexRef.current + (releasedLeft ? -1 : 1));
      }
    };
    const onPointerMove = (event: globalThis.PointerEvent) => {
      const start = pointerStart.current;
      if (start && !start.ignored && start.pointerType !== "mouse") event.preventDefault();
    };
    const cancelPointer = () => {
      pointerStart.current = null;
    };
    slides.addEventListener("wheel", onWheel, { passive: false });
    slides.addEventListener("pointerdown", onPointerDown, { passive: false });
    slides.addEventListener("pointermove", onPointerMove, { passive: false });
    slides.addEventListener("pointerup", onPointerUp, { passive: false });
    slides.addEventListener("pointercancel", cancelPointer);
    return () => {
      slides.removeEventListener("wheel", onWheel);
      slides.removeEventListener("pointerdown", onPointerDown);
      slides.removeEventListener("pointermove", onPointerMove);
      slides.removeEventListener("pointerup", onPointerUp);
      slides.removeEventListener("pointercancel", cancelPointer);
    };
  }, [closing, goTo]);

  useEffect(() => {
    let wasDesktop = desktopVersion();
    const onResize = () => {
      const isDesktop = desktopVersion();
      const overlay = overlayRef.current;
      if (overlay) {
        overlay.style.setProperty(
          "--replica-pitchdeck-rail-width",
          `${thumbnailsRef.current?.scrollWidth ?? 181}px`,
        );
      }
      if (wasDesktop && !isDesktop) setThumbnailState(false, false);
      wasDesktop = isDesktop;
      positionSlides(false);
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [positionSlides, setThumbnailState]);

  useEffect(
    () => () => {
      if (transitionTimer.current) window.clearTimeout(transitionTimer.current);
      if (wheelResetTimer.current) window.clearTimeout(wheelResetTimer.current);
      cancelAnimationFrame(railScrollFrame.current);
      cancelAnimationFrame(initialRailFrame.current);
      overlayOpacityAnimation.current?.cancel();
      for (const animation of thumbnailFlipAnimations.current) animation.cancel();
      thumbnailFlipAnimations.current.clear();
    },
    [],
  );

  const selectThumbnail = (tabIndex: number) => {
    clearThumbnailTimer();
    setThumbnailState(true);
    goTo(tabIndex, true);
  };

  const closeThumbnailsFromCanvas = useCallback((event: { target: EventTarget | null }) => {
    if (window.innerWidth <= 1000 || !thumbnailsOpen) return;
    const target = event.target;
    if (target instanceof Element && target.closest(".js-open-thumbnails,.js-toggle-thumbnails")) return;
    setThumbnailState(false);
  }, [setThumbnailState, thumbnailsOpen]);

  useEffect(() => {
    const wrapper = wrapperRef.current;
    const rail = thumbnailsRef.current;
    if (!wrapper || !rail) return;
    const closeFromWrapper = (event: MouseEvent) => {
      closeThumbnailsFromCanvas(event);
    };
    const openFromRail = () => setThumbnailState(true);
    wrapper.addEventListener("click", closeFromWrapper);
    rail.addEventListener("click", openFromRail);
    return () => {
      wrapper.removeEventListener("click", closeFromWrapper);
      rail.removeEventListener("click", openFromRail);
    };
  }, [closeThumbnailsFromCanvas, setThumbnailState]);

  return (
    <section
      aria-label="Lama Lama pitchdeck"
      aria-modal="true"
      className={`ll-pitchdeck fixed inset-0 flex w-full h-full z-[30] -lg:flex-col -lg:items-stretch js-pitchdeck-container replica-pitchdeck ${thumbnailsOpen ? "thumbs-open" : "thumbs-closed"} ${closing ? "is-closing" : "is-opening"} ${hashOpening ? "is-hash-opening" : ""}`}
      ref={overlayRef}
      role="dialog"
    >
      <div className="absolute inset-0 bg-black/80 backdrop-blur-3xl js-backdrop replica-pitchdeck__backdrop" />
      <div className="ll-slides-container">
        <div
          className="relative w-full h-full lg:ml-auto js-pitchdeck-wrapper replica-pitchdeck__wrapper"
          ref={wrapperRef}
        >
          <div className="relative w-full h-full">
            <div
              className="relative flex gap-4 w-full shrink-0 -lg:h-full -lg:items-stretch -lg:gap-2 lg:flex-col js-pitchdeck-slides replica-pitchdeck__slides"
              dangerouslySetInnerHTML={pitchdeckSlidesInnerHtml}
              ref={slidesRef}
            />
            <PitchdeckIconButton
              className="absolute left-4 top-4 -lg:hidden js-open-thumbnails replica-pitchdeck__open-thumbnails"
              kind="list"
              label="Open slide index"
              onClick={() => setThumbnailState(true)}
              onMouseEnter={() => setThumbnailState(true)}
              preventHover
            />
            <PitchdeckIconButton
              className="absolute top-2 left-2 lg:hidden js-toggle-thumbnails replica-pitchdeck__toggle-thumbnails"
              expanded={thumbnailsOpen}
              kind="toggle"
              label={thumbnailsOpen ? "Collapse slide index" : "Open slide index"}
              onClick={() => {
                clearThumbnailTimer();
                setThumbnailState(!thumbnailsOpenRef.current);
              }}
            />
          </div>
        </div>
      </div>
      <PitchdeckIconButton
        className="ll-close-pitchdeck absolute right-8 top-8 -lg:top-4 -lg:right-4 js-close-pitchdeck"
        kind="close"
        label="Close pitchdeck"
        onClick={actions.close}
      />
      <div
        aria-label="Pitchdeck slides"
        className={`ll-block--pitchdeck-thumbnails js-pitchdeck-thumbnails replica-pitchdeck__thumbs ${thumbnailsOpen ? "" : "--closed"}`}
        onMouseLeave={() => {
          if (desktopVersion()) setThumbnailState(false);
        }}
        ref={thumbnailsRef}
        tabIndex={-1}
      >
        {deckTabs.map((tab, tabIndex) => (
          <button
            className={`ll-slide-thumbnail js-pitchdeck-thumbnail ${tabIndex === index ? "is-active active" : ""}`}
            key={tab.label}
            onClick={(event) => {
              event.stopPropagation();
              selectThumbnail(tabIndex);
            }}
            type="button"
          >
            <img className="ll-part--img !w-7 aspect-square object-cover" src={tab.image} alt="" width="59" height="56" />
            <span className="whitespace-nowrap">{tab.label}</span>
          </button>
        ))}
      </div>
    </section>
  );
}
export function OpenProjectButton({ children = "Start a project", className = "", onClickOverride }: { children?: ReactNode; className?: string; onClickOverride?: () => void }) {
  const actions = useSiteActions();
  return <button className={className} onClick={onClickOverride ?? (() => actions.open("brief"))} type="button">{children}</button>;
}

export function OpenPitchdeckButton({ children = "Our pitchdeck", className = "" }: { children?: ReactNode; className?: string }) {
  const actions = useSiteActions();
  return <button className={className} onClick={() => actions.open("pitchdeck")} type="button">{children}</button>;
}
