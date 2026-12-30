"use client";

import { useEffect, useEffectEvent, useRef, useState, type ReactNode } from "react";
import { inventoryById, getPreviewBinding, getSourceFamily, type InventoryEntry, type PreviewBinding, type PreviewTheme } from "./catalog";
import { Paths, PartName } from "./kitchen/browser";
import { reactName } from "./kitchen/reference";
import { TypeNotes } from "./kitchen/notes";
import { definitions, placeFor, split, storyType } from "./kitchen/catalog";
import { slideLabels } from "../data/deck-tabs";
import { stylesFor, styleOf } from "./kitchen/styles";
import { Anatomy } from "./anatomy";
import { pageRegions } from "./regions";
import { parentsOf, placementHref } from "./composition";
import { canIsolate } from "./capture";
import { demoPiece, parseArgs, withArgs, type Control, type Values } from "./controls";
import { Icon } from "./icons";
import { PropFields, CopyButton, useFrameControls } from "./inspector";
import { Measurements } from "./measurements";
import { LocalLink, navigate } from "./navigation";
import { componentCode, embedCode, reactCode } from "./snippets";
import { storyForId, storyHref, type Story } from "./stories";

export type PlaygroundProps = {
  story: Story;
  params: URLSearchParams;
  theme: PreviewTheme;
};

const viewports = {
  Fluid: [0, 0],
  Responsive: [0, 0],
  Mobile: [390, 844],
  Tablet: [834, 1112],
  Laptop: [1080, 675],
  Desktop: [1440, 900],
  Wide: [3072, 1920],
};
type Viewport = keyof typeof viewports;
const canvases = ["Auto", "Light", "Dark", "Green", "Pink", "Blue", "Red"];
const zoomLevels = [0, .5, .75, 1, 1.25, 1.5, 2];

export function supportsIsolation(entry: InventoryEntry) {
  const binding = getPreviewBinding(entry.id)!;
  return binding.type === "demo" ? !!demoPiece(binding.demo, binding.preset) : canIsolate(entry.id);
}

function canvasTheme(theme: PreviewTheme, canvas: string): PreviewTheme {
  return canvas === "Auto" ? theme : canvas === "Dark" ? "dark" : "light";
}

export function previewUrl(id: string, theme: PreviewTheme, canvas: string, isolated: boolean) {
  const flags = new URLSearchParams({
    view: "inventory", id, theme: canvasTheme(theme, canvas),
    mode: isolated ? "isolated" : "context",
  });
  if (canvas !== "Auto") flags.set("canvas", canvas.toLowerCase());
  return `/library/preview/?${flags}`;
}

export function presetFor(entry: InventoryEntry, isolated: boolean, child?: string): Viewport {
  // Use the breakpoint where the child is actually present in this parent.
  if (child && ["plus-minus-open-close-affordance", "plus-minus-disclosure-affordance", "social-follow-section", "service-detail-panel", "card-websites", "card-marketing", "media-grid", "desktop-mobile-language-selector", "service-link"].includes(child)) return "Mobile";
  if (child && ["next-service-control", "hero-reel", "awards-talk-media-module", "awwwards-talk-video", "about-pitchdeck-preview", "service-deck", "navigation", "call-us-contact-teaser", "contact-person-phone-chip",
    "view-case-link", "external-project-site-link", "project-summary", "phone-link", "email-link", "contact-action-group", "culture-title", "culture-label", "culture-strip"].includes(child)
    && typeof window !== "undefined" && window.innerWidth <= 780) return "Laptop";
  const binding = getPreviewBinding(entry.id);
  if (storyForId.get(entry.id)?.category === "Pages") return "Responsive";
  if (["filters", "actions", "contact-action-group", "footer-callout", "services-callout", "enquiry", "kpi-statistics-grid", "branding-outcome-metrics-variant", "website-performance-metrics-variant", "marketing-growth-metrics-variant"].includes(entry.id)) return "Fluid";
  if (binding?.type === "demo") {
    if (isolated || ["element", "menu", "menu-control", "loader", "video-player", "brief-form"].includes(binding.demo)) return "Fluid";
  } else if (isolated && storyForId.get(entry.id)?.key !== "project-row") {
    return "Fluid";
  }
  if (binding?.type === "page" && binding.viewport === "mobile" || ["media-grid", "service-detail-panel"].includes(entry.id)) return "Mobile";
  return "Responsive";
}

function viewportLabel(name: Viewport) {
  return name === "Fluid" ? "Fluid · Actual size" : name === "Responsive" ? "Responsive · Fit width" :
    `${name} · ${viewports[name].join(" × ")}`;
}

// A page preview has the editor and inspector on either side. Fit a desktop
// canvas inside that space instead of forcing every page onto the 1000px
// breakpoint. Explicit viewport presets and Fluid keep their exact dimensions.
function frameSize(viewport: Viewport, available: number[], desktop: boolean, fullPage: boolean) {
  if (viewport === "Fluid") return available;
  if (viewport !== "Responsive") return viewports[viewport];
  const [width, height] = available;
  if (!width || !desktop) return available;
  const target = Math.max(width, fullPage ? viewports.Desktop[0] : 1000);
  const scaledHeight = Math.floor(height * target / width);
  // Keep shallow editor panels from turning a full page into a banner.
  return [target, fullPage ? Math.max(scaledHeight, Math.ceil(target / 2)) : scaledHeight];
}

// The Gallery and style comparisons cannot scroll inside a tile. Fit the
// entire isolated specimen there, using the same measurements in the editor.
const fluidHeights: Partial<Record<Story["key"], number>> = {
  card: 480, "stacking-panel": 430, "primary-navigation": 490, enquiry: 280, callout: 240,
};

export function ScaledCanvas({ children, viewport, zoom, onWidth, story }: {
  children: ReactNode; viewport: Viewport; zoom: number; onWidth?: (width: number) => void; story: Story;
}) {
  const container = useRef<HTMLDivElement>(null);
  const [available, setAvailable] = useState([0, 0, 0]);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => {
      setAvailable([Math.floor(entry.contentRect.width), Math.floor(entry.contentRect.height), window.innerWidth]);
    });
    observer.observe(container.current!);
    return () => observer.disconnect();
  }, []);
  const [width, frameHeight] = frameSize(viewport, available, available[2] > 780, story.category === "Pages");
  const height = viewport === "Fluid" ? Math.max(frameHeight, fluidHeights[story.key] ?? 0) : frameHeight;
  useEffect(() => { if (width) onWidth?.(width); }, [width, onWidth]);
  const fit = width && height ? Math.min(1, available[0] / width, available[1] / height) : 1;
  const scale = zoom || fit;
  return (
    <div className="ds-canvas" ref={container} data-viewport={viewport}>
      {available[0] > 0 && available[1] > 0 && <div className="ds-canvas-bounds" style={{ width: width * scale, height: height * scale }}>
        <div className="ds-stage" style={{ width, height, transform: `scale(${scale})` }}>{children}</div>
      </div>}
    </div>
  );
}

type Comparison = { value: string; label: string; url: string; viewport: Viewport; args: Values; active: boolean };

function ComparisonFrame({ item }: { item: Comparison }) {
  const frame = useRef<HTMLIFrameElement>(null);
  const publish = useEffectEvent(() => {
    frame.current?.contentWindow?.postMessage({ type: "library:props", args: item.args }, location.origin);
  });
  // A lazy frame may start listening after the edit. Replay the latest values
  // when that frame publishes its controls, including after a theme change.
  useEffect(() => {
    const receive = (event: MessageEvent) => {
      if (event.origin !== location.origin || event.source !== frame.current?.contentWindow) return;
      if (event.data?.type === "library:controls" && event.data.controls?.length) publish();
    };
    window.addEventListener("message", receive);
    frame.current?.contentWindow?.postMessage({ type: "library:discover" }, location.origin);
    return () => window.removeEventListener("message", receive);
  }, []);
  // Re-rendering the surrounding inspector must preserve local interactions
  // such as the filter's pressed state until a comparison prop actually changes.
  const args = JSON.stringify(item.args);
  useEffect(() => { publish(); }, [args]);
  return <iframe ref={frame} loading="lazy" title={`Compare ${item.label}`} src={item.url}
    onLoad={event => event.currentTarget.contentWindow?.postMessage({ type: "library:discover" }, location.origin)} />;
}

function Compare({ items, apply, story }: { items: Comparison[]; apply: (value: string) => void; story: Story }) {
  const [start, setStart] = useState(0);
  const limit = 6;
  return (
    <div className="ds-compare" data-story={story.key}>
      {items.length > limit && <div className="ds-pagination">
        <button type="button" className="ds-inline-btn" disabled={!start} onClick={() => setStart(start - limit)}>Previous</button>
        <span aria-live="polite">{start + 1}–{Math.min(start + limit, items.length)} of {items.length}</span>
        <button type="button" className="ds-inline-btn" disabled={start + limit >= items.length} onClick={() => setStart(start + limit)}>Next</button>
      </div>}
      {items.slice(start, start + limit).map(item => (
        <div className="ds-compare-item" data-example={item.value} key={item.value}>
          <div className="ds-compare-canvas">
            <ScaledCanvas story={story} viewport={item.viewport} zoom={0}>
              <ComparisonFrame item={item} />
            </ScaledCanvas>
          </div>
          <button type="button" aria-pressed={item.active} onClick={() => apply(item.value)}>
            {item.label} <Icon name="arrow" size={15} />
          </button>
        </div>
      ))}
    </div>
  );
}

type Action = { type: string; target: string };

function PreviewCode({ entry, binding, page, preview, viewport, values, theme, reactExample }: {
  reactExample: string;
  entry: InventoryEntry; binding: PreviewBinding; page?: string; preview: string; viewport: Viewport; values: Values; theme: PreviewTheme;
}) {
  const [format, setFormat] = useState<"Props" | "Embed" | "React" | "Source">("Props");
  const snippets = {
    Props: JSON.stringify({ id: entry.id, page, props: values }, null, 2),
    Embed: embedCode(preview, entry.name, viewports[viewport]),
    React: reactExample,
    Source: reactCode(binding, theme),
  };
  const options = (Object.keys(snippets) as Array<keyof typeof snippets>).filter(key => snippets[key]);
  const snippet = snippets[format];
  return (
    <details className="ds-config">
      <summary><Icon name="code" /> Code &amp; configuration <Icon name="down" size={14} /></summary>
      <div>
        <div className="ds-config-tools">
          <div className="ds-switch ds-segments" role="group" aria-label="Code format">
            {options.map((name) => (
              <button type="button" key={name} data-format={name} aria-pressed={name === format}
                onClick={() => setFormat(name)}>{name}</button>
            ))}
          </div>
          <CopyButton key={format} label={format === "Props" ? "Copy JSON" : format === "Embed" ? "Copy HTML" : "Copy TSX"} value={snippet} />
        </div>
        {format === "React" && <p className="ds-quiet">Use the public export in your own layout. The embed includes your inspector edits.</p>}
        {format === "Source" && <p className="ds-quiet">This wrapper renders the original captured markup with the site styles and media.</p>}
        {format === "Embed" && <p className="ds-quiet">Use this HTML on the same site to embed the preview with your current settings.</p>}
        <pre>{snippet}</pre>
      </div>
    </details>
  );
}

function actionTarget(target: Element) {
  const control = target.closest("a, button, input, textarea, select, video, form, [role=button]");
  if (!control) return "";
  const label = control.getAttribute("aria-label") || control.querySelector<HTMLElement>("[data-replica-mono-original]")?.dataset.replicaMonoOriginal ||
    control.querySelector(".js-text-container")?.textContent || control.closest("label")?.innerText ||
    control.getAttribute("placeholder") || control.getAttribute("id") || control.tagName.toLowerCase();
  return label.trim().slice(0, 56);
}

function slideName(name?: string) {
  return name?.replace("'", "’").toLowerCase();
}

function StoryPreview({ entry, theme, params, story }: PlaygroundProps & { entry: InventoryEntry }) {
  const parents = parentsOf(entry.id, params.get("from"));
  const parent = parents[0];
  const [inContext, setContext] = useState(!!parent && params.get("mode") === "context");
  // A few captures retain the actual edited child inside their parent. For
  // every other placement mount the parent's own standalone story once.
  const retainChild = !!parent && (
    (parent.example === "contact-action-group" && ["start-a-project-cta", "schedule-a-call-cta", "get-in-touch-cta", "animated-four-layer-button-link-label"].includes(entry.id)) ||
    story.key === "card" ||
    (parent.story.key === "work" && story.key === "project-row") ||
    (parent.example === "work-project-card" && ["project-title", "project-summary", "view-hover-affordance"].includes(entry.id)) ||
    (parent.example === "repeated-work-card" && entry.id === "parenthesized-plus-view-affordance") ||
    (parent.story.key === "multi-step-form" && ["choice", "field"].includes(story.key)) ||
    (parent.story.key === "bottom-rail" && entry.id === "sticky-language-switch-group")
  );
  const parentEntry = parent?.story.examples.find((item) => item.id === parent.example);
  const placement = parent?.story.category === "Pages" && parent.example === params.get("from")
    ? parentEntry : undefined;
  const page = placement && getPreviewBinding(placement.id);
  const specimen = inContext && !retainChild && parentEntry ? parentEntry : entry;
  const original = getPreviewBinding(specimen.id)!;
  const placed = !inContext && page?.type === "page" && original.type !== "demo";
  const binding = placed ? { ...original, sourceFile: page.sourceFile } : original;
  const exampleName = placement && getPreviewBinding(entry.id)?.type !== "demo"
    ? story.name + " · " + placement.name : entry.name;
  const displayed = placed ? { ...specimen, name: exampleName } : specimen;
  const isolated = supportsIsolation(displayed) && !(inContext && retainChild);
  const defaults: Values = {};
  if (story.key === "multi-step-form" && params.get("state") === "message") defaults.step = "Details";
  const path = params.getAll("path");
  const locationName = path.at(-1);
  const slideCard = entry.id === "section-thumbnail-item" || entry.id === "in-page-section-thumbnail-nav-item";
  if (slideCard && locationName) {
    const name = slideName(split(locationName).instance);
    const slide = slideLabels.find(label => slideName(label) === name);
    if (slide) defaults.slide = slide;
  }
  if (inContext && parent.story.category === "Pages" && displayed.id !== "page-contact") {
    const section = entry.id === "next-service-control" ? "next-service" : story.key === "bottom-rail" ? "footer" : story.key;
    const regions = pageRegions(displayed.id);
    defaults.region = regions.find((region) => region.key === section)?.label ?? regions[0].label;
  }
  const [edits, setEdits] = useState<Record<string, Values>>({});
  if (inContext && !retainChild) {
    const child = edits[entry.id] ?? {};
    if (slideCard && child.slide) defaults.slide = child.slide;
    if (story.key === "filter-bar" && child.category) defaults.category = child.category;
    if (entry.id === "filter" && child.state === "Selected") defaults.category = "Branding";
    if (parent.story.key === "project-row" && ["project-summary", "project-media-gallery-stream", "view-case-link", "external-project-site-link"].includes(entry.id)) defaults.state = "Expanded";
    if (story.key === "multi-step-form") defaults.menu = "Project brief";
    if (story.key === "menu" && entry.id === "centered-floating-navigation-menu") defaults.menu = "Open";
    if (story.key === "switch") defaults.locale = child.locale ?? (["dutch-language-toggle", "dutch-locale-variant", "translated-content-variant"].includes(entry.id) ? "Dutch" : "English");
    if (parent.story.key === "shell") defaults.overlay = story.key === "showreel" ? "Showreel" : story.name;
    if (entry.id === "toggle" && child.locale) defaults.locale = child.locale;
    if (story.key === "menu" && child.menu) defaults.menu = child.menu;
  }
  const [viewport, setViewport] = useState<Viewport>(() => {
    const size = params.get("size") ?? "";
    return Object.hasOwn(viewports, size) ? size as Viewport : presetFor(displayed, isolated, inContext ? entry.id : undefined);
  });
  const [zoom, setZoom] = useState(() => zoomLevels.find((level) => level === Number(params.get("zoom"))) ?? 0);
  const [fullscreen, setFullscreen] = useState(false);
  const [canvas, setCanvas] = useState(() => canvases.find((value) => value === params.get("canvas")) ?? "Auto");
  const [tab, setTab] = useState("Controls");
  const [events, setEvents] = useState<Action[]>([]);
  const styles = stylesFor(story);
  const style = styleOf(story, entry.id);
  const styled = !!styles && styles.length > 1;
  const [compare, setCompare] = useState(params.get("compare") ?? (styled ? "examples" : ""));
  const type = storyType(story, entry.id);
  const definition = definitions.get(type);
  const [reload, setReload] = useState(0);
  const frame = useRef<HTMLIFrameElement>(null);
  const [frameWidth, setFrameWidth] = useState(0);
  const [menuState, setMenuState] = useState("");
  const { controls: schema, values, overrides, update, issue, setIssue, fallback, resetOverrides } = useFrameControls(frame,
    edits[displayed.id] ?? { ...defaults, ...(inContext === (params.get("mode") === "context") ? parseArgs(params.get("args")) : {}) }, displayed.id);
  const slidePlace = slideCard ? definition?.places.find(p => p.sample.section === "P0" &&
    slideName(split(p.path.at(-1)!).instance) === slideName(String(values.slide))) : undefined;
  const selected = inContext ? parent.story : story;
  const details = definitions.get(storyType(inContext && !retainChild ? parent.story : story, displayed.id));
  const mobileLayout = frameWidth > 0 && frameWidth < 1000 && (viewport !== "Fluid" || frameWidth < 600);
  const mobileRow = mobileLayout && storyForId.get(displayed.id)?.key === "project-row";
  const controls = mobileRow ? schema.filter((field) => field.key !== "state") : schema;
  const hasMenu = selected.key === "menu" || selected.key === "global-header";
  const url = previewUrl(displayed.id, theme, canvas, isolated) + (placed && placement ? "&page=" + encodeURIComponent(placement.id) : "");
  const preview = withArgs(url, overrides);
  useEffect(() => {
    if (!hasMenu || !schema.length) return;
    const doc = frame.current?.contentDocument;
    if (!doc) return;
    const sync = () => {
      const menu = doc.querySelector(".replica-menu");
      if (!menu) return;
      setMenuState(!menu.classList.contains("is-open") ? "Closed" :
        menu.querySelector(".replica-brief") ? "Project brief" :
        menu.querySelector('.replica-menu-services > [aria-expanded="true"]') ? "Services" : "Open");
    };
    const observer = new MutationObserver(sync);
    observer.observe(doc, { subtree: true, childList: true, attributes: true, attributeFilter: ["aria-expanded"] });
    sync();
    return () => observer.disconnect();
  }, [hasMenu, schema]);
  const share = () => {
    const link = new URL(storyHref(story, entry.id), location.origin);
    link.searchParams.set("size", viewport);
    link.searchParams.set("theme", theme);
    if (zoom) link.searchParams.set("zoom", String(zoom));
    if (inContext) link.searchParams.set("mode", "context");
    if (parent && params.has("from")) link.searchParams.set("from", parent.example);
    if (canvas !== "Auto") link.searchParams.set("canvas", canvas);
    for (const key of ["section","slug","path","state"]) {
      for (const value of params.getAll(key)) link.searchParams.append(key, value);
    }
    if (compare) link.searchParams.set("compare", compare);
    return withArgs(link.href, overrides);
  };
  const comparisons = controls.filter((field): field is Extract<Control, {type: "select"}> =>
    field.type === "select" && ["variant", "state", "menu", "step", "locale", "icon", "fit", "slide", "thumbnails", "appearance", "service", "camera"].includes(field.key),
  );
  const comparison = comparisons.find((item) => item.key === compare);
  const compareExamples = compare === "examples" && story.examples.length > 1;
  // Keep content independent of treatment. Carry a custom label through
  // the source and global renderers, which use different prop names.
  const label = overrides.text0 ?? overrides.label;
  const sharedCopy = (id: string): Values => {
    if (story.key === "list") {
      const copy: Values = {};
      if (typeof overrides.items === "string") copy.items = overrides.items;
      if (typeof overrides.label === "string" && styleOf(story, id)?.name === "Titled") copy.label = overrides.label;
      return copy;
    }
    if (typeof label === "string" && ["button", "link", "text"].includes(story.key)) {
      return { [getPreviewBinding(id)?.type === "demo" ? "label" : "text0"]: label };
    }
    return {};
  };
  const selectStyle = (id: string) => navigate(withArgs(storyHref(story, id), sharedCopy(id)));
  const representatives = styles?.map(group => story.examples.find(item => item.id === group.ids[0])!) ?? story.examples;
  const comparisonItems: Comparison[] = compareExamples ? representatives.map((item) => {
    const active = item === entry && !inContext;
    const isolateItem = supportsIsolation(item);
    const size = story.category === "Pages" ? "Laptop" : active ? viewport : presetFor(item, isolateItem);
    return {
      value: item.id, label: styleOf(story, item.id)?.name ?? (active ? displayed.name : item.name),
      viewport: size === "Fluid" && ["menu", "multi-step-form"].includes(story.key) ? "Mobile" : size,
      active: item.id === (style?.ids[0] ?? entry.id),
      url: active && !styles ? url : previewUrl(item.id, theme, canvas, isolateItem),
      args: active && !styles ? overrides : sharedCopy(item.id),
    };
  }) : comparison?.options.map((value) => ({
    value, label: value,
    viewport: viewport === "Fluid" && ["step", "menu"].includes(compare) ? "Mobile" : viewport,
    active: values[compare] === value,
    url, args: { ...overrides, [compare]: value, ...(["slide", "thumbnails"].includes(compare) ? { opened: true } : {}) },
  })) ?? [];
  const source = binding.type === "source" ? getSourceFamily(binding.family) : undefined;
  const reset = () => {
    resetOverrides(); setIssue(false); setCanvas("Auto"); setZoom(0); setEdits({}); setContext(false); setViewport(presetFor(entry, supportsIsolation(entry))); setCompare(styled ? "examples" : "");
    setEvents([]); setTab("Controls");
    navigate(storyHref(story, entry.id), true);
    setReload((count) => count + 1);
  };
  useEffect(() => {
    if (!fullscreen) return;
    const onEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setFullscreen(false);
    };
    // Hide the obscured workspace from tab order and screen readers.
    const hidden: HTMLElement[] = [];
    for (let panel = frame.current?.closest<HTMLElement>(".ds-preview-panel"); panel && !panel.matches(".ds"); panel = panel.parentElement) {
      for (const sibling of panel.parentElement!.children) {
        if (sibling !== panel && sibling instanceof HTMLElement && !sibling.inert) {
          sibling.inert = true;
          hidden.push(sibling);
        }
      }
    }
    window.addEventListener("keydown", onEscape);
    return () => {
      window.removeEventListener("keydown", onEscape);
      for (const node of hidden) node.inert = false;
    };
  }, [fullscreen]);

  const compact = selected.category === "Elements" || (hasMenu && (menuState || values.menu) === "Closed") ||
    (selected.key === "team-list" && styleOf(selected, displayed.id)?.name === "Row") ||
    (selected.key === "project-row" && !mobileRow && values.state !== "Expanded") ||
    (selected.key === "mini-card" && styleOf(selected, displayed.id)?.name !== "Disclosure") ||
    ["button", "divider", "clock",
    "link", "field", "disclosure", "filter-bar", "action-group", "switch", "link-group",
    "bottom-rail", "tag", "detail-row"].includes(selected.key);
  const size = selected.category === "Pages" ? "page" : compact && !["Mobile", "Tablet", "Laptop", "Desktop", "Wide"].includes(viewport)
    ? "small" : ["Sections", "Pages"].includes(selected.category) || ["card", "project-row", "menu", "camera", "primary-navigation", "detail-list"].includes(selected.key)
      ? "large" : "medium";
  const hasExamples = story.examples.length > 1;
  const nextViewport = (value: Viewport) => { setViewport(value); setZoom(0); };
  return (
    <>
      <header className="ds-story-title">
        <h1>{locationName ? <PartName name={slidePlace?.path.at(-1) ?? locationName} /> : type}</h1>
        <CopyButton label="Copy link" value={share} icon="link" compact />
      </header>
      <div className="ds-playground" data-size={size}>
        <div className="ds-preview-panel" data-expanded={fullscreen}>
          <div className="ds-preview-tools">
            <div className="ds-toolset">
              <label className="ds-view-select" title={viewportLabel(viewport)}>
                <Icon name={viewport === "Mobile" ? "phone" : viewport === "Tablet" ? "tablet" : "monitor"} size={16} />
                {viewport}<Icon name="down" size={12} />
                <select aria-label="Viewport" value={viewport} onChange={(event) => nextViewport(event.target.value as Viewport)}>
                  {(Object.keys(viewports) as Viewport[]).map((name) => <option key={name} value={name}>{viewportLabel(name)}</option>)}
                </select>
              </label>
              <label className="ds-view-select" title="Zoom">
                {zoom ? Math.round(zoom * 100) + "%" : "Fit"} <Icon name="down" size={12} />
                <select aria-label="Zoom" value={zoom} onChange={(event) => setZoom(Number(event.target.value))}>
                  {zoomLevels.map((z) => <option key={z} value={z}>{z ? `${Math.round(z * 100)}%` : "Fit"}</option>)}
                </select>
              </label>
            </div>
            <div className="ds-toolset">
              <button type="button" className="ds-icon" title="Restart preview" aria-label="Restart preview"
                onClick={() => { setIssue(false); setReload((n) => n + 1); }}><Icon name="reset" size={16} /></button>
              <a href={preview} className="ds-icon" title="Open preview in new tab" aria-label="Open preview in new tab" target="_blank" rel="noreferrer">
                <Icon name="arrow" size={16} />
              </a>
              <button type="button" className="ds-icon" title={fullscreen ? "Exit full screen" : "Full screen"}
                aria-label={fullscreen ? "Exit full screen" : "Full screen"} onClick={() => setFullscreen(!fullscreen)}>
                <Icon name={fullscreen ? "shrink" : "expand"} size={16} />
              </button>
            </div>
          </div>
          <ScaledCanvas story={selected} viewport={viewport} zoom={zoom} onWidth={setFrameWidth}>
            <iframe key={`${url}-${reload}-${!isolated && binding.type !== "demo" ? viewport : ""}`} ref={frame} src={url} title={`Preview: ${displayed.name}`}
              onLoad={(event) => {
                const current = event.currentTarget;
                current.contentWindow?.postMessage({ type: "library:discover" }, location.origin);
                current.contentDocument?.addEventListener("keydown", (key) => { if (key.key === "Escape") setFullscreen(false); });
                // Keep actions local. Record the control name only, never a form value.
                const record = (action: Event) => {
                  if (!action.isTrusted || !action.target) return;
                  const target = actionTarget(action.target as Element);
                  if (target) setEvents((items) => [{ type: action.type, target }, ...items].slice(0, 50));
                };
                for (const event of ["click", "change", "submit"]) current.contentDocument?.addEventListener(event, record, true);
              }}
              onError={() => setIssue(true)} />
          </ScaledCanvas>
          {issue && <div className="ds-error" role="alert">Preview unavailable. <a href={`/library/?view=inventory&id=${entry.id}`}>Open inventory</a></div>}
          <div className="ds-preview-foot">
            <label className="ds-view-select ds-canvases" title="Canvas background">
              <i data-color={canvas} style={{ backgroundColor: canvas === "Auto" ? undefined : `rgb(var(--${canvas === "Light" ? "offWhite" : canvas.toLowerCase()}))` }} />
              <span>{canvas === "Auto" ? "Canvas" : canvas}</span><Icon name="down" size={12} />
              <select aria-label="Canvas background" value={canvas} onChange={(event) => setCanvas(event.target.value)}>
                {canvases.map((color) => <option key={color} value={color}>{color === "Auto" ? "Follow theme" : color}</option>)}
              </select>
            </label>
            {parent && <LocalLink className="ds-parent-link" href={placementHref(parent, mobileLayout)}>
              {parent.story.name} <Icon name="arrow" size={13} />
            </LocalLink>}
            {parent && <button type="button" className="ds-inline-btn" aria-pressed={inContext} title={inContext ? story.name : parent.story.name} onClick={() => {
              const saved = { ...edits, [displayed.id]: overrides };
              if (story.key === "filter-bar" && values.category) {
                saved[entry.id] = saved[parent.example] = { category: values.category };
              }
              setEdits(saved);
              const next = inContext || retainChild ? entry : parentEntry!;
              setContext(!inContext);
              const preset = presetFor(next, supportsIsolation(next) && (inContext || !retainChild), inContext ? undefined : entry.id);
              const keepPhone = viewport === "Mobile" && parent.layout !== "desktop" && preset !== "Laptop";
              nextViewport(keepPhone ? "Mobile" : preset);
              setCompare(""); setEvents([]); setTab("Controls");
            }}>
              <Icon name={inContext ? "box" : "panel"} size={15} />{inContext ? "Isolate" : "In context"}
            </button>}
          </div>
        </div>

        <aside className="ds-props" aria-label="Inspector">
          <div className="ds-prop-head">
            {["Controls", "Details", "Actions"].map((name) => <button type="button" key={name} onClick={() => setTab(name)} aria-pressed={tab === name}>
              {name}{name === "Actions" && !!events.length && <sup>{events.length}</sup>}
            </button>)}
            <button type="button" className="ds-reset" onClick={reset}>Reset</button>
          </div>
          {tab === "Controls" ? (
            <div className="ds-prop-scroll">
              {styled && <label className="ds-field" data-styles="">
                <span>Style</span>
                <select value={style?.ids[0]} onChange={event => selectStyle(event.target.value)}>
                  {styles.map(item => <option key={item.name} value={item.ids[0]}>{item.name}</option>)}
                </select>
              </label>}
              {!styles && <label className="ds-field" data-instances="" hidden={!hasExamples || story.key === "menu"}>
                <span>{story.category === "Pages" ? "Page" : "Example"}</span>
                <select value={entry.id} onChange={(event) => navigate(storyHref(story, event.target.value))}>
                  {story.examples.map((item) => <option key={item.id} value={item.id}>{item === entry ? exampleName : item.name}</option>)}
                </select>
              </label>}
              {placement && !inContext && <div className="ds-context-caption">From {placement.name}</div>}
              {inContext && <div className="ds-context-caption">In {parent.story.category === "Pages" ? displayed.name : parent.story.name}</div>}
              {mobileRow && <p className="ds-media-notice">Mobile rows show the gallery by default. Choose Laptop or larger to expand and collapse a row.</p>}
              {fallback && <p className="ds-media-notice" role="status">Posters are shown for unavailable videos.</p>}
              {controls.length ? <PropFields controls={controls} values={values} update={update} /> :
                <p className="ds-quiet" role="status">{issue ? "Controls unavailable" : "Loading controls…"}</p>}
              {styles && hasExamples && <details className="ds-instances" data-instances="">
                <summary>Instances</summary>
                <label className="ds-field"><span>Source</span>
                  <select value={entry.id} onChange={event => navigate(storyHref(story, event.target.value))}>
                    {styles.map(group => <optgroup key={group.name} label={group.name}>
                      {group.ids.map(id => <option key={id} value={id}>{story.examples.find(item => item.id === id)!.name}</option>)}
                    </optgroup>)}
                  </select>
                </label>
              </details>}
            </div>
          ) : tab === "Actions" ? (
            <div className="ds-prop-scroll ds-events">
              {events.length ? <>
                <button className="ds-inline-btn" type="button" onClick={() => setEvents([])}>Clear actions <Icon name="close" size={13} /></button>
                <ol aria-live="polite">{events.map((event, index) => <li key={index}><span className="ds-mono">{event.type}</span>{event.target}</li>)}</ol>
              </> : <p className="ds-quiet">Clicks, changes, and form submissions appear here as you use the preview.</p>}
            </div>
          ) : (
            <div className="ds-prop-scroll ds-detail">
              <div className="ds-detail-title"><span className="ds-mono">{displayed.id}</span>{displayed.name}</div>
              <Measurements key={`${url}-${reload}-${viewport}`} frame={frame} id={displayed.id} />
              <h3 className="ds-mono">[ Content ]</h3><p>{details?.content ?? displayed.purpose}</p>
              <h3 className="ds-mono">[ Behavior ]</h3><p>{details?.behavior ?? displayed.interactions}</p>
              {details && <><h3 className="ds-mono">[ React export ]</h3><code>{reactName(details.type)}</code></>}
              <h3 className="ds-mono">[ Source ]</h3>
              <p>{binding.type === "demo" ? binding.demo === "element" ? "BasicPreview" : "ReplicaGlobalSpecimen" : binding.sourceFile}</p>
              {binding.type !== "demo" && binding.selector && <code>{binding.selector}</code>}
              {source && <p>{source.wrapperExport}</p>}
              {inventoryById.has(displayed.id) && <a className="ds-inline-btn" href={`/library/?view=inventory&id=${displayed.id}`}>Full inventory record <Icon name="arrow" size={14} /></a>}
              {binding.families.map((family) => (
                <a className="ds-inline-btn" key={family} href={`/library/?view=source&family=${encodeURIComponent(family)}&viewport=fit`}>
                  {family}<Icon name="arrow" size={14} />
                </a>
              ))}
            </div>
          )}
        </aside>
      </div>

      {definition && <TypeNotes definition={definition} />}
      {((styles ? styled : hasExamples) || comparisons.length > 0) && <div className="ds-band">
        <h2>{styled ? "Styles" : story.category === "Pages" ? "Pages" : comparisons.length ? "Variants & states" : "Examples"}</h2>
        {(story.examples.length > 1 || comparisons.length > 0) && <select aria-label="Compare variants and states" value={compare} onChange={(event) => {
          const band = event.currentTarget.parentElement;
          setCompare(event.target.value);
          if (event.target.value) requestAnimationFrame(() => band?.scrollIntoView({ block: "start" }));
        }}>
          <option value="">{hasExamples && !styles ? "Example list" : "Single preview"}</option>
          {(styles ? styled : hasExamples) && <option value="examples">{styles ? "Compare styles" : "Compare examples"}</option>}
          {comparisons.map((item) => <option key={item.key} value={item.key}>Compare by {item.label.toLowerCase()}</option>)}
        </select>}
      </div>}
      {!comparisonItems.length && comparisons.filter((field) => ["variant", "state", "menu"].includes(field.key)).map((field) =>
        <div key={field.key} className="ds-options" role="group" aria-label={field.label}>
          <span>{field.label}</span>
          {field.options.map((value) => <button type="button" key={value} aria-pressed={values[field.key] === value}
            onClick={() => update(field.key, value)}>{value}</button>)}
        </div>)}
      {comparisonItems.length ? (
        <Compare key={compare} story={story} items={comparisonItems} apply={(value) => {
          if (compareExamples && value !== entry.id) selectStyle(value);
          else if (comparison) update(comparison.key, value);
          setCompare(styled ? "examples" : ""); setTab("Controls");
          frame.current?.closest(".ds-playground")?.scrollIntoView({ block: "start" });
        }} />
      ) : hasExamples && !styles && (
        <div className="ds-examples">
          {story.examples.map((item) => (
            <LocalLink key={item.id} href={storyHref(story, item.id)} aria-current={entry.id === item.id ? "true" : undefined}>
              {item === entry ? exampleName : item.name}<Icon name={entry.id === item.id ? "check" : "arrow"} size={16} />
            </LocalLink>
          ))}
        </div>
      )}
      <Anatomy playing={values.playing !== false} muted={values.muted !== false} story={story} id={entry.id} parents={parents} mobile={mobileLayout}
        current={slidePlace || (definition && locationName ? placeFor(params, definition) : undefined)}
        state={(hasMenu && menuState) || String(values.state ?? values.overlay ?? values.menu ?? values.step ?? "")} />
      {definition && <Paths definition={definition} id={entry.id} />}
      <PreviewCode key={binding.type + type} entry={displayed} binding={binding} page={placed ? placement?.id : undefined}
        reactExample={definition ? componentCode(definition.type, entry.id) : ""}
        preview={preview} viewport={viewport} values={values} theme={canvasTheme(theme, canvas)} />
    </>
  );
}

export function Playground(props: PlaygroundProps) {
  const { story, params } = props;
  const entry = params.has("example") ? story.examples.find(item => item.id === params.get("example"))! : story.examples[0];
  return (
    <>
      <StoryPreview {...props} entry={entry} key={`${entry.id}:${params.get("from")}:${params.get("args")}:${params.get("mode")}:${params.getAll("path").join("/")}`} />
    </>
  );
}
