"use client";

import { createElement, type ElementType, type ReactNode } from "react";
import {
  ActionGroup, Backdrop, Button, Callout, Card, ContactDetails, DetailList, DetailRow, Divider,
  Figure, FilterBar, HeroStatement, Icon, Image, Link, LinkGroup, List, ListGroup,
  Marquee, MediaGallery, MiniCard, ProgressBar, ProjectEnquiry, ProjectList, ProjectRow,
  SectionHeader, Slider, StackingPanel, Switch, Tag, TeamList, Text, ThumbnailStack, ToggleGroup, Video,
} from "./index";

// The archived page supplies localized content, layout classes and motion hooks.
// Select the React owners before mount, while both responsive branches are present.
// The section inspector can then limit its tree to what is actually visible.
function componentRoots(root: DocumentFragment) {
  const owners = new Map<Element, ElementType>();
  function bind(selector: string, component: ElementType) {
    for (const node of root.querySelectorAll(selector)) owners.set(node, component);
  }

  bind("h1,h2,p,div.js-text-reveal,span.js-text-reveal,.ll-part--label,.js-text-container", Text);
  bind("svg", Icon);
  bind("img", Image);
  bind("video", Video);
  bind("a[href]", Link);
  bind('button,a[href="#form"]', Button);
  bind("div.js-line, .js-case-item > div:first-child", Divider);
  bind(".ll-part--tag-item", Tag);
  bind(".js-pagination,.js-progres-line-container,.js-stacking-card > div:first-child:has(.js-progress-bar)", ProgressBar);
  bind(".js-backdrop-video-item", Backdrop);
  bind(".js-open-pitchdeck-sticky > div:has(.js-image)", ThumbnailStack);
  bind(".js-sticky-item,.js-settings-container,.js-sticky-video-room,.ll-block--contact-card", MiniCard);
  bind("div.ll-part--lang-switch", Switch);
  for (const link of root.querySelectorAll('.ll-part--lang-switch a[data-active="true"]')) {
    link.setAttribute("aria-current", "page");
  }
  bind(".js-grid-size-slider", Slider);
  bind(".js-settings-container div:has(> .js-dark)", ToggleGroup);
  bind("div:has(> .js-get-in-touch-label)", ContactDetails);
  bind(".js-buttons-container", ActionGroup);

  bind("footer > div:has(> .ll-block--contact-card),.ll-section--services div:has(> .ll-block--contact-card)", Callout);
  bind("footer > div:has(> .ll-part--label)", ProjectEnquiry);
  bind("footer div:has(> .ll-part--buttons-button)", ActionGroup);
  bind(".ll-section--services div:has(> .ll-part--buttons-button + .ll-part--buttons-button)", LinkGroup);
  bind(".ll-block--service-card,.ll-block--testimonial-card", Card);
  bind("div:has(> .ll-block--service-column + .ll-block--service-column),div:has(> .ll-block--service-card)", ListGroup);
  bind(".ll-block--service-column,.ll-add-stackingCard", List);
  bind(".js-stacking-card", StackingPanel);
  bind(".js-team-member-list-container", TeamList);
  bind(".js-marquee-container", Marquee);
  bind(".js-work-categories", FilterBar);
  bind(".js-cases-list", ProjectList);
  bind("button.js-case-item", ProjectRow);
  bind(".js-highlighted-images,.js-content-slider,.js-image-slider,.ll-block--mobile-gallery-images", MediaGallery);
  bind(".ll-section--dual_content div:has(> div > img):has(> .ll-add-tag)", Figure);
  bind("div:has(> .js-award-list-item)", DetailList);
  bind(".js-award-list-item", DetailRow);
  for (const row of root.querySelectorAll(".ll-section--usps .ll-body-md:has(.js-text-reveal)")) {
    owners.set(row, DetailRow);
    if (row.parentElement) owners.set(row.parentElement, DetailList);
  }
  return owners;
}

const names: Record<string, string> = {
  class: "className", playsinline: "playsInline", autoplay: "autoPlay", fetchpriority: "fetchPriority",
  tabindex: "tabIndex", viewbox: "viewBox", srcset: "srcSet", crossorigin: "crossOrigin",
  "stroke-width": "strokeWidth", "fill-rule": "fillRule", "clip-rule": "clipRule",
};
const boolean = new Set(["muted", "loop", "autoPlay", "playsInline", "hidden", "inert", "disabled", "controls"]);

function properties(node: Element, key: number) {
  const props: Record<string, unknown> = { key };
  for (const attr of node.attributes) {
    const name = names[attr.name] ?? attr.name;
    if (!/^[a-zA-Z_][\w:.-]*$/.test(name) || /^on/i.test(name)) continue;
    if (name === "style") {
      const declaration = (node as HTMLElement).style;
      const style: Record<string, string> = {};
      for (const field of declaration) {
        const property = field.startsWith("--") ? field : field.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
        style[property] = declaration.getPropertyValue(field);
      }
      props.style = style;
    } else if (name === "value" && node.localName === "input") {
      props.defaultValue = attr.value;
    } else {
      props[name] = boolean.has(name) ? true : attr.value;
    }
  }
  return props;
}

// Some headings and their eyebrows are grid siblings. Group those two only,
// leaving the original grid items in their columns.
function groupHeadings(root: DocumentFragment, owners: Map<Element, ElementType>) {
  for (const title of root.querySelectorAll("h1,h2")) {
    const siblings = title.parentElement!;
    const hero = title.localName === "h1";
    if (!hero && !siblings.querySelector(":scope > .js-cases-list")) continue;
    const label = siblings.querySelector(":scope > .ll-part--label, :scope > div:has(> .ll-part--label)");
    if (!label || (title.previousElementSibling !== label && title.nextElementSibling !== label)) continue;
    const first = title.previousElementSibling === label ? label : title;
    const second = first === label ? title : label;
    const group = document.createElement("div");
    group.style.display = "contents";
    first.before(group);
    group.append(first, second);
    owners.set(group, hero ? HeroStatement : SectionHeader);
  }
}

const ownTag = new Set<ElementType>([Icon, Text, MiniCard, ProgressBar, Slider, Switch, Tag]);

export function renderPageMarkup(markup: string): ReactNode {
  const template = document.createElement("template");
  template.innerHTML = markup;
  const root = template.content;
  const owners = componentRoots(root);
  groupHeadings(root, owners);
  function render(node: ChildNode, key: number): ReactNode {
    if (node.nodeType === Node.TEXT_NODE) return node.textContent;
    if (node.nodeType !== Node.ELEMENT_NODE) return null;
    const element = node as Element;
    const tag = element.localName;
    if (tag === "script") return null;
    const component = owners.get(element);
    const props = properties(element, key);
    if (component && (ownTag.has(component) || (component === Button && tag === "a"))) props.as = tag;
    if (element.firstChild) props.children = Array.from(element.childNodes, render);
    return createElement(component ?? tag, props);
  }
  return Array.from(root.childNodes, render);
}
