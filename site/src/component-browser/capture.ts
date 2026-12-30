import { tagRowSections } from "./specimens";
import { actionStates, categoryLabel, choice, range, services, text, toggle, videoControls, type Control, type Values } from "./controls";
import { cameraExamples, prepareContext } from "./context";
import type { SourcePagePreviewTarget } from "@/src/components/source-page";

const isolateIds = new Set([
  "portrait-image", "speaker-image", "action-label", "process-capability-text", "list-websites", "list-marketing",
  "services-callout", "services-callout-copy",
  "hero-brand-video-media", "service-detail-panel", "card-websites", "card-marketing", "service-capability-list",
  "capability-item", "culture-teaser-media", "responsive-visibility-variant", "plus-minus-open-close-affordance",
  "plus-minus-disclosure-affordance", "explore-our-culture-label-link", "core-value-card", "awards-table",
  "team-member-card", "team-member-portrait-video-media", "social-follow-section", "quote", "project-image",
  "project-media", "culture-title", "culture-label", "culture-strip", "culture-photo", "services-title",
  "service-label", "service-link", "filter", "count", "telephone", "display", "caption", "copy", "outline",
  "sticky-tag-chip-item", "start-a-project-cta", "schedule-a-call-cta", "get-in-touch-cta", "contact-person-phone-chip",
  "global-footer-contact-cta", "animated-four-layer-button-link-label", "hero-eyebrow-label", "hero-headline",
  "hero-body-copy", "section-label-eyebrow", "work-project-card", "project-title", "project-category-tag-group",
  "project-tag-chip", "view-hover-affordance", "view-case-link", "external-project-site-link", "project-summary",
  "project-media-gallery-stream", "image-media-tile", "video-media-tile", "view-more-work-link", "service-tab-strip",
  "service-tab-button", "call-us-contact-teaser", "client-logo-item", "our-culture-link", "brief-us-cta",
  "next-service-control", "work-archive-eyebrow", "work-archive-heading", "repeated-work-card", "back-to-work-control",
  "case-category-tag-group", "case-intro-description", "external-project-site-cta", "credits-block", "credit-row",
  "related-project-card", "case-study-view-all-work-cta", "case-footer-cta", "service-eyebrow", "service-hero-title",
  "service-attribute-tag-row", "service-attribute-tag", "service-introduction", "service-hero-video-media",
  "editorial-explanation-block", "staff-role-label", "staff-quote-expert-statement", "kpi-stat-item",
  "service-process-intro", "process-step", "process-step-number", "process-step-eyebrow", "process-step-title",
  "process-capability-list", "process-step-description", "platform-technology-statement", "service-project-card",
  "services-common-view-all-work-cta", "service-footer-contact-cta", "shopify-platform-statement",
  "all-in-or-nothing-headline", "culture-attribute-row-team-culture-momentum", "culture-narrative",
  "core-value-index-label", "core-value-headline", "core-value-description", "award-row", "team-member-name",
  "team-member-role-label", "postal-address-block", "phone-link", "email-link", "instagram-link", "linkedin-link",
  "project-brief-form-trigger", "responsive-image", "inline-autoplay-video", "eyebrow-bracket-label",
  "animated-layered-text-link-button", "parenthesized-plus-view-affordance", "tag-chip", "kpi-numeric-value",
  "section-divider-anchor-label",
]);

export function canIsolate(id: string) {
  return isolateIds.has(id);
}

export function canIsolateFamily(family: string) {
  return family.startsWith("parts/") || [
    "blocks/case_item", "blocks/contact_card", "blocks/process_item", "blocks/testimonial_card", "blocks/video/autoplay",
  ].includes(family);
}

function getTarget(root: ParentNode, selection: SourcePagePreviewTarget) {
  const scope = selection.family
    ? root.querySelectorAll<HTMLElement>(`[data-component="${CSS.escape(selection.family)}"]`)[selection.occurrence ?? 0]
    : root.querySelector<HTMLElement>("#page");
  if (!scope || !selection.selector) return scope;
  // Sticky elements are moved into the stack by the page after mount.
  const selector = selection.selector.replace(".replica-source-sticky-stack ", "");
  const nodes = [...scope.querySelectorAll<HTMLElement>(selector)];
  if (scope.matches(selector)) nodes.unshift(scope);
  return nodes[selection.selectorOccurrence ?? 0];
}

const assetChoices: Record<string, string> = {
  Moov: "/media/lamalama-moov-branding-04-1200x800.jpg",
  "Prazeres United": "/media/PZR-004-1200x800.jpg",
  "Jack & AI": "/media/Jackandai07-1200x800.jpg",
  "Home Agency": "/media/Home02-1200x800.jpg",
  Studio: "/media/lamalama-culture-13.jpg",
  Portrait: "/media/lars.jpg",
};

const videoChoices: Record<string, string> = {
  "Studio showreel": "/Showreel.mp4", "Home hero": "/home-hero.mp4", "Sticky preview": "/Showreel-sticky-preview-480.mp4",
};

const labelSelector = [
  ".js-text-container", ".js-text-reveal", ".ll-heading-6", ".ll-part--label", ".ll-add-tag",
  ".js-role", ".ll-body-rg", ".ll-body-md", ".ll-heading-2", ".js-award-list-item span", "h1", "h2", "h3", "p",
].join(",");

function editableLabels(node: HTMLElement) {
  const labels = new Map<string, HTMLElement[]>();
  const candidates = [node, ...node.querySelectorAll<HTMLElement>(labelSelector)];
  for (const el of candidates) {
    if (el.matches("img, video, svg, input, style, script") || el.closest("svg, style, script")) continue;
    if ([...el.children].some((child) => !child.matches("br, .js-indent-item"))) continue;
    const label = el.textContent?.trim().replace(/\s+/g, " ");
    if (!label || /^[+−( )-]+$/.test(label)) continue;
    const group = labels.get(label) ?? [];
    if (group.length || labels.size < 8) {
      group.push(el);
      labels.set(label, group);
    }
  }
  return [...labels];
}

function labelName(node: HTMLElement, index: number, total: number, length: number) {
  if (node.closest(".js-member-item")) return node.closest(".js-role") ? "Role" : "Name";
  if (node.closest(".ll-block--contact-card, .js-phone")) return "Phone";
  if (node.closest(".js-email")) return "Email";
  if (node.closest(".js-contact-description")) return "Address";
  if (node.closest("a.ll-part--buttons-button[href]:not([href='#form'])")) return "Link label";
  if (node.closest(".ll-part--buttons-button")) return "Button label";
  if (node.matches(".ll-add-number")) return "Number";
  if (node.closest(".ll-add-stackingCard")) return "Capability";
  if (node.closest(".js-case-item") && node.closest("a")) return "Link";
  if (node.closest(".js-award-list-item")) {
    if (node.closest(".ll-section--awards")) return node.closest(".ll-add-tag") ? "Count" :
      node.closest(".js-award-list-item")?.querySelector(".js-text-reveal") === node ? "Organization" : "Award";
    return index % 2 === 0 ? "Role" : "Name";
  }
  const metric = node.closest(".min-h-10");
  if (metric) return node.closest(".ll-add-tag") ? "Value" : "Caption";
  if (node.matches("h1,h2,h3,[class*='ll-heading-']")) return "Title";
  if (node.closest(".ll-part--tag-item")) return total === 1 ? "Label" : "Tag";
  if (node.closest(".js-description")) return "Description";
  if (node.closest(".ll-block--testimonial-card .ll-body-md")) return "Quote";
  if (node.matches("p") || length > 70) return "Text";
  if (node.closest(".ll-part--label")) {
    if (node.closest(".ll-block--testimonial-card")) return "Role";
    if (node.closest(".ll-block--service-column")) return "Label";
    return node.closest(".ll-section--hero_basic, .ll-section--hero_extended, .ll-section--hero_service, .ll-block--stacking-cards, [data-component='blocks/process_item']") ? "Eyebrow" : "Label";
  }
  return total > 1 ? `Label ${index + 1}` : "Label";
}

// Lists preserve the typography and reveal markup of the source. Editing a
// line should never change a second line just because their copy matches.
function listBody(node: HTMLElement) {
  if (node.matches(".ll-add-stackingCard")) return node;
  if (node.matches(".ll-block--service-column")) return node.querySelector<HTMLElement>(":scope > .ll-body-md");
}

function renderList(node: HTMLElement, values: Values) {
  const list = listBody(node);
  if (!list || !list.firstElementChild || typeof values.items !== "string") return;
  const template = list.firstElementChild;
  const lines = values.items.split("\n").map(line => line.trim()).filter(Boolean);
  list.setAttribute("role", "list");
  list.replaceChildren(...lines.map(line => {
    const item = template.cloneNode(false) as HTMLElement;
    item.setAttribute("role", "listitem");
    item.textContent = line;
    return item;
  }));
  if (typeof values.label === "string") {
    for (const title of node.querySelectorAll(".ll-part--label .js-text-container")) title.textContent = `[ ${values.label} ]`;
  }
}

// Work on inert templates. Set textContent on plain leaves before running the
// original text splitting and motion code so all reveal layers stay in sync.
export async function captureModel(markup: string, selection: SourcePagePreviewTarget, id: string, isolated: boolean) {
  if (id === "next-service-control" && isolated) selection = { ...selection, selector: ".js-sticky-item" };
  if (id === "awards-table" && isolated) selection = { ...selection, selector: ".ll-section--awards .js-content div:has(> .js-award-list-item)" };
  if (id === "responsive-visibility-variant") selection = { ...selection, selector: ".ll-section--case_highlighted .js-case-item" };
  const template = document.createElement("template");
  template.innerHTML = markup;
  const original = getTarget(template.content, selection);
  if (!original) return null;
  if (id === "culture-strip" && isolated) {
    original.tabIndex = 0;
    original.setAttribute("role", "region");
    original.setAttribute("aria-label", "Studio photos");
  }
  if (isolated && id === "hero-brand-video-media") original.setAttribute("src", "/home-hero.mp4");
  // The live project row moves its thumbnails into empty slide slots on
  // expansion. Populate just those slots, without mounting an entire row.
  if (isolated && id === "project-media-gallery-stream") {
    const row = original.closest(".js-case-item")!;
    const tiles = row.querySelectorAll(".js-highlighted-images .js-image-item");
    original.querySelectorAll<HTMLElement>(".js-content-image-container").forEach((slot, index) => {
      const tile = tiles[index];
      if (!tile) return;
      const media = tile.querySelector<HTMLElement>("img, video");
      const width = Number(media?.dataset.width), height = Number(media?.dataset.height);
      if (width && height) slot.style.aspectRatio = `${width} / ${height}`;
      slot.append(tile);
    });
  }
  const node = isolated ? original : await prepareContext(original, id);
  // Pruning changes occurrence indexes. Carry the exact target through clones.
  node.dataset.componentPreviewTarget = "true";
  const isCase = node.matches(".js-case-item");
  const isIndex = node.matches(".js-cases-list");
  const isButton = node.matches(".ll-part--buttons-button,[data-component='parts/buttons/button']");
  const hasAction = isButton || node.matches("a, button, .ll-block--contact-card, .ll-part--buttons-label");
  const hasArrow = isButton && !!node.querySelector(".js-arrow");
  const isCamera = cameraExamples.has(id);
  const isDisclosure = id === "plus-minus-open-close-affordance" || node.matches(".js-mobile-toggle-button");
  const servicePanels = id === "service-tab-strip" && isolated
    ? node.closest(".ll-section--services")?.querySelectorAll(".ll-block--service-column") : null;
  const languageSwitch = node.matches(".ll-part--lang-switch");
  const isVideo = node.matches("video");
  const isImage = node.matches("img");
  const list = listBody(node);
  const labels = isIndex || list || id === "filters" ? [] : editableLabels(node);
  const controls: Control[] = [];
  const filters = template.content.querySelectorAll<HTMLElement>('[data-preview-parent] .js-work-categories .js-tag-item');
  if (filters.length) controls.push(choice("category", "Category", [...filters].map(categoryLabel)));
  if (servicePanels) controls.push(choice("service", "Preview service", ["None", ...services]));
  if (languageSwitch) controls.push(choice("locale", "Language", ["English", "Dutch"]));
  if (node.matches(".js-sticky-item")) controls.push(choice("state", "State", ["Expanded", "Collapsed"]));
  else if (id === "project-media-gallery-stream" && !isolated) controls.push(choice("state", "State", ["Expanded", "Collapsed"]));
  else if (isCase) controls.push(choice("state", "State", ["Collapsed", "Hover", "Expanded"]));
  else if (id === "filter") controls.push(choice("state", "State", ["Default", "Selected", "Hover", "Focus", "Disabled"]));
  else if (isDisclosure) controls.push(choice("state", "State", ["Collapsed", "Expanded"]));
  else if (isCamera) {
    controls.push(choice("camera", "Camera simulation", ["Inactive", "Requesting", "Active", "Denied", "Unavailable"],
      ["back-to-contact-control", "grid-settings-panel", "grid-settings-input-control", "dark-light-appearance-toggle"].includes(id) ? "Active" : "Inactive"));
    controls.push(toggle("settings", "Grid settings", ["grid-settings-panel", "grid-settings-input-control", "dark-light-appearance-toggle"].includes(id)));
    controls.push(range("grid", "Grid size", 2, 1, 24), choice("appearance", "Appearance", ["Dark", "Light"]));
  } else if (hasAction) controls.push(choice("state", "State", actionStates, isolated && id === "animated-four-layer-button-link-label" ? "Hover" : "Default"));
  else if (node.matches(".js-member-item")) controls.push(choice("state", "State", ["Default", "Hover"], id === "team-member-portrait-video-media" ? "Hover" : "Default"));

  if (isButton && !isDisclosure || servicePanels) controls.push(choice("variant", "Variant", ["Original", "Solid", "Outline", "Text"],
    isolated && id === "animated-layered-text-link-button" ? "Text" : "Original"));
  if (list) {
    const title = node.querySelector(".ll-part--label .js-text-container")?.textContent;
    if (title) controls.push(text("label", "Label", title.replace(/^\[\s*|\s*\]$/g, "")));
    const lines = [...list.children].map(el => el.textContent?.trim()).join("\n");
    controls.push(text("items", "Items (one per line)", lines, true));
  }
  const counts = new Map<string, number>();
  labels.forEach(([label, [first]], index) => {
    const name = labelName(first, index, labels.length, label.length);
    const n = (counts.get(name) ?? 0) + 1;
    counts.set(name, n);
    // The contact actions share one CTA in the source capture. Preserve the
    // selected example's wording as it moves into its button group.
    const initial = id === "get-in-touch-cta" && index === 0 ? "Get in touch" : label;
    controls.push(text(`text${index}`, n > 1 ? `${name} ${n}` : name, initial, label.length > 52));
  });
  if (hasArrow) controls.push(toggle("arrow", "Show arrow", true));
  if (!tagRowSections(id) && node.querySelector(".ll-part--tag-item")) controls.push(toggle("tags", "Show tags", true));
  if (!isIndex && (isImage || node.querySelector("img[src]"))) {
    const portrait = node.querySelector("img[src]")?.closest(".ll-block--contact-card");
    controls.push(choice("image", isImage ? "Image" : node.matches(".ll-block--testimonial-card") ? "Speaker" : portrait ? "Portrait" : "First image", ["Original", ...Object.keys(assetChoices)]));
    if (isImage) {
      controls.push(text("alt", "Alternative text", node.getAttribute("alt") ?? ""));
      if (isolated && id === "portrait-image") controls.push(range("size", "Size", 64, 20, 160));
      controls.push(range("radius", "Corner radius (%)", 0, 0, 50));
    }
  }
  if (isImage || isVideo) controls.push(choice("fit", "Object fit", ["Original", "Cover", "Contain", "Fill"]));
  if (isVideo) controls.push(choice("clip", "Video", ["Original", ...Object.keys(videoChoices)]));
  if (!isIndex && (isVideo || node.querySelector("video"))) controls.push(...videoControls());
  if (isVideo) controls.push(toggle("loop", "Loop", true), toggle("controls", "Show controls", false));
  if (node.matches(".js-marquee-container") || node.querySelector(".js-marquee-container")) {
    controls.push(toggle("marquee", "Animate logos", true), toggle("reverse", "Reverse direction", false));
  }
  if (isolated && !isCase) {
    controls.push(range("scale", "Scale", 100, 50, 200, 5));
  }
  if (!controls.length || id === "12-column-site-grid-container") {
    controls.push(range("opacity", "Opacity", 100, 10, 100, 5));
  }

  function render(values: Values, theme: string) {
    const copy = (isolated ? node! : template.content).cloneNode(true);
    if (!isolated) (copy as DocumentFragment).querySelector<HTMLElement>("#page")!.dataset.theme = theme;
    const target = isolated ? copy as HTMLElement : (copy as DocumentFragment).querySelector<HTMLElement>("[data-component-preview-target]")!;
    if (list) renderList(target, values);
    const groups = labels.length ? editableLabels(target) : [];
    groups.forEach(([original, elements], index) => {
      const value = values[`text${index}`];
      if (typeof value !== "string" || value === original) return;
      elements.forEach((el) => {
        const indent = el.querySelector(".js-indent-item");
        el.textContent = value;
        if (indent) el.prepend(indent);
      });
    });
    if (values.variant && values.variant !== "Original") target.dataset.previewVariant = String(values.variant);
    if (isDisclosure && isolated) {
      const expanded = values.state === "Expanded";
      target.setAttribute("aria-expanded", String(expanded));
      target.querySelector(".js-plus")?.classList.toggle("hidden", expanded);
      target.querySelector(".js-minus")?.classList.toggle("hidden", !expanded);
    }
    if (id === "filter") {
      target.dataset.replicaActive = String(values.state === "Selected");
      target.setAttribute("aria-pressed", target.dataset.replicaActive);
    }
    if (servicePanels) {
      const active = services.indexOf(String(values.service));
      target.dataset.previewTabs = "true";
      target.querySelectorAll("a").forEach((link, index) => {
        link.dataset.previewTab = services[index];
        link.setAttribute("role", "button");
        link.setAttribute("aria-pressed", String(index === active));
      });
      // Keep the site's links intact in context. Only the isolated demo
      // pairs each link with its matching captured capability list.
      if (servicePanels[active]) {
        const column = servicePanels[active].cloneNode(true) as HTMLElement;
        column.querySelector(".ll-part--label")?.remove();
        column.setAttribute("aria-live", "polite");
        target.append(column);
      }
    }
    if (languageSwitch) {
      // The center link always points to the opposite translation.
      const active = values.locale === "Dutch" ? "nl" : "en";
      const toggle = target.querySelector<HTMLAnchorElement>(".js-lang-switch-toggle");
      for (const code of ["nl", "en"]) {
        const option = target.querySelector<HTMLAnchorElement>(`[data-swup-morph="lang-switch-item-${code}"]`);
        if (!option) continue;
        const selected = code === active;
        option.classList.toggle("opacity-40", !selected);
        if (selected) {
          option.dataset.active = "true";
          option.setAttribute("aria-current", "page");
        } else {
          delete option.dataset.active;
          option.removeAttribute("aria-current");
          if (toggle) {
            toggle.href = option.getAttribute("href")!;
            toggle.setAttribute("aria-label", code === "en" ? "Switch to English" : "Switch to Nederlands");
          }
        }
      }
    }
    if (values.arrow === false) target.querySelectorAll(".js-arrow, .js-arrow-hover").forEach((el) => el.remove());
    if (values.tags === false) target.querySelectorAll(".ll-part--tag-item").forEach((el) => el.remove());
    const image = isImage ? target : target.querySelector("img[src]");
    if (image && typeof values.image === "string" && Object.hasOwn(assetChoices, values.image)) {
      image.setAttribute("src", assetChoices[values.image]);
      image.removeAttribute("srcset");
    }
    if (image && typeof values.alt === "string") image.setAttribute("alt", values.alt);
    if (isImage && typeof values.radius === "number") target.style.borderRadius = values.radius + "%";
    if (isImage && typeof values.size === "number") {
      target.style.setProperty("width", values.size + "px", "important");
      target.style.setProperty("height", values.size + "px", "important");
      target.style.objectFit = "cover";
    }
    if (isVideo && typeof values.clip === "string" && Object.hasOwn(videoChoices, values.clip)) {
      target.setAttribute("src", videoChoices[values.clip]);
      target.removeAttribute("data-source-hls");
    }
    if (values.fit && values.fit !== "Original") target.style.setProperty("object-fit", String(values.fit).toLowerCase(), "important");
    if (isolated) return target.outerHTML;
    const out = document.createElement("template");
    out.content.appendChild(copy);
    return out.innerHTML;
  }

  return { controls, render, isCase, isVideo, isImage };
}
