import { loadSourceMarkup } from "@/src/components/source-page";

export const cameraExamples = new Set(["join-in-our-dna-interactive-module",
  "activate-camera-control",
  "camera-preview-video-surface",
  "back-to-contact-control",
  "grid-settings-panel",
  "grid-settings-input-control",
  "dark-light-appearance-toggle"]);

// Prefer a named component boundary. Some captured groups only have layout
// classes, so pick their wrapper explicitly instead of going up a whole section.
function parentOf(node: HTMLElement, id: string): HTMLElement {
  const parent = node.parentElement!;
  const section = node.closest<HTMLElement>(".ll-section, footer");
  if (node === section) return node;
  if (section && node.matches(".ll-block--service-card, .ll-block--testimonial-card")) return section;
  // In the raw inventory the slider is a child of a live row. That row
  // supplies the media when expanded. Isolation populates its own slots.
  if (id === "project-media-gallery-stream") return node.closest<HTMLElement>(".js-case-item") ?? node;
  // The floating Work link uses the bounds of its own section to appear.
  if (node.matches(".js-sticky-button") && section) return section;
  if (node.matches(".ll-part--tag-item, .js-socials-link, .js-award-list-item")) return parent;
  const sticky = node.closest<HTMLElement>(".js-sticky-item");
  if (sticky) return sticky;
  switch (id) {
    case "view-case-link": case "external-project-site-link": case "service-tab-button": case "call-us-contact-teaser": case "our-culture-link": case "brief-us-cta":
    case "global-footer-contact-cta": case "case-study-view-all-work-cta": case "case-footer-cta": case "services-common-view-all-work-cta": case "service-footer-contact-cta":
    case "postal-address-block": case "phone-link": case "email-link": case "contact-action-group": case "social-follow-section": case "contact-person-phone-chip":
    case "list-websites": case "list-marketing": case "services-callout-copy":
    case "kpi-stat-item": case "platform-technology-statement": case "shopify-platform-statement": case "service-capability-list": case "credits-block": case "core-value-description": case "process-step-description":
      return parent;
    case "core-value-index-label": case "core-value-headline": case "service-hero-video-media": case "inline-autoplay-video": case "case-intro-description":
      return parent.parentElement!;
    case "process-step-number": case "process-step-eyebrow": case "process-step-title": case "process-capability-list": case "process-capability-text":
      return node.closest<HTMLElement>('[data-component="blocks/process_item"]')!.parentElement!;
    case "next-service-control":
      return node.querySelector<HTMLElement>(".js-sticky-item") ?? node;
    case "kpi-numeric-value":
      return node.closest<HTMLElement>(".min-h-10") ?? parent;
  }
  return parent.closest<HTMLElement>([
    ".js-buttons-container", ".js-member-item", ".ll-block--team-member-list",
    ".ll-block--testimonial-card", ".ll-block--service-column", ".js-swiper",
    ".js-case-item", ".js-marquee-container", ".ll-block--stacking-cards",
    '[data-component="blocks/process_item"]', '[data-component="blocks/case_highlighted"]',
  ].join(",")) ?? section ?? node;
}

async function workIndex(node: HTMLElement, list: HTMLElement | null) {
  const existing = node.closest<HTMLElement>(".ll-section--case_overview");
  if (existing) return existing;
  const work = document.createElement("template");
  work.innerHTML = await loadSourceMarkup("/work/");
  const section = work.content.querySelector<HTMLElement>(".ll-section--case_overview")!;
  const projects = section.querySelector<HTMLElement>(".js-cases-list")!;
  if (list) {
    // Curated indexes keep their own project selection and ordering.
    projects.replaceWith(list);
  } else {
    // Keep the selected instance (including edits) at its real position in Work.
    const row = [...projects.querySelectorAll<HTMLElement>(".js-case-item")]
      .find((item) => item.dataset.slug === node.dataset.slug);
    if (row) row.replaceWith(node);
    // A few archived source instances only exist in a curated collection.
    else projects.replaceWith(node.closest(".js-cases-list")!);
  }
  return section;
}

// Retain the original scroller for motion and input handlers, mounting only
// the parent composition so scrolling never reveals unrelated page content.
export async function prepareContext(node: HTMLElement, id: string) {
  if (node.id === "page") return node;
  const content = node.closest<HTMLElement>(".js-scroll-content")!;
  // The camera is a sibling composition in Contact. Its mobile trigger
  // happens to share the information column in the original responsive DOM.
  if (id === "contact-footer-closing-line") node.querySelector(".js-mobile-video-room-button")?.remove();
  if (["project-title", "view-hover-affordance", "parenthesized-plus-view-affordance"].includes(id) && window.innerWidth < 1000) {
    // Project rows have separate desktop and linked mobile title blocks.
    const mobileTitle = node.closest(".js-case-item")?.querySelector("a.ll-block--case-item-title");
    node = mobileTitle?.querySelector<HTMLElement>(id === "project-title" ? ".ll-heading-6" : ".js-view-hover") ?? node;
  }
  if (cameraExamples.has(id)) {
    // The simulated camera, grid and back controls share section handlers.
    // Keep their host, remove the two independent columns of contact content.
    const section = node.closest<HTMLElement>(".ll-section--contact")!;
    section.querySelector(".js-contact-title")?.parentElement?.remove();
    section.querySelector(".js-get-in-touch-label")?.parentElement?.remove();
    content.replaceChildren(section);
    content.dataset.previewParent = "camera";
    return node;
  }
  // Home and related lists have their own section and follow-up link.
  // Only the dedicated Work index owns the floating category filter.
  if (["featured-work-section",
    "related-work-section",
    "service-related-work-section",
    "service-feature-tile-card",
    "ecommerce-feature-pair-award-winning-mobile-first",
    "process-steps-container",
    "core-values-section"].includes(id)) {
    const section = node.closest<HTMLElement>(".ll-section")!;
    content.replaceChildren(section);
    content.dataset.previewParent = "section";
    return section;
  }
  const list = node.matches(".js-cases-list") ? node :
    node.matches('[data-component="blocks/case_highlighted"]') ? node.querySelector<HTMLElement>(".js-cases-list") : null;
  if (list || (node.matches(".js-case-item") && id !== "project-media-gallery-stream")) {
    const index = await workIndex(node, list);
    content.replaceChildren(index);
    content.dataset.previewParent = "work-index";
    return list ?? node;
  }

  if (id === "filters") {
    const rows = [...content.querySelectorAll<HTMLElement>(".js-cases-list .js-case-item")];
    for (const button of node.querySelectorAll<HTMLElement>(".js-tag-item")) {
      button.dataset.previewCount = String(rows.filter((row) => row.dataset["tag" + button.dataset.tag]).length);
    }
  }
  const parent = ["filters",
    "footer-callout",
    "services-callout",
    "enquiry",
    "actions",
    "contact-action-group",
    "contact-footer-closing-line",
    "kpi-statistics-grid",
    "branding-outcome-metrics-variant",
    "website-performance-metrics-variant",
    "marketing-growth-metrics-variant",
    "client-logo-marquee", "client-logo-strip", "horizontal-logo-marquee"].includes(id) ? node : parentOf(node, id);
  if (parent.matches(".js-buttons-container")) {
    // The standalone project action group should retain its two actions.
    // Contact itself swaps these for phone and email on small screens.
    parent.querySelectorAll('a[href^="tel:"], a[href^="mailto:"]').forEach((item) => item.remove());
    parent.dataset.previewActions = "project";
  }
  if (parent.matches(".ll-section, footer")) {
    content.replaceChildren(parent);
    content.dataset.previewParent = "section";
  } else {
    const container = document.createElement("div");
    container.className = "ll-container";
    container.append(parent);
    content.replaceChildren(container);
    content.dataset.previewParent = "group";
  }
  // The captured selector can point inside a Mini Card. Its outer box owns
  // the title toggle, collapsed state and full bounds.
  return parent.matches(".js-sticky-item") ? parent : node;
}
