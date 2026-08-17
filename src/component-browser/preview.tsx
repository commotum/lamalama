"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  getPreviewBinding,
  getSourceFamily,
  inventoryById,
  type InventoryEntry,
  type PreviewTheme,
} from "./catalog";
import { extractSourceComponentMarkup, SourceFragment } from "@/src/replica-kit";

export type ComponentPreviewProps = {
  view: "inventory" | "source";
  id?: string;
  family?: string;
  page?: string;
  index?: number;
  theme?: PreviewTheme;
};

type SourceSelection = {
  family: string;
  pageUrl: string;
  pageFile: string;
  index: number;
  selector?: string;
  selectorOccurrence?: number;
};

const subscribeToHydration = () => () => undefined;
const getHydratedSnapshot = () => true;
const getServerHydratedSnapshot = () => false;

function normalizePageFile(value: string | undefined) {
  return value?.replace(/^\/source-pages\//, "") || undefined;
}

function resolveSourceSelection({ view, id, family, page, index }: ComponentPreviewProps): SourceSelection | null {
  const binding = view === "inventory" && id ? getPreviewBinding(id) : undefined;
  if (binding?.type === "demo") return null;
  const familyName = view === "source" ? family : binding?.type === "source" ? binding.family : family;
  const familyEntry = getSourceFamily(familyName);
  if (!familyEntry) return null;
  const requestedFile = normalizePageFile(page)
    ?? (binding?.type === "source" ? normalizePageFile(binding.sourceFile) : undefined);
  const sourcePage = familyEntry.pages.find((candidate) => candidate.file === requestedFile) ?? familyEntry.pages[0];
  const requestedIndex = index ?? (binding?.type === "source" ? binding.occurrence : 0);
  return {
    family: familyEntry.component,
    pageUrl: sourcePage.url,
    pageFile: sourcePage.file,
    index: Math.max(0, Math.min(Number.isFinite(requestedIndex) ? requestedIndex : 0, sourcePage.count - 1)),
    selector: binding?.type === "source" ? binding.selector : undefined,
    selectorOccurrence: binding?.type === "source" ? binding.selectorOccurrence : undefined,
  };
}

export function ComponentPreview(props: ComponentPreviewProps) {
  const theme = props.theme === "light" ? "light" : "dark";
  const entry = props.id ? inventoryById.get(props.id) : undefined;
  const binding = props.view === "inventory" && props.id ? getPreviewBinding(props.id) : undefined;
  const sourceSelection = resolveSourceSelection(props);

  if (props.view === "inventory" && entry && binding?.type === "demo") {
    return (
      <PreviewBoundary entry={entry} family={binding.families[0]} id={entry.id} theme={theme}>
        <SemanticDemo demo={binding.demo} entry={entry} preset={binding.preset} />
      </PreviewBoundary>
    );
  }

  if (!sourceSelection) {
    return (
      <main
        className="component-preview component-preview--error"
        data-component-preview
        data-inventory-id={props.id}
        data-preview-ready="false"
        data-source-family={props.family}
        data-theme={theme}
      >
        <div data-preview-error>That specimen is not registered.</div>
      </main>
    );
  }

  return (
    <SourceSpecimen
      entry={entry}
      id={props.id}
      key={`${sourceSelection.family}:${sourceSelection.pageFile}:${sourceSelection.index}:${sourceSelection.selector ?? ""}:${sourceSelection.selectorOccurrence ?? 0}`}
      selection={sourceSelection}
      theme={theme}
    />
  );
}

function PreviewBoundary({
  children,
  entry,
  family,
  id,
  theme,
}: {
  children: React.ReactNode;
  entry?: InventoryEntry;
  family?: string;
  id?: string;
  theme: PreviewTheme;
}) {
  const hydrated = useSyncExternalStore(
    subscribeToHydration,
    getHydratedSnapshot,
    getServerHydratedSnapshot,
  );
  return (
    <main
      aria-label={entry ? `${entry.id} ${entry.name} specimen` : `${family ?? "Component"} specimen`}
      className="component-preview"
      data-component-preview
      data-inventory-id={id}
      data-preview-ready={hydrated ? "true" : "false"}
      data-source-family={family}
      data-theme={theme}
      onClickCapture={(event) => {
        const target = event.target instanceof Element ? event.target : null;
        if (target?.closest("a")) event.preventDefault();
      }}
      onSubmitCapture={(event) => event.preventDefault()}
    >
      <div className="component-preview__stage">{children}</div>
    </main>
  );
}

function cropSourceMarkup(markup: string, selector: string | undefined, occurrence = 0) {
  const template = document.createElement("template");
  template.innerHTML = markup.trim();
  for (const video of template.content.querySelectorAll("video")) {
    video.setAttribute("autoplay", "");
    video.setAttribute("loop", "");
    video.setAttribute("muted", "");
    video.setAttribute("playsinline", "");
    video.setAttribute("preload", "auto");
  }
  if (!selector) return template.innerHTML;
  const root = template.content.firstElementChild;
  const candidates: Element[] = [];
  if (root?.matches(selector)) candidates.push(root);
  for (const candidate of template.content.querySelectorAll(selector)) {
    if (candidate !== root) candidates.push(candidate);
  }
  const selected = candidates[occurrence];
  if (!selected) throw new Error(`Selector “${selector}” occurrence ${occurrence + 1} was not found`);
  return selected.outerHTML;
}

function SourceSpecimen({
  entry,
  id,
  selection,
  theme,
}: {
  entry?: InventoryEntry;
  id?: string;
  selection: SourceSelection;
  theme: PreviewTheme;
}) {
  const [markup, setMarkup] = useState("");
  const [error, setError] = useState("");
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    void fetch(selection.pageUrl, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error(`Source fixture returned ${response.status}`);
        return response.text();
      })
      .then((html) => {
        const fragments = extractSourceComponentMarkup(html, selection.family);
        const fragment = fragments[selection.index];
        if (!fragment) throw new Error(`Occurrence ${selection.index + 1} was not found in ${selection.pageFile}`);
        setMarkup(cropSourceMarkup(fragment, selection.selector, selection.selectorOccurrence));
      })
      .catch((reason: unknown) => {
        if (controller.signal.aborted) return;
        setError(reason instanceof Error ? reason.message : "Unable to load this specimen.");
      });
    return () => controller.abort();
  }, [selection.family, selection.index, selection.pageFile, selection.pageUrl, selection.selector, selection.selectorOccurrence]);

  const handleReady = useCallback((root: HTMLElement) => {
    for (const text of root.querySelectorAll<HTMLElement>(".js-text-reveal, .ll-text-reveal")) {
      text.classList.remove("opacity-0");
      text.style.opacity = "1";
      text.style.transform = "none";
    }
    for (const media of root.querySelectorAll<HTMLElement>(".js-webgl-image, .js-webgl-video, picture, img, video")) {
      media.style.opacity = "1";
      media.style.visibility = "visible";
    }
    setReady(true);
  }, []);

  return (
    <main
      aria-label={entry ? `${entry.id} ${entry.name} specimen` : `${selection.family} specimen`}
      className={`component-preview component-preview--source component-preview--${selection.family.split("/")[0]}`}
      data-component-preview
      data-inventory-id={id}
      data-preview-ready={ready ? "true" : "false"}
      data-source-family={selection.family}
      data-source-file={selection.pageFile}
      data-source-index={selection.index}
      data-source-selector={selection.selector}
      data-source-selector-index={selection.selectorOccurrence}
      data-theme={theme}
      onClickCapture={(event) => {
        const target = event.target instanceof Element ? event.target : null;
        if (target?.closest("a")) event.preventDefault();
      }}
      onSubmitCapture={(event) => event.preventDefault()}
    >
      <div className="component-preview__stage">
        {!markup && !error ? <div className="component-preview__loading">Loading specimen…</div> : null}
        {error ? <div className="component-preview__error" data-preview-error>{error}</div> : null}
        {markup ? (
          <SourceFragment
            component={selection.family}
            html={markup}
            onReady={handleReady}
            theme={theme}
          />
        ) : null}
      </div>
    </main>
  );
}

function DemoAction({ label, arrow = true, onClick }: { label: string; arrow?: boolean; onClick?: () => void }) {
  return (
    <button className="specimen-action" onClick={onClick} type="button">
      <span>{label}</span>{arrow ? <span aria-hidden="true">↗</span> : null}
    </button>
  );
}

function DemoTags({ single = false }: { single?: boolean }) {
  const labels = single ? ["Branding"] : ["Branding", "Experience", "Portfolio"];
  return <div className="specimen-tags">{labels.map((label) => <span key={label}>{label}</span>)}</div>;
}

function SemanticDemo({ demo, entry, preset }: { demo: string; entry: InventoryEntry; preset: string }) {
  const [activeTab, setActiveTab] = useState(0);
  const [menuOpen, setMenuOpen] = useState(preset !== "trigger");
  const [loaderProgress, setLoaderProgress] = useState(5);
  const [loaderComplete, setLoaderComplete] = useState(false);
  const [pitchdeckOpen, setPitchdeckOpen] = useState(preset !== "trigger");
  const [videoOpen, setVideoOpen] = useState(true);
  const [videoPlaying, setVideoPlaying] = useState(true);
  const [videoMuted, setVideoMuted] = useState(true);
  const [elapsed, setElapsed] = useState(0);
  const [duration, setDuration] = useState(0);
  const [briefOpen, setBriefOpen] = useState(true);
  const [briefStep, setBriefStep] = useState(1);
  const [briefResult, setBriefResult] = useState<"" | "success" | "error">("");
  const [cameraActive, setCameraActive] = useState(preset === "back");
  const [dnaLight, setDnaLight] = useState(false);
  const [disclosureOpen, setDisclosureOpen] = useState(false);
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    if (demo !== "loader") return;
    let progress = 5;
    let interval = 0;
    let resetTimer = 0;
    const start = () => {
      interval = window.setInterval(() => {
        progress += 1;
        setLoaderProgress(progress);
        if (progress < 100) return;
        setLoaderComplete(true);
        window.clearInterval(interval);
        resetTimer = window.setTimeout(() => {
          progress = 5;
          setLoaderComplete(false);
          setLoaderProgress(progress);
          start();
        }, 700);
      }, 24);
    };
    start();
    return () => {
      window.clearInterval(interval);
      window.clearTimeout(resetTimer);
    };
  }, [demo]);

  useEffect(() => {
    const video = videoRef.current;
    if (demo !== "video-player" || !video) return;
    const update = () => setElapsed(video.currentTime);
    const updateDuration = () => setDuration(Number.isFinite(video.duration) ? video.duration : 0);
    video.addEventListener("timeupdate", update);
    video.addEventListener("loadedmetadata", updateDuration);
    updateDuration();
    return () => {
      video.removeEventListener("timeupdate", update);
      video.removeEventListener("loadedmetadata", updateDuration);
    };
  }, [demo, videoOpen]);

  const formatTime = (seconds: number) => {
    const minutes = Math.floor(seconds / 60);
    const remainder = Math.floor(seconds % 60);
    return `${String(minutes).padStart(2, "0")}:${String(remainder).padStart(2, "0")}`;
  };

  if (demo === "loader") {
    return <div className={`specimen-loader ${loaderComplete ? "is-complete" : ""}`} aria-label={`Loading progress ${loaderProgress}%`}><strong>{String(loaderProgress).padStart(2, "0")}</strong><span>%</span><small>{loaderComplete ? "Ready" : "Loading Lama Lama"}</small></div>;
  }

  if (demo === "grid") {
    return <div className="specimen-grid" aria-label="Twelve-column grid">{Array.from({ length: 12 }, (_, index) => <i key={index}><span>{String(index + 1).padStart(2, "0")}</span></i>)}</div>;
  }

  if (demo === "site-shell") {
    return <div className="specimen-site-shell"><header><span>[ You made it ]</span><b>LAMA LAMA</b><button type="button">Menu ( + )</button></header><main><small>[ Main template slot ]</small><h1>CONTENT LIVES HERE.</h1></main><footer><span>NL — EN</span><span>23:42:17</span><DemoAction label="Start a project" /></footer></div>;
  }

  if (demo === "sticky-bar") {
    return (
      <div className={`specimen-sticky-bar specimen-sticky-bar--${preset}`}>
        <span>[ {preset === "actions-label" ? "Actions" : "Local time"} ]</span>
        {preset !== "wrapper" ? <><span>23:42:17</span><DemoAction label="Start a project" /></> : <span className="specimen-sticky-bar__frame">Full-screen positioning wrapper</span>}
      </div>
    );
  }

  if (demo === "tag") return <DemoTags single={preset === "default"} />;

  if (demo === "menu-control") {
    return <div className="specimen-state-control"><button aria-expanded={menuOpen} onClick={() => setMenuOpen((value) => !value)} type="button"><span>Menu</span><span>( {menuOpen ? "−" : "+"} )</span></button><small>[ {menuOpen ? "Navigation open" : preset === "close" ? "Navigation dismissed" : "Ready to open"} ]</small></div>;
  }

  if (demo === "menu") {
    return (
      <div className="specimen-menu">
        <button aria-expanded={menuOpen} className="specimen-menu__top" onClick={() => setMenuOpen((value) => !value)} type="button"><span>Menu</span><span>( {menuOpen ? "−" : "+"} )</span></button>
        {menuOpen ? <div className="specimen-menu__body">
          {preset !== "social-links" ? <nav aria-label="Example navigation">{[["Work", "/work/"], ["What we do", "/services/branding/"], ["About us", "/about-us/"], ["Contact", "/contact/"]].map(([label, href], index) => <a href={href} key={label}><span>0{index + 1}</span>{label}</a>)}</nav> : null}
          {preset !== "navigation" ? <div className="specimen-menu__social"><a href="https://instagram.com/lamalamaNL">Instagram ↗</a><a href="https://www.linkedin.com/company/lama-lama/">LinkedIn ↗</a></div> : null}
        </div> : null}
      </div>
    );
  }

  if (demo === "pitchdeck") {
    if (preset === "overlay" && !pitchdeckOpen) return <DemoAction label="Open pitchdeck" onClick={() => setPitchdeckOpen(true)} />;
    const variant = preset === "preview" ? "Welcome" : preset.replaceAll("-", " ");
    return (
      <div className={`specimen-pitchdeck specimen-pitchdeck--${preset}`}>
        {preset === "overlay" ? <button aria-label="Close pitchdeck" className="specimen-pitchdeck__close" onClick={() => setPitchdeckOpen(false)} type="button">( − )</button> : null}
        <aside>{["Welcome", "Who we are", "What we do", "Our vibe", "Core values"].map((label, index) => <button className={index === 0 ? "is-active" : ""} key={label} type="button"><span>0{index + 1}</span>{label}</button>)}</aside>
        <section><small>[ {variant} ]</small><h2>{preset === "multi-list" ? "WHAT WE DO." : "ALL IN OR NOTHING."}</h2>{preset === "split-media" ? <div className="specimen-pitchdeck__split"><div /><p>Independent thinkers, makers and partners in crime.</p></div> : null}{preset === "multi-list" ? <div className="specimen-pitchdeck__lists"><ul><li>Brand strategy</li><li>Visual identity</li><li>Campaigns</li></ul><ul><li>Websites</li><li>Platforms</li><li>E-commerce</li></ul><ul><li>Content</li><li>Performance</li><li>Growth</li></ul></div> : null}{preset === "image-grid" ? <div className="specimen-pitchdeck__images"><i /><i /><i /></div> : null}</section>
      </div>
    );
  }

  if (demo === "pitchdeck-control") {
    return <div className="specimen-state-control"><button aria-expanded={pitchdeckOpen} onClick={() => setPitchdeckOpen((value) => !value)} type="button"><span>About Lama Lama</span><span>( {pitchdeckOpen ? "−" : "+"} )</span></button><small>[ {pitchdeckOpen ? "Pitchdeck open" : preset === "close" ? "Pitchdeck dismissed" : "Ready to open"} ]</small></div>;
  }

  if (demo === "video-player") {
    if (!videoOpen) return <DemoAction label="Open video" onClick={() => setVideoOpen(true)} />;
    const togglePlayback = () => {
      const video = videoRef.current;
      if (!video) return;
      if (video.paused) void video.play().then(() => setVideoPlaying(true)).catch(() => undefined);
      else { video.pause(); setVideoPlaying(false); }
    };
    return <div className={`specimen-video-player specimen-video-player--${preset}`}><video aria-label="Showreel placeholder" autoPlay loop muted={videoMuted} playsInline ref={videoRef} src="/Showreel.mp4"><track kind="captions" label="No dialogue" src="/showreel-captions.vtt" srcLang="en" /></video><div className="specimen-video-player__wash" /><div className="specimen-video-player__controls"><button aria-pressed={!videoPlaying} onClick={togglePlayback} type="button">{videoPlaying ? "Pause" : "Play"}</button><span aria-label="Elapsed time">{formatTime(elapsed)}</span><span>/</span><span aria-label="Duration">{formatTime(duration)}</span><button aria-pressed={!videoMuted} onClick={() => { const next = !videoMuted; setVideoMuted(next); if (videoRef.current) videoRef.current.muted = next; }} type="button">{videoMuted ? "Unmute" : "Mute"}</button><button onClick={() => setVideoOpen(false)} type="button">{preset === "close" || preset === "overlay" ? "Close ( − )" : "Minimize"}</button></div></div>;
  }

  if (demo === "brief-form") {
    if (preset === "success" || preset === "error") return <div className={`specimen-form-state is-${preset}`}><small>[ Project brief ]</small><h2>{preset === "success" ? "THANKS. WE’LL BE IN TOUCH." : "SOMETHING WENT WRONG."}</h2><DemoAction label={preset === "success" ? "Close" : "Try again"} /></div>;
    if (!briefOpen) return <DemoAction label="Open project brief" onClick={() => { setBriefOpen(true); setBriefResult(""); }} />;
    if (briefResult) return <div className={`specimen-form-state is-${briefResult}`}><small>[ Project brief ]</small><h2>{briefResult === "success" ? "THANKS. WE’LL BE IN TOUCH." : "CHECK THE FORM AND TRY AGAIN."}</h2><DemoAction label="Start over" onClick={() => { setBriefResult(""); setBriefStep(1); }} /></div>;
    const multiStep = preset === "step-one";
    const showTypes = preset === "project-types" || preset === "project-type-option" || preset === "modal" || (multiStep && briefStep === 1);
    const showIdentity = ["name-input", "email-input", "company-input", "modal"].includes(preset) || (multiStep && briefStep === 2);
    const showDetails = preset === "details-textarea" || (multiStep && briefStep === 3);
    const labels = preset === "project-type-option" ? ["Branding"] : ["Branding", "Website", "Campaign"];
    const actionLabel = preset === "cancel-action" ? "Cancel" : preset === "submit-action" || (multiStep && briefStep === 3) ? "Get in touch" : "Next";
    const action = () => {
      if (preset === "cancel-action") { setBriefOpen(false); return; }
      if (preset === "submit-action" || (multiStep && briefStep === 3)) { setBriefResult("success"); return; }
      if (preset === "next-action") { setBriefStep(2); return; }
      if (multiStep) setBriefStep((current) => Math.min(3, current + 1));
    };
    return <form className={`specimen-brief specimen-brief--${preset}`}><small>[ Tell us everything{multiStep ? ` · ${briefStep}/3` : ""} ]</small><h2>{preset === "next-action" && briefStep === 2 ? "STEP TWO. KEEP GOING." : preset === "modal" ? "WHAT CAN WE BREAK TOGETHER?" : multiStep && briefStep === 3 ? "THE GOOD STUFF." : "START WITH THE BASICS."}</h2>{showTypes ? <fieldset><legend>What do you need?</legend>{labels.map((label) => <label key={label}><input name="project" type="checkbox" /> {label}</label>)}</fieldset> : null}{showIdentity ? <div className="specimen-brief__fields">{preset !== "email-input" && preset !== "company-input" ? <label>Name<input placeholder="Your name" /></label> : null}{preset !== "name-input" && preset !== "company-input" ? <label>Email<input placeholder="you@company.com" type="email" /></label> : null}{preset === "company-input" || multiStep ? <label>Company, optional<input placeholder="Studio name" /></label> : null}</div> : null}{showDetails ? <div className="specimen-brief__fields"><label>Project details<textarea placeholder="The opportunity, ambition, timing…" /></label></div> : null}<div className="specimen-brief__actions"><DemoAction arrow={false} label={actionLabel} onClick={action} /></div></form>;
  }

  if (demo === "responsive") return <div className="specimen-responsive"><strong>DESKTOP ONLY</strong><span>Resize the preview below 1000px.</span></div>;

  if (demo === "disclosure") return <div className="specimen-disclosure"><button aria-expanded={disclosureOpen} onClick={() => setDisclosureOpen((value) => !value)} type="button"><span>View details</span><span>( {disclosureOpen ? "−" : "+"} )</span></button>{disclosureOpen ? <p>One small control, one clear state change.</p> : null}</div>;

  if (demo === "service-tabs") {
    const tabs = ["Branding", "Websites", "E-commerce", "Marketing"];
    const visibleTabs = preset === "button" ? tabs.slice(0, 1) : tabs;
    return <div className="specimen-service-tabs" role="tablist" aria-label="Services">{visibleTabs.map((label, index) => <button aria-selected={activeTab === index} className={activeTab === index ? "is-active" : ""} key={label} onClick={() => setActiveTab(index)} role="tab" type="button">{label}</button>)}</div>;
  }

  if (demo === "culture-teaser") return <div className={`specimen-culture specimen-culture--${preset}`}><small>[ Culture ]</small>{preset === "complete" ? <div className="specimen-culture__media"><i /><i /></div> : null}{preset !== "attributes" ? <><h2>WE’RE SERIOUS ABOUT THE WORK. NEVER ABOUT OURSELVES.</h2>{preset === "narrative" ? <p>We’re a crew that moves fast, thinks sharp and keeps it real. No comfort zones, no spectators—everyone brings fire and pulls weight.</p> : null}</> : null}{preset !== "narrative" ? <div className="specimen-culture__tags"><span>TEAM</span><span>CULTURE</span><span>MOMENTUM</span></div> : null}</div>;

  if (demo === "navigator") { const items = ["All in", "The work", "Our culture", "Let’s talk"]; const visibleItems = preset === "item" ? items.slice(0, 1) : items; return <div className={`specimen-navigator specimen-navigator--${preset}`}>{visibleItems.map((label, index) => <button key={label} type="button"><span>0{index + 1}</span><b>{label}</b><i /></button>)}</div>; }

  if (demo === "work-hero") return <div className={`specimen-work-hero specimen-work-hero--${preset}`}><small>[ Nothing more, nothing less ]</small><h1>WORK THAT JUST WORKS</h1></div>;

  if (demo === "case-intro") return <div className={`specimen-case-intro specimen-case-intro--${preset}`}>{preset === "shell" ? <div className="specimen-case-intro__top"><DemoAction label="Back to work" /><span>[ Case page shell ]</span></div> : null}<small>[ Jack &amp; AI ]</small><h1>HUMAN INTELLIGENCE. ARTIFICIAL SPEED.</h1>{preset !== "description" ? <DemoTags /> : null}<p>One connected identity and digital experience built to make complex technology feel unmistakably human.</p>{preset === "shell" ? <><div className="specimen-case-intro__media" /><dl className="specimen-case-intro__credits"><dt>Client</dt><dd>Jack &amp; AI</dd><dt>Services</dt><dd>Branding, Experience</dd></dl></> : null}</div>;

  if (demo === "action") return <DemoAction label={preset === "back-to-work" ? "Back to work" : preset === "external-site" ? "Visit website" : "Explore our culture"} />;

  if (demo === "credits") return <dl className={`specimen-credits specimen-credits--${preset}`}><div><dt>Client</dt><dd>Jack &amp; AI</dd></div>{preset !== "row" ? <><div><dt>Strategy</dt><dd>Lama Lama</dd></div><div><dt>Development</dt><dd>Build in Amsterdam</dd></div></> : null}</dl>;

  if (demo === "kpi") return <div className={`specimen-kpi specimen-kpi--${preset}`}>{preset === "grid" ? <><article><strong>62%</strong><span>More qualified traffic</span></article><article><strong>2.4×</strong><span>Conversion uplift</span></article><article><strong>41%</strong><span>Faster load time</span></article></> : <article><strong>{preset === "growth" ? "+184%" : preset === "performance" ? "0.8s" : "2.4×"}</strong><span>{entry.name}</span></article>}</div>;

  if (demo === "about-hero") return <div className={`specimen-about-hero specimen-about-hero--${preset}`}><small>[ About us ]</small><h1>ALL IN OR NOTHING.</h1>{preset !== "headline" ? <p>We’re a close-knit crew of strategists, designers and developers.</p> : null}</div>;

  if (demo === "contact-cta") return <div className="specimen-contact-cta"><small>[ Let’s talk ]</small><h2>GOOD THINGS START WITH A CONVERSATION.</h2><DemoAction label="Start a project" /></div>;

  if (demo === "dna-camera") {
    const showPreview = cameraActive || ["preview", "settings", "control", "appearance"].includes(preset);
    return <div className={`specimen-dna specimen-dna--${preset} ${dnaLight ? "is-light" : ""}`}>{showPreview ? <div className="specimen-dna__pixels" aria-label="Camera grid preview">{Array.from({ length: 96 }, (_, index) => <i key={index} style={{ opacity: 0.15 + ((index * 17) % 80) / 100 }} />)}</div> : <div className="specimen-dna__permission"><h2>JOIN IN OUR DNA.</h2><p>Camera access stays inside this specimen.</p></div>}{preset === "settings" || preset === "control" ? <div className="specimen-dna__settings"><label>Grid size <input aria-label="Grid size" defaultValue="12" max="24" min="4" type="range" /></label>{preset === "settings" ? <label>Contrast <input aria-label="Contrast" defaultValue="65" max="100" min="0" type="range" /></label> : null}</div> : null}<div className="specimen-dna__toolbar"><DemoAction arrow={false} label={showPreview ? "Back to contact" : "Activate camera"} onClick={() => setCameraActive((current) => !current)} /><button aria-label="Toggle appearance" aria-pressed={dnaLight} onClick={() => setDnaLight((current) => !current)} type="button">◐</button></div></div>;
  }

  if (demo === "language") return <div className="specimen-language"><button className={preset === "dutch" ? "" : "is-active"} type="button">EN</button><i /><button className={preset === "dutch" ? "is-active" : ""} type="button">NL</button><p>{preset === "translated" ? "WIJ MAKEN MERKEN DIE HARDER RAKEN." : "WE MAKE BRANDS THAT HIT HARDER."}</p></div>;

  if (demo === "multi-list") return <div className="specimen-multi-list">{[["Strategy", "Positioning", "Research"], ["Design", "Identity", "Campaign"], ["Technology", "Websites", "Platforms"]].map(([title, ...items]) => <section key={title}><h3>{title}</h3>{items.map((item) => <span key={item}>{item}</span>)}</section>)}</div>;

  if (demo === "process") return preset === "intro" ? <div className="specimen-process-intro"><small>[ Our approach ]</small><h2>FROM SHARP THINKING TO WORK THAT WORKS.</h2><p>Four focused stages keep everyone aligned while leaving room for the unexpected.</p></div> : <div className="specimen-process">{["Discover", "Define", "Design", "Deliver"].map((label, index) => <article key={label}><span>0{index + 1}</span><h3>{label}</h3></article>)}</div>;

  if (demo === "platform") return <div className="specimen-platform"><small>[ Built to perform ]</small><h2>{preset === "shopify" ? "SHOPIFY, WITHOUT THE TEMPLATE FEEL." : "THE RIGHT PLATFORM. ZERO DEAD WEIGHT."}</h2></div>;

  if (demo === "feature-pair") return <div className="specimen-feature-pair"><article><span>01</span><h2>AWARD WINNING</h2></article><article><span>02</span><h2>MOBILE FIRST</h2></article></div>;

  return <div className="component-preview__error" data-preview-error>Unknown specimen renderer: {demo}</div>;
}
