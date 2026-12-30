import { tagRowSections } from "./specimens";
import { stories, storyHref, type Story, type StoryKey } from "./stories";

// This workbook graph preserves source placement links and isolated controls.
// Visible anatomy comes from the section captures. Alternatives are
// captures of this same placement, e.g. a different step or interaction state.
// A placement never becomes a parent just because two examples share a type.
export type Part = {
  key: StoryKey;
  layout?: "desktop" | "mobile";
  role?: string;
  example?: string;
  alternatives?: string[];
  repeat?: number | "n";
  when?: string[];
};
function part(key: StoryKey, role?: string, examples?: string, repeat?: Part["repeat"], when?: string): Part {
  const [example, ...alternatives] = examples?.split(" ") ?? [];
  return { key, role, example, alternatives, repeat, when: when?.split(" ") };
}
const desktop = (item: Part): Part => ({ ...item, layout: "desktop" });
const mobile = (item: Part): Part => ({ ...item, layout: "mobile" });
const label = part("text", "Label", "action-label");
const measurements = "kpi-statistics-grid branding-outcome-metrics-variant website-performance-metrics-variant marketing-growth-metrics-variant";
const arrow = part("icon", "Arrow");
const header = part("global-header");
const rail = part("bottom-rail", undefined, "fixed-bottom-sticky-utility-bar sticky-bar-full-screen-positioning-wrapper studio");
const footer = part("footer");
const row = part("project-row", "Expandable", "repeated-work-card service-project-card work-project-card related-project-card responsive-visibility-variant", "n");
const title = part("text", "Title");
const image = part("image", "Image", "project-image", "n");
const video = part("video", "Clip", "video-media-tile", "n");
const copy = part("text", "Description", "hero-body-copy");
const links = part("link", "Social", "social sticky-action-button-item", 2, "socials social-links-cluster");
const featured = part("project-list", "Featured", "featured-work-section");
const services = [header,
    part("hero", undefined, "service-hero"),
    desktop(part("mini-card", "Next Service", "next-service-control")),
    part("benefits"),
  part("clients", undefined, "service-clients"),
    part("features", undefined, "service-feature-tile-card"),
    part("process", undefined, "process-steps-container"),
  part("platforms"), part("project-list", "Related", "service-related-work-section"), part("footer", undefined, "service-footer"), rail];

const sourcePlacements: Record<StoryKey, Part[]> = {
  "work-page": [header,
    part("hero", "Introduction", "work-archive-hero"),
    part("work", undefined, "work-listing-sequence repeating-card-list featured-work-list-grid"), footer, rail],
  "home-page": [header,
    part("hero"), featured,
    part("services"),
    part("clients"),
    part("culture"),
    part("footer", undefined, "home-footer-contact-intro"), rail],
  "about-page": [header, part("hero", undefined, "about-page-hero"), part("about-intro"), part("values"), part("awards"),
    part("team-list"),
    part("culture-gallery", undefined, "culture-image-gallery split-media-text-layout"),
    part("footer", undefined, "lets-talk-contact-section"), rail],
  "contact-page": [part("global-header", undefined, "compact"), part("contact-section"), desktop(rail)],
  "service-page": services,
  "case-page": [header, part("hero", undefined, "case-title-hero"), part("case-detail", undefined, "case-media-stream"),
    part("project-list", "Related", "related-work-section"), part("footer", undefined, "case-footer"), rail],

  "global-header": [part("menu", undefined, "menu-open-trigger centered-floating-navigation-menu"),
    desktop(part("mini-card", "Contact", "navigation", undefined, "header"))],
  menu: [part("link", "Home", "home-link"), part("text", "Message"),
    part("button", "Menu", "menu-button", undefined, "menu-open-trigger"),
    part("button", "Close", "menu-close-minimize-control", undefined, "centered-floating-navigation-menu"),
    part("primary-navigation", undefined, "primary-navigation-link-list", undefined, "centered-floating-navigation-menu"),
    part("multi-step-form", "Project Brief", "multi-step-project-brief-form project-brief-modal form-success-state form-error-state", undefined, "centered-floating-navigation-menu")],
  "primary-navigation": [part("link", "Menu", "menu-link", "n"), part("button", "Pitchdeck", "pitchdeck-trigger"),
    part("action-group", "Project actions", "menu-actions")],
  "mini-card": [part("image", "Lars", "portrait-image", undefined, "navigation telephone contact-person-phone-chip call-us-contact-teaser"),
    part("image", "Preview", "image-media-tile", undefined, "section-thumbnail-item in-page-section-thumbnail-nav-item"), label,
    part("text", "Plus / Minus", undefined, undefined, "hero-reel awards-talk-media-module awwwards-talk-video next-service-control about-pitchdeck-preview service-deck"),
    part("image", "Preview", "image-media-tile", undefined, "about-pitchdeck-preview service-deck"),
    part("video", "Preview", "hero-brand-video-media", undefined, "hero-reel awards-talk-media-module awwwards-talk-video next-service-control")],
  work: [row, part("filter-bar", "Floating", "filters")],
  "project-list": [part("text", "Featured Work", "section-label-eyebrow section-divider-anchor-label", undefined, "featured-work-section"),
    part("project-row", "Featured", "work-project-card responsive-visibility-variant", "n", "featured-work-section"),
    part("project-row", "Related", "related-project-card", "n", "related-work-section"),
    part("project-row", "Related", "service-project-card", "n", "service-related-work-section"),
    part("link", "All projects", "view-more-work-link", undefined, "featured-work-section"),
    part("link", "All projects", "case-study-view-all-work-cta", undefined, "related-work-section"),
    part("link", "All projects", "services-common-view-all-work-cta", undefined, "service-related-work-section")],
  "project-row": [part("divider"), part("text", "Title", "project-title"), part("tag", "Categories", "project-category-tag-group"),
    part("text", "View", "parenthesized-plus-view-affordance", undefined, "repeated-work-card"),
    part("text", "View", "view-hover-affordance", undefined, "work-project-card responsive-visibility-variant service-project-card related-project-card"),
    part("gallery", "Preview", "project-media"),
    part("text", "Summary", "project-summary"),
    part("gallery", "Expanded", "project-media-gallery-stream"),
    part("link", "Case", "view-case-link"),
    part("link", "Website", "external-project-site-link", undefined, "repeated-work-card work-project-card responsive-visibility-variant")],
  "filter-bar": [part("button", "Filter", "filter", "n"), part("text", "Result count", "count")],
  footer: [part("callout", "Direct Contact", "footer-callout"), part("enquiry"), mobile(part("switch", "Language", "desktop-mobile-language-selector"))],
  callout: [
    part("text", "Headline", "display", undefined, "footer-callout"),
    part("mini-card", "Telephone", "telephone", undefined, "footer-callout"),
    part("text", "Supporting Copy", "services-callout-copy", undefined, "services-callout"),
    part("mini-card", "Telephone", "call-us-contact-teaser", undefined, "services-callout"),
  ],
  enquiry: [part("text", "Get in Touch", "caption"), part("text", "Supporting", "copy"), part("action-group")],
  "action-group": [
    part("button", "Start a Project", "outline global-footer-contact-cta brief-us-cta case-footer-cta service-footer-contact-cta", undefined, "actions"),
    part("button", "Start a Project", "start-a-project-cta get-in-touch-cta animated-four-layer-button-link-label project-brief-form-trigger animated-layered-text-link-button", undefined, "contact-action-group"),
    part("link", "Schedule a Call", "schedule-a-call-cta", undefined, "actions contact-action-group"),
    part("link", "Schedule a Call", "schedule-a-call-cta", undefined, "menu-actions"),
    part("button", "Start a Project", "start-a-project-cta", undefined, "menu-actions"),
  ],
  button: [label, arrow],
  "bottom-rail": [part("divider"), part("text", "Team size"), part("text", "Location"), desktop(part("clock", "Local time")), desktop(part("link-group", undefined, "socials social-links-cluster")),
    desktop(part("switch", "Language", "sticky-language-switch-group dutch-language-toggle english-language-toggle english-locale-variant dutch-locale-variant language-toggle-active-state translated-content-variant"))],
  clock: [part("text", "Time")],
  "link-group": [part("text", "Social", "sticky-actions-label", undefined, "socials social-links-cluster social-follow-section"), links,
    part("link", "Service", "service-tab-button", "n", "service-tab-strip"),
    part("link", "Social", "instagram-link linkedin-link", 2, "social-follow-section"),
    mobile(part("switch", "Language", "desktop-mobile-language-selector", undefined, "social-follow-section"))],
  link: [label, part("icon", "Plus")],
  "switch": [part("text", "Locale", "text", 2), part("link", "Toggle", "toggle")],
  loader: [part("text", "Progress")],
  hero: [
    part("text", "Eyebrow", "work-archive-eyebrow", undefined, "work-archive-hero"),
    part("text", "Eyebrow", "hero-eyebrow-label eyebrow-bracket-label", undefined, "home-hero"),
    part("text", "Headline", "work-archive-heading", undefined, "work-archive-hero"),
    part("text", "Headline", "hero-headline", undefined, "home-hero"),
    part("text", "Eyebrow", "service-eyebrow", undefined, "service-hero"),
    part("text", "Headline", "service-hero-title", undefined, "service-hero"),
    part("text", "Headline", "all-in-or-nothing-headline", undefined, "about-page-hero"),
    part("link", "Back", "back-to-work-control", undefined, "case-page-shell case-title-hero"),
    part("text", "Title", "text", undefined, "case-page-shell case-title-hero"), part("text", "Intro", "hero-body-copy", undefined, "home-hero"),
    part("video", "Background", "hero-brand-video-media", undefined, "home-hero"),
    part("tag", "Categories", "case-category-tag-group", undefined, "case-page-shell case-title-hero"),
    part("link", "Website", "external-project-site-cta", undefined, "case-page-shell"),
    part("tag", "Attributes", "service-attribute-tag-row", undefined, "service-hero"),
    part("text", "Subheading", "service-introduction", undefined, "service-hero"),
    part("video", "Service", "service-hero-video-media inline-autoplay-video", undefined, "service-hero"),
    desktop(part("mini-card", "Showreel", "hero-reel", undefined, "home-hero")),
    desktop(part("mini-card", "Pitchdeck", "about-pitchdeck-preview", undefined, "about-page-hero"))],
  "multi-step-form": [part("choice", "Project type", "project-type-selector-group project-type-option"),
    part("field", "Contact fields", "name-input email-input optional-company-input", "n"),
    part("field", "Message", "project-details-textarea"),
    part("button", "Step", "cancel-action next-step-action form-submit-get-in-touch-action", "n")],
  choice: [part("text", "Prompt"), part("text", "Option", "text", "n")],
  field: [part("text", "Prompt")],
  "contact-section": [title, desktop(part("mini-card", "Telephone", "contact-person-phone-chip")), part("contact-info"),
    desktop(part("camera", "Floating", "join-in-our-dna-interactive-module activate-camera-control camera-preview-video-surface back-to-contact-control grid-settings-panel grid-settings-input-control dark-light-appearance-toggle")),
    mobile(part("camera", "Activate", "activate-camera-control"))],
  "contact-info": [part("text", "Address", "postal-address-block"), part("link", "Phone", "phone-link"), part("link", "Email", "email-link"),
    desktop(part("action-group", "Project enquiry", "contact-action-group")), mobile(part("link-group", "Mobile", "social-follow-section"))],
  camera: [part("icon", "Grid element", undefined, "n"), part("text", "Instructions")],
  services: [part("text", "Headline", "services-title"),
    desktop(part("link-group", "Services", "service-tab-strip")),
    desktop(part("list", "Service", "service-capability-list list-websites list-marketing", "n")),
    mobile(part("card", "Branding", "service-detail-panel")), mobile(part("card", "Digital", "card-websites")),
    mobile(part("card", "Marketing", "card-marketing")),
    mobile(part("divider", "Progress")),
    desktop(part("callout", "Services", "services-callout")),
    desktop(part("mini-card", "Pitchdeck", "service-deck"))],
  list: [
    part("text", "Capability", "process-capability-text", "n", "process-capability-list"),
    part("text", "Title", "service-label", undefined, "service-capability-list list-websites list-marketing"),
    part("text", "Capability", "capability-item", "n", "service-capability-list list-websites list-marketing"),
  ],
  clients: [part("marquee", "Clients", "client-logo-marquee horizontal-logo-marquee", undefined, "happy-clients-section"),
    part("marquee", "Clients", "client-logo-strip", undefined, "service-clients")],
  marquee: [part("image", "Client", "client-logo-item", "n")],
  culture: [part("image", "Background", "culture-teaser-media"),
    part("link", "Culture", "our-culture-link"),
    desktop(part("mini-card", "Talk", "awards-talk-media-module"))],
  "about-intro": [part("tag", "Studio", "culture-attribute-row-team-culture-momentum"),
    part("text", "Introduction", "culture-narrative"),
    part("gallery", "Culture", "explore-our-culture-label-link"),
    part("mini-card", "Talk", "awwwards-talk-video")],
  "culture-gallery": [desktop(part("text", "Eyebrow", "culture-label")), desktop(part("text", "Headline", "culture-title")),
    desktop(part("gallery", "Desktop", "culture-strip")), mobile(part("gallery", "Mobile", "media-grid")), part("divider", "Progress")],
  "team-list": [part("team-list", "Member", "team-member-card team-member-portrait-video-media", "n", "team-roster-section")],
  process: [part("text", "Introduction", "service-process-intro"),
    part("stacking-panel", "Process", "process-step", "n"),
    part("text", "Detail", "process-step-description")],
  "stacking-panel": [
    part("text", "Step", "process-step-number", undefined, "process-step"),
    part("text", "Eyebrow", "process-step-eyebrow", undefined, "process-step"),
    part("text", "Headline", "process-step-title", undefined, "process-step"),
    part("list", "Capabilities", "process-capability-list", undefined, "process-step"),
    part("text", "Eyebrow", "core-value-index-label", undefined, "core-value-card"),
    part("text", "Headline", "core-value-headline", undefined, "core-value-card"),
    part("text", "Description", "core-value-description", undefined, "core-value-card"),
  ],
  awards: [part("detail-list", "Awards", "awards-table"),
    part("disclosure", "Mobile", "plus-minus-open-close-affordance plus-minus-disclosure-affordance")],
  "detail-list": [
    part("detail-row", "Award", "award-row", "n", "awards-table"),
    part("detail-row", "Credit", "credit-row", "n", "credits-block"),
    part("detail-row", "Metric", "kpi-stat-item", "n", measurements),
  ],
  "detail-row": [part("divider"), part("text", "Organization", undefined, undefined, "award-row"),
    part("text", "Award", undefined, undefined, "award-row"), part("text", "Count", undefined, undefined, "award-row"),
    part("text", "Role", undefined, undefined, "credit-row"), part("text", "Name", undefined, undefined, "credit-row"),
    part("text", "Caption", undefined, undefined, "kpi-stat-item"),
    part("text", "Value", "kpi-numeric-value", undefined, "kpi-stat-item")],
  disclosure: [
    part("mini-card", "Slide", "section-thumbnail-item", "n", "in-page-section-thumbnail-rail"),
    part("mini-card", "Slide", "in-page-section-thumbnail-nav-item", "n", "embedded-about-section-navigator"),
  ],
  values: [part("stacking-panel", "Value", "core-value-card", "n")],
  benefits: [part("text", "Introduction", "editorial-explanation-block"),
    part("card", "Testimonial", "quote"),
    part("detail-list", "Metrics", measurements)],
  card: [
    part("image", "Speaker", "speaker-image", undefined, "quote"),
    part("text", "Role", "staff-role-label", undefined, "quote"), part("text", "Quote", "staff-quote-expert-statement", undefined, "quote"),
  ],
  features: [title, copy],
  platforms: [part("text", "Headline", "platform-technology-statement shopify-platform-statement"), copy],
  "case-detail": [part("text", "Introduction", "case-intro-description"),
    part("detail-list", "Credits", "credits-block", undefined, "case-media-stream"), image, video],
  gallery: [image, video],
  showreel: [part("video", "Reel"), part("text", "Timecode"),
    part("button", "Close", "video-close-minimize-control")],
  pitchdeck: [part("disclosure", undefined, "in-page-section-thumbnail-rail embedded-about-section-navigator"),
    part("image", "Slide", "image-media-tile", "n"),
    part("button", "Close", "pitchdeck-close-minimize-control")],
  shell: [header, part("loader"), rail,
    part("showreel", "Overlay", "this-is-us-video-overlay video-play-pause-control video-elapsed-time-readout video-duration-readout video-mute-unmute-control"),
    part("pitchdeck", "Overlay", "pitchdeck-overlay-panel pitchdeck-split-media-layout pitchdeck-multi-list-layout pitchdeck-image-grid-layout belief-manifesto-section work-showcase-statement clients-section client-logo-grid-marquee multi-column-list")],
  tag: [part("tag", "Category", "project-tag-chip sticky-tag-chip-item tag-chip", "n", "project-category-tag-group case-category-tag-group culture-attribute-row-team-culture-momentum"),
    part("tag", "Attribute", "service-attribute-tag", "n", "service-attribute-tag-row")],
  text: [], icon: [], divider: [], image: [], video: [],
};

export const byKey = new Map(stories.map((item) => [item.key, item]));

// Optional placements come from the captured case pages. A regression test
// compares these sets with every fixture, including the optional award tables.
const credits = new Set("achmea-impact-ventures bisque-golf bruut cinekidfestival dorstenlesser jimmy-nelson justdiggit-our-world moov neurons-lab one-studios prazeres-united sony-music van-doorne youngcapital-next".split(" "));
const noWebsite = new Set("achmea-impact-ventures bmim-mima cinekidfestival cubby e-bike-store meadow mixr moov neurons-lab".split(" "));

export function childrenOf(story: Story, example = story.examples[0].id): Part[] {
  if (story.key === "card" && example !== "quote") {
    const name = story.examples.find(item => item.id === example)?.name;
    const list = example === "service-detail-panel" ? "service-capability-list" : example.replace(/^card-/, "list-");
    return [part("list", name, list), part("link", name, "service-link")];
  }
  if (story.key === "team-list" && example !== "team-roster-section") {
    return [part("text", "Name", "team-member-name"), part("text", "Role", "team-member-role-label")];
  }
  if (story.key === "tag" && !tagRowSections(example)) return [part("text", "Label")];
  if (example === "studio") return [part("text", "Team size"), part("text", "Location"), desktop(part("clock", "Local time"))];
  if (example === "toggle") return [];
  if (example === "explore-our-culture-label-link") return [label, part("image", "Preview", "responsive-image", "n")];
  if (example === "plus-minus-open-close-affordance" || example === "plus-minus-disclosure-affordance") {
    return [label, part("text", "Plus / Minus")];
  }
  if (example === "home-link") return [part("icon", "Logo")];
  if (example === "menu-button") return [part("icon", "Menu")];
  if (["menu-close-minimize-control", "pitchdeck-close-minimize-control", "video-close-minimize-control"].includes(example)) {
    return [part("icon", "Close")];
  }
  if (story.key === "button" && ["filter", "pitchdeck-trigger", "cancel-action", "next-step-action", "form-submit-get-in-touch-action"].includes(example)) return [label];
  if (story.key === "link") {
    if (["phone-link", "email-link"].includes(example)) return [label];
    if (example === "menu-link") return [part("icon", "Pixel logo"), label];
    if (["view-more-work-link", "case-study-view-all-work-cta", "services-common-view-all-work-cta"].includes(example)) return [label,
    part("text", "Plus")];
    if (example === "back-to-work-control") return [arrow, label];
    if (!["social", "sticky-action-button-item", "instagram-link", "linkedin-link"].includes(example)) return [label, arrow];
  }
  if (story.key === "case-page") {
    const slug = example.slice("page-cases--".length);
    return sourcePlacements["case-page"].map((item) => {
      if (item.key === "hero" && !noWebsite.has(slug)) return { ...item, example: "case-page-shell" };
      if (item.key === "case-detail" && !credits.has(slug)) return { ...item, example: "case-intro" };
      return item;
    });
  }
  if (story.key === "service-page" && example === "page-services--ecommerce") {
    return services.map((item) => item.key === "features" ? { ...item, example: "ecommerce-feature-pair-award-winning-mobile-first" } :
      item.key === "process" ? { ...item, example: "ecommerce-four-stage-process" } : item);
  }
  if (example === "media-grid" || example === "culture-strip") return [part("image", "Photo", "culture-photo", "n")];
  if (example === "12-column-site-grid-container") return [part("divider", "Grid line", "divider", "n")];
  return sourcePlacements[story.key].filter((item) => !item.when || item.when.includes(example));
}

export type Placement = { story: Story; example: string; role?: string; child: string; layout?: Part["layout"] };
const reverse = new Map<string, Placement[]>();
for (const story of stories) {
  for (const { id } of story.examples) {
    for (const child of childrenOf(story, id)) {
      const first = child.example ?? byKey.get(child.key)!.examples[0].id;
      for (const instance of [first, ...child.alternatives ?? []]) {
        const list = reverse.get(instance) ?? [];
        list.push({ story, example: id, role: child.role, child: instance, layout: child.layout });
        reverse.set(instance, list);
      }
    }
  }
}

// Use a known instance for shared components. A valid link from Anatomy
// always wins, including for two different pages built from the same template.
const preferred: Record<string, string> = {
  "project-title": "work-project-card",
  "project-summary": "work-project-card",
  "view-hover-affordance": "work-project-card",
  "view-case-link": "work-project-card",
  "external-project-site-link": "work-project-card",
  "parenthesized-plus-view-affordance": "repeated-work-card",
  "project-media-gallery-stream": "work-project-card",
  "project-media": "work-project-card",
  "project-category-tag-group": "work-project-card",
  "image-media-tile": "service-deck",
  "video-media-tile": "project-media",
  "project-image": "project-media",
  "hero-brand-video-media": "home-hero",
  "hero-body-copy": "home-hero",
  "capability-item": "service-capability-list",
  "service-label": "service-capability-list",
  "service-capability-list": "what-we-do-section",
  "list-websites": "what-we-do-section",
  "list-marketing": "what-we-do-section",
  "client-logo-item": "client-logo-marquee",
  "project-tag-chip": "project-category-tag-group",
  "hero-eyebrow-label": "home-hero",
  "start-a-project-cta": "contact-action-group",
  "schedule-a-call-cta": "contact-action-group",
  "get-in-touch-cta": "contact-action-group",
  "animated-four-layer-button-link-label": "contact-action-group",
  "project-brief-form-trigger": "contact-action-group",
  "animated-layered-text-link-button": "contact-action-group",
  "contact-page-hero": "page-contact",
  "cancel-action": "multi-step-project-brief-form",
  "next-step-action": "multi-step-project-brief-form",
  "form-submit-get-in-touch-action": "multi-step-project-brief-form",
  header: "page-work",
  "fixed-bottom-sticky-utility-bar": "page-work",
  "service-project-card": "work-listing-sequence",
  "repeated-work-card": "work-listing-sequence",
  "work-project-card": "work-listing-sequence",
  "related-project-card": "work-listing-sequence",
  "responsive-visibility-variant": "work-listing-sequence",
  filters: "work-listing-sequence",
  "back-to-work-control": "case-page-shell",
  "case-category-tag-group": "case-page-shell",
  "case-intro-description": "case-intro",
  "case-page-shell": "page-cases--jack-and-ai",
  "case-title-hero": "page-cases--moov",
  "case-media-stream": "page-cases--moov", "case-intro": "page-cases--jack-and-ai", "related-work-section": "page-cases--moov",
  "case-footer": "page-cases--moov", "service-attribute-tag": "service-attribute-tag-row", "client-logo-strip": "service-clients",
  icon: "menu-button", "action-label": "start-a-project-cta", "portrait-image": "navigation", divider: "fixed-bottom-sticky-utility-bar",
  "about-pitchdeck-preview": "about-page-hero",
  "sticky-language-switch-group": "fixed-bottom-sticky-utility-bar",
  "desktop-mobile-language-selector": "work-archive-footer-cta",
  "in-page-section-thumbnail-rail": "pitchdeck-overlay-panel",
  "menu-button": "menu-open-trigger",
  "menu-link": "primary-navigation-link-list",
};

export function parentsOf(id: string, from?: string | null) {
  const placements = reverse.get(id) ?? [];
  const priority = (item: Placement) => item.example === from ? 2 : item.example === preferred[id] ? 1 : 0;
  const seen = new Set<string>();
  return [...placements].sort((a, b) => priority(b) - priority(a)).filter((item) => {
    const identity = item.story.key + "/" + (item.role ?? "");
    if (seen.has(identity)) return false;
    seen.add(identity);
    return true;
  });
}

export function placementHref({ story, example, layout }: Placement, mobile = false) {
  const href = storyHref(story, example);
  if (layout === "mobile") return href + "&size=Mobile";
  if (mobile) return href + (layout === "desktop" ? "&size=Laptop" : "&size=Mobile");
  return href;
}
