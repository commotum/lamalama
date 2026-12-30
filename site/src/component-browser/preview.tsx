"use client";

import { memo, useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from "react";
import {
  getPreviewBinding, getSourceFamily,
  type DemoPreviewBinding, type PreviewTheme,
} from "./catalog";
import { SourcePage, loadSourceMarkup, type SourcePagePreviewTarget } from "@/src/components/source-page";
import { CoreSiteShell, ReplicaGlobalSpecimen } from "@/src/components/site-shell";
import { prepareReel } from "@/src/components/reel";
import { storyForId } from "./stories";
import { pageRegions } from "./regions";
import { Missing } from "./missing";
import { Icon as Glyph, Pixel } from "./icons";
import { Divider, Icon, Text } from "@/src/components/elements";
import { SourceFragment } from "@/src/replica-kit/source-fragment";
import type { ReplicaHeaderIcon } from "@/src/replica-kit/types";
import { canIsolate, canIsolateFamily, captureModel } from "./capture";
import { briefField, choice, demoControls, demoPiece, fields, projectTypes, range, slides, steps, text, type Control } from "./controls";
import { usePreviewControls, usePreviewEffects, usePreviewInteractions } from "./preview-runtime";

export type ComponentPreviewProps = {
  view: "inventory" | "source";
  id?: string;
  family?: string;
  page?: string;
  index?: number;
  theme: PreviewTheme;
  mode?: "isolated" | "context";
  args?: string;
  canvas?: string;
};

type SourceSelection = SourcePagePreviewTarget & { pageFile: string; occurrence: number };

function resolveSelection({ view, family, page, index, mode }: ComponentPreviewProps,
  binding: ReturnType<typeof getPreviewBinding>): SourceSelection | null {
  // Page-tree links use a page ID. The source picker uses a file from the
  // selected family's own list. Neither can request an arbitrary document.
  const parent = binding && page !== undefined ? getPreviewBinding(page) : undefined;
  const placement = parent?.type === "page" && parent.selector === "#page" ? parent.sourceFile : undefined;
  if (binding?.type === "page") {
    if (page !== undefined && (!placement || binding.selector === "#page")) return null;
    return {
      pageFile: placement ?? binding.sourceFile, occurrence: 0,
      selector: binding.selector, selectorOccurrence: binding.selectorOccurrence, state: binding.state,
    };
  }
  const source = binding?.type === "source" ? binding : undefined;
  const familyEntry = getSourceFamily(view === "source" ? family : source?.family);
  if (!familyEntry) return null;
  if (source?.selector && page !== undefined && !placement) return null;
  const requested = placement ?? page ?? source?.sourceFile;
  const fixture = requested === undefined ? familyEntry.pages[0] : familyEntry.pages.find(entry => entry.file === requested);
  if (!fixture) return null;
  // Stacking panels contain a hidden sizing copy before the live panel.
  // Retain the exact index for raw source browsing and inspection.
  const useVisibleCard = mode !== "isolated" && source?.family === "blocks/process_item" && fixture.count === 2;
  return {
    family: familyEntry.component, pageFile: fixture.file,
    occurrence: useVisibleCard ? 1 : Math.max(0, Math.min(Math.floor(index ?? source?.occurrence ?? 0), fixture.count - 1)),
    selector: source?.selector, selectorOccurrence: source?.selectorOccurrence,
  };
}

function sourceFileRoute(file: string) {
  const key = file.replace(/\.html$/i, "");
  return key === "home" ? "/" : `/${key.replaceAll("--", "/")}/`;
}

export function ComponentPreview(props: ComponentPreviewProps) {
  const binding = props.view === "inventory" && props.id ? getPreviewBinding(props.id) : undefined;
  if (props.view === "inventory" && !binding) return <Missing />;
  if (binding?.type === "demo") {
    if (props.page !== undefined) return <Missing />;
    return binding.demo === "element" ? <BasicPreview {...props} /> : <GlobalPreview {...props} binding={binding} />;
  }
  const selection = resolveSelection(props, binding);
  if (!selection) return <Missing />;
  if (binding?.type === "page" && binding.selector === "#page") {
    return <FullPage {...props} selection={selection} />;
  }
  return <CapturePreview {...props} mode={props.mode ?? "context"} key={JSON.stringify(selection)} selection={selection} />;
}

function PreviewError(props: ComponentPreviewProps) {
  useEffect(() => { window.parent.postMessage({ type: "library:failed" }, location.origin); }, []);
  return (
    <main className="component-preview component-preview--error" data-component-preview data-theme={props.theme}
      data-inventory-id={props.id} data-source-family={props.family} data-preview-ready="false">
      <p data-preview-error>This example is unavailable in the selected capture.</p>
    </main>
  );
}

function Boundary({ children, selection, ready, className = "", style, ...props }: ComponentPreviewProps & {
  children: ReactNode; selection?: SourceSelection; ready: boolean; className?: string; style?: CSSProperties;
}) {
  const name = props.id ? storyForId.get(props.id)?.examples.find(item => item.id === props.id)?.name : props.family;
  const reportMedia = () => {
    const active = !!document.querySelector("video[data-preview-fallback]");
    window.parent.postMessage({ type: "library:fallback", active }, location.origin);
  };
  useEffect(() => {
    if (ready) reportMedia();
  }, [ready]);
  return (
    <main className={`component-preview ${className}`} data-component-preview style={style}
      aria-label={`${name ?? "Component"} specimen`} data-preview-ready={String(ready)}
      data-inventory-id={props.id} data-source-family={selection?.family ?? props.family}
      data-source-file={selection?.pageFile} data-source-index={selection?.occurrence}
      data-source-selector={selection?.selector} data-source-selector-index={selection?.selectorOccurrence}
      data-theme={props.theme} data-preview-canvas={props.canvas} data-preview-mode={props.mode}
      onLoadStartCapture={(event) => {
        if (event.target instanceof HTMLVideoElement && event.target.hasAttribute("src")) {
          reportMedia();
          void prepareReel(event.target);
        }
      }}
      onErrorCapture={(event) => {
        const video = event.target;
        if (!props.mode || !(video instanceof HTMLVideoElement) || !video.src || !video.error) return;
        const media = new URL(video.src);
        const clip = media.pathname.split("/")[1];
        if (media.hostname !== "vz-f76b55f9-7b8.b-cdn.net" || !/^[a-f0-9-]{36}$/.test(clip)) return;
        video.dataset.previewFallback = "true";
        video.title = "Video poster · playback unavailable";
        video.poster = `/library/posters/${clip}.jpg`;
        video.removeAttribute("src");
        video.load();
        reportMedia();
      }}
      onClickCapture={(event) => {
        const target = event.target instanceof Element ? event.target : null;
        if (target?.closest("a")) event.preventDefault();
        if (target?.closest('a[href="#cal"], [data-cal-link]')) event.stopPropagation();
      }}
      onSubmitCapture={(event) => event.preventDefault()}>
      {children}
    </main>
  );
}

const basicControls: Record<string, Control[]> = {
  text: [text("label", "Content", "Get in touch")],
  icon: [choice("icon", "Glyph", ["Logo", "Menu", "Arrow", "Plus", "Close"]), range("size", "Size", 40, 12, 140)],
  divider: [range("weight", "Thickness", 1, 1, 8), range("opacity", "Opacity", 20, 5, 100, 5)],
};

function BasicPreview(props: ComponentPreviewProps) {
  const [values] = usePreviewControls(basicControls[props.id!], props.args);
  const size = Number(values.size);
  return <Boundary {...props} ready className="component-preview--isolated">
    <div className="component-preview__stage">
      {props.id === "text" && <Text data-component-preview-target className="ll-body-rg">{values.label}</Text>}
      {props.id === "divider" && <Divider data-component-preview-target style={{ width: "80%", height: Number(values.weight),
        opacity: Number(values.opacity) / 100, background: "currentColor" }} />}
      {props.id === "icon" && <Icon data-component-preview-target style={{ display: "flex", rotate: values.icon === "Plus" ? "45deg" : undefined }}>
        {values.icon === "Logo" ? <Pixel size={size} /> :
          <Glyph size={size} name={values.icon === "Menu" ? "menu" : values.icon === "Arrow" ? "arrow" : "close"} />}
      </Icon>}
    </div>
  </Boundary>;
}

function prepareStickyLabels() {
  // Active floating actions move into a separate stack outside #page.
  document.querySelectorAll<HTMLElement>(".js-sticky-item-showreel, .js-sticky-item").forEach((item) => {
    const title = item.querySelector(".js-title-toggle > :first-child")?.textContent?.trim();
    const action = item.querySelector<HTMLElement>(".js-children-container :is(a,button)");
    if (title && action && !action.hasAttribute("aria-label")) {
      action.setAttribute("aria-label", action.matches(".js-toggle-showreel") ? "Play " + title : title);
    }
  });
}

function FullPage({ selection, ...props }: ComponentPreviewProps & { selection: SourceSelection }) {
  const route = sourceFileRoute(selection.pageFile);
  const contact = props.id === "page-contact";
  const [desktop, setDesktop] = useState(true);
  useEffect(() => {
    const large = window.matchMedia("(min-width: 1000px)");
    const sync = () => setDesktop(large.matches);
    sync();
    large.addEventListener("change", sync);
    return () => large.removeEventListener("change", sync);
  }, []);
  const regions = useMemo(() => pageRegions(props.id!).filter((region) =>
    desktop || region.key !== "next-service"), [props.id, desktop]);
  const controls = useMemo(() => contact ? [choice("camera", "Camera simulation", ["Inactive", "Active"])] :
    [choice("region", "Jump to", regions.map((region) => region.label))], [contact, regions]);
  const [values, change] = usePreviewControls(controls, props.args);
  const [ready, setReady] = useState<HTMLElement | null>(null);
  usePreviewEffects(contact ? ready : null, values);
  usePreviewInteractions(contact ? ready : null, change);
  const previewTarget = useMemo(() => ({
    theme: props.theme,
    selector: regions.find((region) => region.label === values.region)?.selector ?? regions[0].selector,
  }), [regions, values.region, props.theme]);
  const onReady = useCallback((target: HTMLElement) => {
    const page = target.closest<HTMLElement>("#page");
    if (page) prepareStickyLabels();
    document.querySelectorAll("[data-component-preview-target]").forEach((item) => {
      if (item !== target) item.removeAttribute("data-component-preview-target");
    });
    if (target !== page) page?.removeAttribute("data-component-preview-target");
    // The switcher is absolutely positioned in a zero-height section.
    // Scroll to the section anchor, then measure the visible control.
    const switcher = target.matches(".ll-section--introduction_service") &&
      (target.querySelector<HTMLElement>(".js-sticky-item") ?? document.querySelector<HTMLElement>(".replica-source-sticky-stack .js-sticky-item"));
    if (switcher) {
      target.removeAttribute("data-component-preview-target");
      switcher.dataset.componentPreviewTarget = "true";
    }
    setReady(target);
  }, []);
  return <Boundary {...props} selection={selection} ready={!!ready} className="component-preview--page">
    <CoreSiteShell preview pathname={route}>
      <PreviewPage route={route} previewTarget={previewTarget} onPreviewReady={onReady} />
    </CoreSiteShell>
  </Boundary>;
}

const pieceTargets: Record<string, string> = {
  language: ".replica-language-switch", toggle: ".replica-language-switch__toggle", navigation: ".replica-contact-card",
  "home-link": ".replica-pixel-logo", "menu-button": ".replica-hamburger", button: ".replica-shell-motion-button", clock: ".replica-bottom-rail__clock",
  socials: ".replica-bottom-rail__inner", social: ".replica-bottom-rail__inner > a", studio: ".replica-bottom-rail__inner",
  "social-label": ".replica-bottom-rail__follow", "menu-link": ".replica-menu-row",
  "menu-list": ".replica-menu-nav", "menu-actions": ".replica-menu-nav__actions",
  "deck-close": ".ll-part--buttons-icon", "reel-close": ".replica-overlay-close",
  "thumbnail-rail": ".replica-pitchdeck__thumbs", "thumbnail-item": ".js-pitchdeck-thumbnail",
};

function GlobalPreview({ binding, ...props }: ComponentPreviewProps & { binding: DemoPreviewBinding }) {
  const { demo, preset } = binding;
  const piece = props.mode === "isolated" ? demoPiece(demo, preset) : "";
  const controls = useMemo(() => demoControls(demo, preset, !!piece), [demo, preset, piece]);
  const [values, change] = usePreviewControls(controls, props.args);
  const [target, setTarget] = useState<HTMLElement | null>(null);
  const stage = useRef<HTMLDivElement>(null);
  const isField = piece === "field" || piece === "choices";
  const step = isField ? briefField(preset) : steps.indexOf(String(values.step));
  const options = {
    piece, solid: values.variant === "Solid",
    menu: values.menu as "Closed" | "Open" | "Services" | "Project brief" | undefined,
    icon: typeof values.icon === "string" ? values.icon.toLowerCase() as ReplicaHeaderIcon : undefined,
    label: typeof values.label === "string" ? values.label : undefined,
    dutch: values.locale === "Dutch",
    contact: Boolean(values.contact) || piece === "navigation",
    socialRail: preset === "social-links" && !piece,
    opened: typeof values.opened === "boolean" ? values.opened : undefined,
    progress: values.animate === false ? Number(values.progress) : undefined,
    slide: values.slide ? slides.indexOf(String(values.slide)) : undefined,
    current: values.current !== false,
    thumbnails: !values.thumbnails || values.thumbnails === "Auto" ? undefined : values.thumbnails === "Open",
    onSlide: (index: number) => piece === "thumbnail-item" ? change("current", true) : change("slide", slides[index]),
    previewControls: !!props.mode,
    inlineSwitch: demo === "language" && preset === "responsive",
    autoPlay: values.playing !== false,
    overlay: typeof values.overlay === "string" ? values.overlay : undefined,
    brief: isField ? {
      step,
      error: values.state === "Error" ? String(values.error) : "",
      field: { label: String(values.label), placeholder: String(values.placeholder ?? "") },
      data: step === 0 ? { projectTypes: projectTypes.filter((_, index) => values[`choice${index}`]) } :
        { [fields[step].key]: ["Empty", "Error", "Focus"].includes(String(values.state)) ? "" : String(values.value ?? "") },
    } : step < 0 ? undefined : {
      step: step < 5 ? step : 0, submitted: step === 5,
      error: step === 6 ? "Select at least one option" : undefined,
      data: values.prefill ? {
        projectTypes: ["Branding"], name: String(values.name), email: String(values.email),
        company: String(values.company), message: String(values.message),
      } : undefined,
    },
  };
  const session = JSON.stringify([options.menu, options.opened, options.overlay, options.brief, options.slide, options.thumbnails, options.dutch,
    piece === "button" && [options.label, options.solid]]);
  useEffect(() => {
    let mounted = true;
    void document.fonts.ready.then(() => {
      if (!mounted) return;
      const selector = isField ? ".replica-brief__field.is-active" : pieceTargets[piece] ?? ".replica-global-specimen";
      const specimen = stage.current?.querySelector<HTMLElement>(selector);
      if (demo === "brief-form" && !piece && props.mode === "context") {
        specimen?.querySelector(".replica-brief__field.is-active")?.scrollIntoView({ block: "nearest" });
      }
      if (specimen && piece) specimen.dataset.componentPreviewTarget = "true";
      setTarget(specimen ?? null);
    });
    return () => { mounted = false; };
  }, [session, isField, piece, demo, props.mode]);
  usePreviewEffects(props.mode ? target : null, values);
  usePreviewInteractions(props.mode ? target : null, change);
  return (
    <Boundary {...props} family={binding.families[0]} ready={!!target}
      className={`component-preview--global ${values.controls ? "show-video-controls" : ""}`}>
      <div className="component-preview__stage" ref={stage} data-demo={demo} data-piece={piece}
        data-clock={values.showClock} data-socials={values.showSocials} data-animate={values.animate}
        onChangeCapture={(event) => {
          if (piece !== "choices" || !(event.target instanceof HTMLInputElement)) return;
          const choices = event.currentTarget.querySelectorAll<HTMLInputElement>(".replica-brief__choices input");
          const index = [...choices].indexOf(event.target);
          if (index >= 0) change(`choice${index}`, event.target.checked);
        }}
        onClickCapture={(event) => {
          if (piece === "menu-button") change("menu", values.menu === "Closed" ? "Open" : "Closed");
          if (!props.mode || !values.locale || !(event.target instanceof Element)) return;
          const link = event.target.closest<HTMLAnchorElement>(".replica-language-switch a");
          if (link) change("locale", link.pathname.startsWith("/nl") ? "Dutch" : "English");
        }}>
        <ReplicaGlobalSpecimen demo={demo} key={session} options={options} />
      </div>
    </Boundary>
  );
}

type Model = NonNullable<Awaited<ReturnType<typeof captureModel>>>;
const noControls: Control[] = [];
const preventCalendar = () => undefined;
// Preserve the enhanced DOM, event listeners and active media when only
// the inspector state changes and the prepared markup stays the same.
const PreviewFragment = memo(SourceFragment);
const PreviewPage = memo(SourcePage);
const cameraMessages: Record<string, string> = {
  Requesting: "Waiting for camera permission…",
  Denied: "Camera access was not granted.",
  Unavailable: "Camera unavailable on this device.",
};

function CapturePreview({ selection, ...props }: ComponentPreviewProps & { selection: SourceSelection }) {
  const route = sourceFileRoute(selection.pageFile);
  const isolated = props.mode === "isolated" && (props.view === "source"
    ? canIsolateFamily(selection.family ?? "") : canIsolate(props.id ?? ""));
  const [model, setModel] = useState<Model | null | "failed">(null);
  const [target, setTarget] = useState<HTMLElement | null>(null);
  useEffect(() => {
    let active = true;
    loadSourceMarkup(route)
      .then((html) => active ? captureModel(html, selection, props.id ?? "", isolated) : null)
      .then((result) => { if (active) setModel(result ?? "failed"); })
      .catch(() => { if (active) setModel("failed"); });
    return () => { active = false; };
  }, [route, selection, isolated, props.id]);
  const capture = model && model !== "failed" ? model : null;
  const [values, change] = usePreviewControls(capture?.controls ?? noControls, props.args);
  const markup = useMemo(() => capture?.render(values, props.theme), [capture, values, props.theme]);
  const previewTarget = useMemo(() => ({
    selector: "[data-component-preview-target]", state: selection.state,
  }), [selection.state]);
  const onReady = useCallback((root: HTMLElement) => {
    if (props.mode && props.view === "inventory") prepareStickyLabels();
    const element = root.querySelector<HTMLElement>("[data-component-preview-target]") ?? root;
    if (!isolated && element.matches(".js-content-slider")) {
      setTarget(element.closest<HTMLElement>(".js-case-item"));
      return;
    }
    setTarget(element);
  }, [props.mode, props.view, isolated]);
  usePreviewEffects(target, values);
  usePreviewInteractions(target, change);

  if (model === "failed") return <PreviewError {...props} />;
  const fragment = isolated && !!capture;
  const camera = typeof values.camera === "string" ? values.camera : "";
  return (
    <Boundary {...props} selection={selection} ready={!!target}
      className={fragment ? "component-preview--isolated" : `component-preview--source${camera ? " preview-camera" : ""}`}>
      {!capture ? null : fragment && markup ? (
        <div className="component-preview__stage" data-case={capture.isCase}
          onClickCapture={(event) => {
            if (!(event.target instanceof Element)) return;
            if (event.target.closest(".js-mobile-toggle-button")) {
              change("state", values.state === "Expanded" ? "Collapsed" : "Expanded");
            }
            const link = event.target.closest("a");
            const service = link?.dataset.previewTab;
            if (service) change("service", values.service === service ? "None" : service);
            if (values.locale && link?.closest(".ll-part--lang-switch")) {
              const dutch = link.classList.contains("js-lang-switch-toggle") ? values.locale !== "Dutch" : link.pathname.startsWith("/nl");
              change("locale", dutch ? "Dutch" : "English");
            }
          }}
          onKeyDownCapture={(event) => {
            if (event.key === " " && event.target instanceof HTMLAnchorElement && event.target.dataset.previewTab) {
              event.preventDefault();
              event.target.click();
            }
          }}>
          <PreviewFragment html={markup} theme={props.theme} onReady={onReady} onCalendarRequest={preventCalendar}
            className="preview-fragment" rewriteAssets={false} />
        </div>
      ) : (
        <PreviewPage route={route} previewTarget={previewTarget} previewMarkup={markup} onPreviewReady={onReady} />
      )}
      {cameraMessages[camera] && <div className="preview-camera-message" role="status">
        <span>{cameraMessages[camera]}</span>
        <button type="button" onClick={() => change("camera", "Inactive")}>Back to contact</button>
      </div>}
    </Boundary>
  );
}
