import type { MouseEvent } from "react";
import { overlayAction } from "./overlays";
import { aboutContactAction } from "./about-contact";
import { sectionDestination } from "./catalog";

export const sectionLink = "ll:section-link";

// The index and the frame share one set of supported actions. Everything else
// remains inspectable without contacting a live site, calendar or camera.
export function previewAction(node: Element) {
  const local = overlayAction(node) ?? aboutContactAction(node);
  if (local) return local;
  if (node.closest(".replica-brief") || node.matches(
    ".replica-hamburger, .replica-menu__topline-hit, .replica-menu-scrim, " +
    ".replica-menu-services > button, .replica-menu-nav__actions button, " +
    ".js-sticky-item .js-title-toggle, .js-settings-container .js-title-toggle, " +
    ".js-case-item:not(.is-replica-case-mobile), .js-work-categories .js-tag-item",
  )) return "native";
  if (node.matches(".replica-menu-nav__pitchdeck button, .js-open-pitchdeck-sticky")) return "#pitchdeck";
  if (node.matches('.replica-mobile-reel, .js-toggle-showreel, .js-showreel-mobile-toggle')) return "#showreel";
  if (node.matches('a[href="#form"], [data-open-form]')) return node.closest("[data-context]") ? "#form" : "#brief";
  if (node.matches(".replica-header a, .ll-part--buttons-button, .js-children-container a, a.ll-block--case-item-title")) {
    const path = node.getAttribute("href");
    if (path && sectionDestination(path)) return path;
  }
}

export function handlePreviewClick(event: MouseEvent<HTMLDivElement>) {
  const node = (event.target as Element).closest("a, button, input, textarea, label, [data-open-form]");
  if (!node) return;
  const action = previewAction(node);
  if (action === "native") return;
  event.preventDefault();
  event.stopPropagation();
  if (action === "#form") {
    window.dispatchEvent(new CustomEvent("ll:open-overlay", { detail: "brief" }));
  } else if (action) {
    document.dispatchEvent(new CustomEvent(sectionLink, { detail: action }));
  }
}
