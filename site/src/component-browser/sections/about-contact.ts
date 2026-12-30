import type { Section } from "./catalog";
import {
  all, at, backdrop, buttons, cards, control, credits, find, group, inlineMiniCard, languageSwitch,
  media, named, part, progressBar, socialLinks, tags, text, type Part,
} from "./parts";

// SourcePage owns the awards list, settings, and local showreel simulation.
// Only expose the camera controls for the replica's bundled clip.
export function aboutContactAction(node: Element): string | undefined {
  if (node.matches(".ll-section--awards .js-mobile-toggle-button")) return "native";
  const contact = node.closest(".ll-section--contact");
  if (!contact) return;
  if (node.matches(".js-video-room-toggle-button, .js-mobile-video-room-button")) {
    const clip = contact.querySelector(".js-video-room-backdrop-video-item");
    return clip?.getAttribute("data-camera-src") === "/Showreel.mp4" ? "native" : undefined;
  }
  if (node.matches(".js-sticky-video-room .js-title-toggle, .js-revert-to-contact-button, " +
    ".js-grid-size-slider, .js-dark, .js-light")) return "native";
}

export function prepareAboutContact(contact: HTMLElement) {
  if (!contact.matches(".ll-section--contact")) return;
  // Reuse the library's grid overlay and visible settings rail. The replica
  // itself controls playback, the thumb position and the active theme.
  contact.closest(".section-frame")?.classList.add("preview-camera");
  // This invitation uses the same markup as the other sticky disclosures,
  // but it lives outside the replica's scroll-driven sticky stack.
  const invitation = contact.querySelector<HTMLElement>(".js-sticky-video-room");
  const toggle = invitation?.querySelector<HTMLButtonElement>(".js-title-toggle");
  const content = invitation?.querySelector<HTMLElement>(".js-children-container");
  if (invitation && toggle && content) {
    toggle.setAttribute("aria-expanded", String(!content.hidden));
    toggle.onclick = () => {
      content.hidden = !content.hidden;
      invitation.dataset.replicaCollapsed = String(content.hidden);
      toggle.setAttribute("aria-expanded", String(!content.hidden));
      toggle.querySelector(".js-plus")?.classList.toggle("hidden", !content.hidden);
      toggle.querySelector(".js-minus")?.classList.toggle("hidden", content.hidden);
    };
  }
  const settings = contact.querySelector<HTMLButtonElement>(".js-settings-container .js-title-toggle");
  const panel = contact.querySelector<HTMLElement>(".js-settings-container .js-children-container");
  if (settings && panel) {
    settings.setAttribute("aria-expanded", String(!panel.hidden));
    // SourcePage flips hidden in its document-level click handler.
    settings.onclick = () => settings.setAttribute("aria-expanded", String(panel.hidden));
  }
  const slider = contact.querySelector<HTMLInputElement>(".js-grid-size-slider");
  if (slider) {
    slider.setAttribute("aria-label", "Grid Size");
    slider.oninput = () => contact.style.setProperty("--preview-grid", slider.value + "px");
    slider.dispatchEvent(new Event("input", { bubbles: true }));
  }
  const theme = contact.getAttribute("data-replica-appearance") ?? "dark";
  for (const option of contact.querySelectorAll(".js-dark, .js-light")) {
    option.setAttribute("aria-pressed", String(option.classList.contains("js-" + theme)));
  }
}

function awards(root: Element) {
  const toggle = find(root, ".js-mobile-toggle-button");
  const photograph = part(named("Awards", "Image"), find(root, "img"), [], toggle ? undefined : "layer");
  const copy = at(root)(named("Supporting Copy", "Text"), ".js-desktop-description, .js-mobile-description");
  const list = credits(root, "Awards");
  if (!toggle) return [photograph, copy, list];
  const open = toggle.getAttribute("aria-expanded") === "true";
  const disclosure = control(named("View Our Awards", "Disclosure"), toggle, [
    at(toggle)(named("View Our Awards", "Text"), ".js-inner .js-text", "text"),
    at(toggle)(named("Plus / Minus", "Text"), ".js-inner .js-passed-children"),
    ...(open ? [copy, list] : []),
  ]);
  disclosure.disclosed = open;
  return [photograph, disclosure];
}

function team(root: Element) {
  const members = all(root, ".js-member-item").map((row) => {
    const name = find(row, ".js-text");
    return part({ local: text(name) }, row, [
      part(named("Name", "Text"), name, [], "text"),
      at(row)(named("Role", "Text"), ".js-role", "text"),
      at(row)(named("Active Member", "Icon"), ".js-nav-item-icon"),
      at(row)("Divider", ":scope > div:has(> .js-line)", "divider"),
    ]);
  });
  return [
    at(root)(named("Headline", "Text"), "h2"),
    at(root)(named("Supporting Copy", "Text"), "p"),
    group("Team List", members),
    backdrop("Team", find(root, ".js-backdrop-video-item")),
  ];
}

function contact(root: Element) {
  const p = at(root);
  if (root.matches('[data-replica-camera-active="true"]')) {
    return [
      backdrop("Camera", find(root, ".js-video-room-backdrop-video-item")),
      ...buttons(root, ".js-revert-to-contact-button"),
    ];
  }
  // On phones the call and email links move into the button row. Keep the
  // same names and inspect only the label in each visible button face.
  const link = (name: string, label: string, selector: string) => {
    const node = find(root, selector);
    const face = find(node, ".js-inner .js-text") ?? node;
    return part(named(name, "Link"), node, [part(named(label, "Text"), face, [], "text")]);
  };
  return [
    p(named("Headline", "Text"), "h1"), inlineMiniCard(root),
    group("Contact Details", [
      p(named("Get in Touch", "Text"), ".js-get-in-touch-label", "text"),
      p(named("Address", "Text"), ".js-contact-description, .js-contact-description-mobile", "text"),
      link("Telephone", "Phone Number", '.js-phone, .js-buttons-container a[href^="tel:"]'),
      link("Email", "Email Address", '.js-email, .js-buttons-container a[href^="mailto:"]'),
    ]),
    group("Action Group", buttons(root, '.js-buttons-container a[href^="#"]')),
    socialLinks(root), languageSwitch(root), ...buttons(root, ".js-mobile-video-room-button"),
  ];
}

export function aboutContactParts(root: Element, section: Section): Part[] {
  const p = at(root);
  switch (section.key) {
    case "about-intro": return [
      p("Divider", ":scope > .ll-container > .opacity-20", "divider"),
      tags(root, "Attributes"), p(named("Headline", "Text"), ".ll-heading-2"),
      group(named("Culture", "Media Gallery"), [
        p(named("Explore Our Culture", "Text"), ".ll-part--label", "text"),
        ...media(root, "img"),
      ], "text"),
    ];
    case "values": return cards(root);
    case "awards": return awards(root);
    case "team-list": return team(root);
    case "culture-gallery": return [
      p(named("Eyebrow", "Text"), ".js-label-item", "text"),
      p(named("Headline", "Text"), "h2"),
      p(named("Culture Caught on Camera", "Text"), ".ll-block--mobile-gallery-images .ll-part--label", "text"),
      group(named("Photographs", "Media Gallery"), media(root, "img")),
      progressBar(find(root, ".js-progres-line-container, .js-pagination")),
    ];
    case "contact-section": return contact(root);
    default: return [];
  }
}
