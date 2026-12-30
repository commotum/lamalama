"use client";

import { usePathname } from "next/navigation";
import { MiniCard } from "./mini-card";
import { Icon, Text, Video } from "./elements";
import { MultiStepForm, projectBrief, type FormPreviewState } from "./forms";
import {
  ActionGroup, Button, Clock, Disclosure, LabelContents, Link, OverlayClose, Switch,
} from "./shell-controls";
import { VideoPlayer } from "./video-player";
import { deckTabs } from "@/src/data/deck-tabs";
import { pixelPath } from "@/src/data/pixel-icons";
import type { ReplicaHeaderIcon as HeaderIcon } from "@/src/replica-kit/types";
import { pitchdeckSlidesMarkup } from "@/src/data/pitchdeck-slides";
import { enhanceSourceButtons } from "@/src/replica-kit/enhance-source-buttons";
import {
  createContext,
  type CSSProperties,
  type ComponentPropsWithRef,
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
type HeaderChrome = { label: string; icon: HeaderIcon; theme: "dark" | "light" };
const showreel = {
  label: "Lama Lama showreel",
  src: "/Showreel.mp4",
  children: <track kind="captions" label="English captions" src="data:text/vtt,WEBVTT%0A%0A" srcLang="en" />,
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
  if (pathname.startsWith("/nl/")) return pathname;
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

export function CoreSiteShell({ children, pathname, preview = false, briefPreview }: {
  children: ReactNode; pathname: string; preview?: boolean; briefPreview?: FormPreviewState;
}) {
  const dutch = pathname.startsWith("/nl");
  const [menuOpen, setMenuOpen] = useState(false);
  const [menuMode, setMenuMode] = useState<MenuMode>("navigation");
  const [overlay, setOverlay] = useState<FullscreenOverlay>(null);
  const [overlayClosing, setOverlayClosing] = useState(false);
  const [pitchdeckIndex, setPitchdeckIndex] = useState(0);
  const [pitchdeckHashOpening, setPitchdeckHashOpening] = useState(false);
  const pendingMenuMode = useRef<MenuMode | null>(null);
  const [loading, setLoading] = useState(!preview);
  const [progress, setProgress] = useState(0);
  const [bottomRailVisible, setBottomRailVisible] = useState(false);
  const [headerChrome, setHeaderChrome] = useState<HeaderChrome>({
    label: dutch ? "JE BENT ER" : "YOU MADE IT",
    icon: "logo",
    theme: "dark",
  });

  useEffect(() => {
    if (preview) return;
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
  }, [preview]);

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
          onOpenPitchdeck={() => open("pitchdeck")}
          onOpenShowreel={() => open("reel")}
          dutch={dutch}
          preview={preview}
          briefPreview={preview ? briefPreview : undefined}
          headerChrome={headerChrome}
          menuMode={menuMode}
          menuOpen={menuOpen}
          showMiniCard={!["/contact", "/nl/contact"].includes(pathname.replace(/\/$/, ""))}
          setMenuMode={setMenuMode}
          setMenuOpen={setMenuOpen}
        />
        <div id="content" className="replica-content">{children}</div>
        <BottomRail dutch={dutch} pathname={pathname} visible={bottomRailVisible} />
        {overlay === "reel" ? <VideoPlayer {...showreel} onClose={close} /> : null}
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

type SlideNavigationProps = Omit<ComponentPropsWithRef<"div">, "onSelect" | "children"> & {
  slides?: readonly { label: string; image: string }[];
  index: number;
  onSelect: (index: number) => void;
  single?: boolean;
  current?: boolean;
};

export function SlideNavigation({ slides = deckTabs, index, onSelect, single = false, current = true, ...props }: SlideNavigationProps) {
  return (
    <div role="group" aria-label="Pitchdeck slides" {...props} data-ui="Slide Navigation">
      {slides.map((tab, tabIndex) => single && tabIndex !== index ? null : (
        <MiniCard
          key={tab.label}
          image={tab.image}
          label={tab.label}
          current={current && tabIndex === index}
          onClick={(event: React.MouseEvent<HTMLButtonElement>) => {
            event.stopPropagation();
            onSelect(tabIndex);
          }}
        />
      ))}
    </div>
  );
}

type SpecimenOptions = {
  piece: string;
  overlay?: string;
  solid: boolean;
  menu?: "Closed" | "Open" | "Services" | "Project brief";
  label?: string;
  icon?: HeaderIcon;
  dutch?: boolean;
  contact?: boolean;
  socialRail?: boolean;
  progress?: number;
  brief?: FormPreviewState;
  slide?: number;
  current?: boolean;
  onSlide?: (index: number) => void;
  onSectionSlide?: (index: number) => void;
  thumbnails?: boolean;
  opened?: boolean;
  previewControls?: boolean;
  inlineSwitch?: boolean;
  autoPlay?: boolean;
};

export function ReplicaGlobalSpecimen({ demo, options }: {
  demo: string; options: SpecimenOptions;
}) {
  const dutch = !!options.dutch;
  const pitchdeck = demo === "pitchdeck" || demo === "pitchdeck-control";
  const [menuOpen, setMenuOpen] = useState(options.menu
    ? options.menu !== "Closed"
    : demo === "brief-form" || (pitchdeck && !options.opened));
  const [menuMode, setMenuMode] = useState<MenuMode>(
    demo === "brief-form" || options.menu === "Project brief" ? "brief" : "navigation",
  );
  const [activeOverlay, setActiveOverlay] = useState<"pitchdeck" | "reel" | null>(() => {
    if (pitchdeck && options.opened || options.overlay === "Pitchdeck") return "pitchdeck";
    if (demo === "video-player" || options.overlay === "Showreel") return "reel";
    return null;
  });
  const [loaderProgress, setLoaderProgress] = useState(5);
  const [briefSession, setBriefSession] = useState(0);

  useEffect(() => {
    if ((demo !== "loader" && options.overlay !== "Loader") || options.progress !== undefined) return;
    let frame = 0;
    let started = performance.now();
    const tick = (now: number) => {
      if (now - started > 2150) started = now;
      setLoaderProgress(Math.min(100, 5 + Math.round(((now - started) / 1500) * 95)));
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [demo, options.overlay, options.progress]);

  useEffect(() => {
    if (options.menu === "Services") {
      document.querySelector<HTMLButtonElement>('.replica-menu-services button[aria-expanded="false"]')?.click();
    }
  }, [options.menu]);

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

  const buttonRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (buttonRef.current) return enhanceSourceButtons(buttonRef.current);
  }, [options.label, options.solid]);

  let specimen: ReactNode;
  if (demo === "loader" || options.overlay === "Loader") {
    specimen = <IntroLoader progress={options.progress ?? loaderProgress} />;
  } else if (options.piece.startsWith("thumbnail-")) {
    specimen = <SlideNavigation className="replica-pitchdeck__thumbs js-pitchdeck-thumbnails"
      index={options.slide ?? 0} onSelect={(index) => options.onSlide?.(index)}
      single={options.piece === "thumbnail-item"} current={options.current} />;
  } else if (options.piece === "reel-close") {
    specimen = <OverlayClose label="Close video" onClick={() => undefined} />;
  } else if (options.piece === "deck-close") {
    specimen = <PitchdeckIconButton className="relative" kind="close" label="Close pitchdeck" onClick={() => undefined} />;
  } else if (["menu-link", "menu-list", "menu-actions"].includes(options.piece)) {
    specimen = <div className="replica-menu is-open" ref={buttonRef}>
      <PrimaryNavigation dutch={dutch} menuOpen onOpenBrief={() => undefined} onOpenPitchdeck={() => undefined} />
    </div>;
  } else if (options.piece === "navigation") {
    specimen = <ContactMiniCard dutch={dutch} />;
  } else if (options.piece === "button") {
    specimen = (
      <div ref={buttonRef} className="replica-button-specimen">
        <Button variant={options.solid ? "filled" : "outlined"}>{options.label ?? ""}</Button>
      </div>
    );
  } else if (options.brief?.field) {
    specimen = <MultiStepForm {...projectBrief(dutch)} onCancel={() => undefined} preview={options.brief} />;
  } else if (demo === "brief-form" && options.previewControls) {
    specimen = <MultiStepForm key={briefSession} {...projectBrief(dutch)} preview={options.brief}
      onCancel={() => setBriefSession((session) => session + 1)} />;
  } else if (demo === "sticky-bar" || demo === "language" || options.piece === "socials") {
    specimen = <BottomRail dutch={dutch} pathname="/" visible inlineSwitch={options.inlineSwitch} />;
  } else if (activeOverlay === "pitchdeck") {
    specimen = <PitchdeckOverlay closing={false} hashOpening={false} initialIndex={options.slide ?? 0}
      initialThumbnails={options.thumbnails} onSectionSlide={options.onSectionSlide} onIndexChange={() => undefined} />;
  } else if (activeOverlay === "reel") {
    specimen = <VideoPlayer {...showreel} initialMuted={options.previewControls} autoPlay={options.autoPlay} onClose={actions.close} />;
  } else {
    specimen = (
      <GlobalHeader
        onOpenPitchdeck={() => actions.open("pitchdeck")}
        onOpenShowreel={() => actions.open("reel")}
        preview
        briefPreview={options.brief}
        dutch={dutch}
        headerChrome={{ label: options.label ?? "YOU MADE IT", icon: options.icon ?? "logo", theme: "dark" }}
        menuMode={menuMode}
        menuOpen={menuOpen}
        showMiniCard={options.contact ?? false}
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
        {demo === "site-shell" && !activeOverlay && options.overlay !== "Loader" || options.socialRail
          ? <BottomRail dutch={dutch} pathname="/" visible /> : null}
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
  onOpenPitchdeck: () => void;
  onOpenShowreel: () => void;
  briefPreview?: FormPreviewState;
  dutch: boolean;
  preview: boolean;
  headerChrome: HeaderChrome;
  menuMode: MenuMode;
  menuOpen: boolean;
  showMiniCard: boolean;
  setMenuMode: (mode: MenuMode) => void;
  setMenuOpen: (open: boolean | ((current: boolean) => boolean)) => void;
};

export function GlobalHeader({
  onOpenPitchdeck,
  onOpenShowreel,
  briefPreview,
  dutch,
  preview,
  headerChrome,
  menuMode,
  menuOpen,
  showMiniCard,
  setMenuMode,
  setMenuOpen,
}: GlobalHeaderProps) {
  const showReelPreview = menuOpen && menuMode === "navigation";
  // Keep the full movie idle until requested. The open menu uses the small clip.
  const teaser = showReelPreview ? "/Showreel-sticky-preview-480.mp4" : preview ? undefined : showreel.src;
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
    setMenuMode("navigation");
    setMenuOpen(!menuOpen);
  };

  return (
    <header className="ll-header replica-header" data-ui="Global Header">
      <div className={`replica-menu js-menu ${menuOpen ? "is-open" : ""} ${menuMode === "brief" ? "is-form" : ""}`}>
        <div className="replica-menu__glass" />
        <MenuBar home={dutch ? "/nl/" : "/"} label={headerChrome.label} icon={headerChrome.icon}
          open={menuOpen} onToggle={toggleMenu} />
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
                <MultiStepForm {...projectBrief(dutch)} onCancel={() => setMenuMode("navigation")} preview={briefPreview} />
              ) : (
                <PrimaryNavigation
                  dutch={dutch}
                  menuOpen={menuOpen}
                  onOpenBrief={() => setMenuMode("brief")}
                  onOpenPitchdeck={onOpenPitchdeck}
                />
              )}
            </div>
          </div>
        </div>
      </div>

      <Button
        className={`replica-menu-scrim ${menuOpen ? "is-open" : ""}`}
        onClick={() => { setMenuOpen(false); setMenuMode("navigation"); }}
        type="button"
        aria-label="Close navigation"
        tabIndex={menuOpen ? 0 : -1}
      />

      {showMiniCard ? <ContactMiniCard dutch={dutch} /> : null}

      <Button className={`replica-mobile-reel ${showReelPreview ? "is-visible" : ""}`} inert={!showReelPreview} onClick={onOpenShowreel}>
        <span className="replica-mobile-reel__preview">
          <Video src={teaser} poster={preview && showReelPreview ? "/Showreel-poster.jpg" : undefined}
            autoPlay={showReelPreview} loop muted playsInline preload="none" />
        </span>
        <Text>{dutch ? "Dit zijn wij" : "This is us"}</Text>
      </Button>
    </header>
  );
}

type MenuBarProps = {
  home: string;
  label: string;
  icon: HeaderIcon;
  open: boolean;
  onToggle: () => void;
};

export function MenuBar({ home, label, icon, open, onToggle }: MenuBarProps) {
  const homeLink = useRef<HTMLAnchorElement>(null);
  const [grid, setGrid] = useState(12);
  useLayoutEffect(() => {
    const link = homeLink.current;
    if (!link) return;
    // The original canvas draws 12 whole-pixel cells from the top left.
    // Keep its unused pixels on the right and bottom, even in a scaled preview.
    const observer = new ResizeObserver(([entry]) => {
      const width = entry.contentRect.width;
      const cell = Math.floor(width / 12);
      if (!cell) return;
      const density = window.devicePixelRatio;
      const canvasWidth = Math.floor(width * density) / density;
      setGrid(canvasWidth / cell);
    });
    observer.observe(link);
    return () => observer.disconnect();
  }, []);
  const trigger = {
    onClick: onToggle, "aria-controls": "replica-primary-menu",
    "aria-expanded": open, "aria-label": open ? "Close menu" : "Open menu",
  };
  return (
    <div className="replica-menu__topline" data-ui="Menu Bar">
      <button className="replica-menu__topline-hit" {...trigger} type="button" tabIndex={-1} aria-hidden="true" />
      <Link ref={homeLink} clientRoute className="replica-pixel-logo" href={home} aria-label="Go to Lama Lama homepage">
        <Icon as="svg" width="100%" height="100%" viewBox={`0 0 ${grid} ${grid}`} fill="currentColor">
          <path d={pixelPath(icon)} />
        </Icon>
      </Link>
      <Text className="replica-menu__message">{label}</Text>
      <Button className="replica-hamburger" {...trigger}><i /><i /><i /></Button>
    </div>
  );
}

function PixelGlyph() {
  return (
    <Icon className="replica-pixel-glyph" aria-hidden="true">
      <svg viewBox="0 0 10 10" fill="currentColor">
        <path d="M2 8H0v2h2V8Zm2-2H2v2h2V6Zm2 2H4v2h2V8Zm4 0H8v2h2V8ZM8 6H6v2h2V6ZM6 4H4v2h2V4Zm4 0H8v2h2V4ZM2 4H0v2h2V4Zm6-2H6v2h2V2ZM4 2H2v2h2V2Zm2-2H4v2h2V0ZM2 0H0v2h2V0Zm8 0H8v2h2V0Z" />
      </svg>
    </Icon>
  );
}

function ExternalGlyph() {
  return (
    <Icon className="replica-external-glyph" aria-hidden="true">
      <svg viewBox="0 0 10 10" fill="currentColor">
        <path d="M2 8H0v2h2V8ZM6 0H4v2h2V0Zm4 0H8v2h2V0Zm0 4H8v2h2V4Z" />
      </svg>
    </Icon>
  );
}

export function PrimaryNavigation({ dutch, menuOpen, onOpenBrief, onOpenPitchdeck }: { dutch: boolean; menuOpen: boolean; onOpenBrief: () => void; onOpenPitchdeck: () => void }) {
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
    <nav data-ui="Primary Navigation" className="replica-menu-nav" aria-label="Primary navigation" ref={navRef}>
      <MenuRow href={dutch ? "/nl/werk/" : "/work/"} label={dutch ? "Werk" : "Work"} revealDelay={0} />
      <Disclosure className={`replica-menu-services ${dropdownOpen ? "is-open" : ""}`}
        expanded={dropdownOpen} onExpandedChange={setServicesOpen}
        triggerClassName="replica-menu-row"
        triggerStyle={{ "--replica-menu-row-delay": ".05s" } as CSSProperties}
        trigger={<>
          <PixelGlyph />
          <Text className="replica-menu-row__label">{dutch ? "Wat wij doen" : "What we do"}</Text>
          <Icon className="replica-service-toggle"><i /><i /><i /><i /><i /></Icon>
        </>}>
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
      </Disclosure>
      <MenuRow href={dutch ? "/nl/over-ons/" : "/about-us/"} label={dutch ? "Over ons" : "About us"} revealDelay={.1} />
      <MenuRow external href="https://lamalama.homerun.co/" label={dutch ? "Vacatures" : "Careers"} revealDelay={.15} />
      <MenuRow href={dutch ? "/nl/contact/" : "/contact/"} label="Contact" revealDelay={.2} />

      <div className="replica-menu-nav__pitchdeck">
        <Button variant="outlined" onClick={onOpenPitchdeck}>{dutch ? "Ons pitchdeck" : "Our pitchdeck"}</Button>
      </div>
      <ActionGroup className="replica-menu-nav__actions">
        <Link variant="filled" href="#cal">{dutch ? "Plan een gesprek" : "Schedule a call"}</Link>
        <Button variant="filled" onClick={onOpenBrief}>{dutch ? "Start een project" : "Start a project"}</Button>
      </ActionGroup>
    </nav>
  );
}

function MenuRow({ child = false, external = false, href, label, revealDelay = 0 }: { child?: boolean; external?: boolean; href: string; label: string; revealDelay?: number }) {
  return (
    <Link
      className={`replica-menu-row ${child ? "is-child" : ""}`}
      href={href}
      target={external ? "_blank" : undefined}
      rel={external ? "noopener noreferrer" : undefined}
      style={{ "--replica-menu-row-delay": `${revealDelay}s` } as CSSProperties}
    >
      {child ? <Icon className="replica-menu-child-dot" /> : null}
      {!child && !external ? <PixelGlyph /> : null}
      <Text className={`replica-menu-row__label ${external ? "" : "has-inner-offset"}`}>{label}</Text>
      {external ? <ExternalGlyph /> : null}
    </Link>
  );
}

function ContactMiniCard({ dutch }: { dutch: boolean }) {
  return (
    <MiniCard
      href={dutch ? "/nl/contact/" : "/contact/"}
      image="/media/lars.jpg"
      label={dutch ? "Contact" : "Get in touch"}
    />
  );
}

type BottomRailProps = { dutch: boolean; pathname: string; inlineSwitch?: boolean; visible?: boolean };

export function BottomRail({ visible = true, dutch, pathname, inlineSwitch = false }: BottomRailProps) {
  const en = { label: "en", name: "English", href: localeHref(pathname, "en") };
  const nl = { label: "nl", name: "Nederlands", href: localeHref(pathname, "nl") };
  const railRef = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (railRef.current && visible) return enhanceSourceButtons(railRef.current);
  }, [dutch, pathname, inlineSwitch, visible]);
  return (
    <div className={`replica-bottom-rail js-sticky-bar ${visible ? "is-visible" : ""}`} data-ui="Bottom Rail" ref={railRef}>
      <div className="replica-bottom-rail__inner">
        <Text>20+ digital freaks</Text>
        <Text>Amsterdam based</Text>
        <Clock />
        <Text className="replica-bottom-rail__follow">Follow us</Text>
        <Link className="ll-part--buttons-label" href="https://instagram.com/lamalamaNL" target="_blank" rel="noreferrer">
          <LabelContents label="instagram" />
        </Link>
        <Link className="ll-part--buttons-label" href="https://www.linkedin.com/company/lama-lama/" target="_blank" rel="noreferrer">
          <LabelContents label="linkedin" />
        </Link>
        <Switch label={dutch ? "Taal" : "Language"} options={inlineSwitch ? [nl, en] : [en, nl]}
          active={dutch === inlineSwitch ? 0 : 1} />
      </div>
    </div>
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
    <Button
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
        <Icon as="i" className="ll-part--icon relative inset-0 h-full w-full text-current js-icon inline-block">
          <PitchdeckIconGlyph kind={kind} />
        </Icon>
        <Icon as="i" className="ll-part--icon absolute inset-0 h-full w-full text-black opacity-0 js-icon-hover !text-black inline-block">
          <PitchdeckIconGlyph kind={kind} />
        </Icon>
      </span>
    </Button>
  );
}

function PitchdeckOverlay({
  closing,
  hashOpening,
  initialIndex,
  initialThumbnails,
  onSectionSlide,
  onIndexChange,
}: {
  closing: boolean;
  hashOpening: boolean;
  initialIndex: number;
  initialThumbnails?: boolean;
  onSectionSlide?: (index: number) => void;
  onIndexChange: (index: number) => void;
}) {
  const actions = useSiteActions();
  const overlayRef = useRef<HTMLElement>(null);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const slidesRef = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(initialIndex);
  const [thumbnailsOpen, setThumbnailsOpen] = useState(!!onSectionSlide && !!initialThumbnails);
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
  const thumbnailsOpenRef = useRef(thumbnailsOpen);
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
      // The inspector can target an offscreen thumbnail immediately. A FLIP
      // transform temporarily disables the phone rail's native scrolling.
      flip && !onSectionSlide &&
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
  }, [onSectionSlide]);

  useLayoutEffect(() => {
    const rail = thumbnailsRef.current;
    if (onSectionSlide && rail && !desktopVersion()) {
      // A direct visit skips the usual animated move to the active tab.
      const active = rail.querySelector<HTMLElement>('[aria-current="true"]');
      if (active) rail.scrollLeft = Math.max(0, active.offsetLeft - 8);
      return;
    }
    const firstRects = pendingThumbnailFlip.current;
    if (!firstRects) return;
    pendingThumbnailFlip.current = null;
    const overlay = overlayRef.current;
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
  }, [thumbnailsOpen, onSectionSlide]);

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
      // A section visit owns both the URL and the active slide. Reuse the
      // deck's gesture thresholds without moving the old slide independently.
      if (onSectionSlide) return onSectionSlide(clamped);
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
    [animateRailToActive, clearThumbnailTimer, enterActiveSlideControls, onIndexChange, onSectionSlide, positionSlides, setThumbnailState],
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
      setThumbnailState(initialThumbnails ?? true);
    });
    return () => {
      cancelAnimationFrame(initialRailFrame.current);
      pitchdeckButtonEnhancer.current = null;
      cleanupButtons();
      for (const video of videos) video.pause();
    };
  }, [initialThumbnails, positionSlides, setThumbnailState]);

  useEffect(() => {
    const slides = overlayRef.current?.querySelectorAll<HTMLElement>(
      ".js-pitchdeck-slide",
    );
    slides?.forEach((slide, slideIndex) => {
      slide.setAttribute("aria-hidden", slideIndex === index ? "false" : "true");
      if (onSectionSlide) slide.inert = slideIndex !== index;
      for (const video of slide.querySelectorAll<HTMLVideoElement>("video")) {
        if (slideIndex === index && !closing) {
          void video.play().catch(() => undefined);
        } else {
          video.pause();
        }
      }
    });
  }, [closing, index, onSectionSlide]);

  useEffect(() => {
    clearThumbnailTimer();
    if (initialThumbnails !== undefined) return;
    thumbnailsTimer.current = window.setTimeout(() => {
      if (indexRef.current !== deckTabs.length - 1) setThumbnailState(false);
    }, 2500);
    return clearThumbnailTimer;
  }, [clearThumbnailTimer, initialThumbnails, setThumbnailState]);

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
    // The slide strip translates left on phone. Its static wrapper keeps
    // left and right taps relative to the visible page on every slide.
    const tapArea = onSectionSlide && wrapperRef.current ? wrapperRef.current : slides;
    const ignoredTarget = (target: EventTarget | null) => {
      if (onSectionSlide && target instanceof Element && target.closest("a, button")) return true;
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
          tapArea.getBoundingClientRect().left + tapArea.getBoundingClientRect().width / 2,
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
      const bounds = tapArea.getBoundingClientRect();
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
  }, [closing, goTo, onSectionSlide]);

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
    if (onSectionSlide) {
      if (tabIndex === index && !initialThumbnails) setThumbnailState(false);
      else onSectionSlide(tabIndex);
      return;
    }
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
      <SlideNavigation
        index={index}
        onSelect={selectThumbnail}
        className={`ll-block--pitchdeck-thumbnails js-pitchdeck-thumbnails replica-pitchdeck__thumbs ${thumbnailsOpen ? "" : "--closed"}`}
        onMouseLeave={() => {
          // In Sections, moving back to the index must leave the rail open.
          if (desktopVersion() && !onSectionSlide) setThumbnailState(false);
        }}
        ref={thumbnailsRef}
        tabIndex={-1}
      />
    </section>
  );
}
