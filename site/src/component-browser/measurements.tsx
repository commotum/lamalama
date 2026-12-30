"use client";

import { useEffect, useState, type RefObject } from "react";
import { Icon } from "./icons";
import { CopyButton } from "./inspector";
import { palette, round } from "./tokens";

// Shell stories can share the same overlay. Measure the named part first.
const parts: Record<string, string> = {
  "page-loading-progress-counter": ".replica-loader__counter", "sticky-bar-full-screen-positioning-wrapper": ".replica-bottom-rail__inner",
  "sticky-actions-label": ".replica-bottom-rail__follow", "sticky-action-button-item": ".replica-bottom-rail__inner > a",
  "menu-open-trigger": ".replica-menu__topline", "menu-close-minimize-control": ".replica-menu__topline-hit", "primary-navigation-link-list": ".replica-menu-nav",
  "social-links-cluster": ".replica-bottom-rail__inner", "pitchdeck-trigger": ".replica-menu-nav__pitchdeck", "pitchdeck-close-minimize-control": ".js-close-pitchdeck",
  "video-play-pause-control": ".replica-video-controls__left button", "video-elapsed-time-readout": ".replica-video-controls__left > span",
  "video-duration-readout": ".replica-video-controls__left > span", "video-mute-unmute-control": ".replica-video-controls > .replica-video-control-label",
  "video-close-minimize-control": ".replica-overlay-close", "form-error-state": ".replica-brief__field.is-active small",
  "in-page-section-thumbnail-rail": ".replica-pitchdeck__thumbs", "embedded-about-section-navigator": ".replica-pitchdeck__thumbs",
  "section-thumbnail-item": ".js-pitchdeck-thumbnail.is-active", "in-page-section-thumbnail-nav-item": ".js-pitchdeck-thumbnail.is-active",
};

function defaultElement(doc: Document, id: string) {
  const target = doc.querySelector("[data-component-preview-target]");
  if (target) return target.matches(".ll-part--buttons-button") ? target.querySelector(".js-inner") ?? target : target;
  const part = parts[id] && doc.querySelector(parts[id]);
  if (part && part.getClientRects().length) return part;
  return doc.querySelector(".replica-pitchdeck__wrapper, .replica-video-modal, .replica-brief") ??
    doc.querySelector(".replica-menu, .replica-bottom-rail, .replica-loader");
}

function measure(node: Element) {
  const style = getComputedStyle(node);
  const rect = node.getBoundingClientRect();
  const color = (value: string) => {
    if (value === "rgba(0, 0, 0, 0)") return "transparent";
    const key = Object.keys(palette).find((key) => {
      const channels = style.getPropertyValue("--" + key).trim().replace(/\s+/g, ", ");
      return value === `rgb(${channels})`;
    });
    return key ? `rgb(var(--${key}))` : value;
  };
  const properties = {
    display: style.display, "box-sizing": style.boxSizing, gap: style.gap, border: style.border,
    width: style.width, height: style.height, padding: style.padding, "border-radius": style.borderRadius,
    color: color(style.color), "background-color": color(style.backgroundColor),
    "font-family": style.fontFamily, "font-size": style.fontSize, "font-weight": style.fontWeight,
    "line-height": style.lineHeight, "letter-spacing": style.letterSpacing, "text-transform": style.textTransform,
  };
  const key = [...node.classList].find((name) => /^(ll-|replica-|js-)/.test(name)) ?? node.classList[0];
  return {
    element: node.localName + (key ? "." + key : ""),
    rows: {
      Size: `${round(rect.width)} × ${round(rect.height)}px`,
      Padding: style.padding, Radius: style.borderRadius, Text: properties.color, Fill: properties["background-color"],
      Font: style.fontFamily.split(",")[0] + " " + style.fontWeight, Type: style.fontSize + " / " + style.lineHeight,
    },
    css: Object.entries(properties).filter(([, value]) => value).map(([name, value]) => `${name}: ${value};`).join("\n"),
  };
}

export function Measurements({ frame, id }: { frame: RefObject<HTMLIFrameElement | null>; id: string }) {
  const [picking, setPicking] = useState(false);
  const [picked, setPicked] = useState<Element | null>(null);
  const [sample, setSample] = useState<ReturnType<typeof measure> | null>(null);
  useEffect(() => {
    const iframe = frame.current;
    if (!iframe) return;
    let marked: Element | null = null;
    let pending = 0;
    let hovered: Element | null = null;
    const read = () => {
      const doc = iframe.contentDocument;
      if (!doc) return;
      const node = hovered ?? (picked?.isConnected ? picked : defaultElement(doc, id));
      if (node !== marked) {
        marked?.removeAttribute("data-ds-measured");
        resize.disconnect();
        marked = node;
        if (marked) {
          marked.setAttribute("data-ds-measured", "");
          resize.observe(marked);
        }
      }
      setSample(node ? measure(node) : null);
    };
    const schedule = () => {
      cancelAnimationFrame(pending);
      pending = requestAnimationFrame(read);
    };
    const resize = new ResizeObserver(schedule);
    const mutations = new MutationObserver(schedule);
    const move = (event: PointerEvent) => {
      hovered = (event.target as Element)?.nodeType === 1 ? event.target as Element : null;
      schedule();
    };
    const select = (event: MouseEvent) => {
      event.preventDefault();
      event.stopImmediatePropagation();
      if ((event.target as Element)?.nodeType === 1) setPicked(event.target as Element);
      setPicking(false);
    };
    const escape = (event: KeyboardEvent) => { if (event.key === "Escape") setPicking(false); };
    const connect = () => {
      const doc = iframe.contentDocument;
      if (!doc) return;
      mutations.disconnect();
      mutations.observe(doc, { childList: true, subtree: true, attributes: true, attributeFilter: ["data-preview-ready", "class"] });
      if (picking) {
        doc.documentElement.setAttribute("data-ds-picking", "");
        doc.addEventListener("pointermove", move, true);
        doc.defaultView?.addEventListener("click", select, true);
        doc.addEventListener("keydown", escape);
      }
      schedule();
    };
    connect();
    iframe.addEventListener("load", connect);
    window.addEventListener("keydown", escape);
    return () => {
      cancelAnimationFrame(pending);
      mutations.disconnect();
      resize.disconnect();
      marked?.removeAttribute("data-ds-measured");
      iframe.removeEventListener("load", connect);
      const doc = iframe.contentDocument;
      doc?.documentElement.removeAttribute("data-ds-picking");
      doc?.removeEventListener("pointermove", move, true);
      doc?.defaultView?.removeEventListener("click", select, true);
      doc?.removeEventListener("keydown", escape);
      window.removeEventListener("keydown", escape);
    };
  }, [frame, id, picking, picked]);
  return <section className="ds-measure">
    <div>
      <h3 className="ds-mono">[ Rendered styles ]</h3>
      {sample && <CopyButton compact label="Copy computed CSS" value={sample.css} />}
    </div>
    {sample && <>
      <code>{sample.element}</code>
      <dl>{Object.entries(sample.rows).map(([name, value]) => <div key={name}><dt>{name}</dt><dd>{value}</dd></div>)}</dl>
    </>}
    <div>
      <button className="ds-inline-btn" type="button" aria-pressed={picking} onClick={() => {
        if (!picking) frame.current?.closest(".ds-playground")?.scrollIntoView({ block: "start" });
        setPicking(!picking);
      }}><Icon name="cursor" size={15} />{picking ? "Cancel selection" : "Pick element"}</button>
      {picked && <button type="button" className="ds-icon" aria-label="Reset selected element" onClick={() => {
        setPicked(null); setPicking(false);
      }}><Icon name="reset" size={15} /></button>}
    </div>
  </section>;
}
