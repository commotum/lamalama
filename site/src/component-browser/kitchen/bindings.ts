import { selection } from "../sections/catalog";

// Map a section or a live part to its editable example.
const regions: Record<string, string> = {
  H1: "home-hero",
  H2: "featured-work-section",
  H3: "what-we-do-section",
  H4: "happy-clients-section",
  H5: "culture-teaser",
  H6: "home-footer-contact-intro",
  W1: "work-archive-hero", W2: "work-listing-sequence", W3: "work-archive-footer-cta",
  B1: "about-page-hero",
  B2: "about-intro",
  B3: "core-values-section",
  B4: "awards-section",
  B5: "team-roster-section",
  B6: "culture-image-gallery",
  B7: "lets-talk-contact-section",
  S1: "service-hero", S2: "next-service-control", S3: "benefits", S4: "service-clients", S5: "service-feature-tile-card",
  S6: "process-steps-container", S7: "platforms", S8: "service-related-work-section", S9: "service-footer",
  C1: "case-title-hero", C2: "case-media-stream", C3: "related-work-section", C4: "case-footer", T1: "contact-page-hero",
  G1: "header", G2: "centered-floating-navigation-menu", G3: "fixed-bottom-sticky-utility-bar", G4: "this-is-us-video-overlay",
  P0: "in-page-section-thumbnail-rail",
  P1: "pitchdeck-overlay-panel",
  P2: "pitchdeck-image-grid-layout",
  P3: "pitchdeck-multi-list-layout",
  P4: "pitchdeck-split-media-layout",
  P6: "belief-manifesto-section",
  P7: "work-showcase-statement",
  P9: "clients-section",
};

export function pageExample(section: string, slug?: string): string | undefined {
  const selected = selection(section, slug);
  if (selected.section.id !== section || !selected.route) return;
  if (selected.route === "/") return "page-home";
  return "page-" + selected.route.slice(1, -1).replaceAll("/", "--");
}

const named: Record<string, string> = {
  "Home (Link)": "home-link", "Menu (Button)": "menu-button", "Close Menu (Button)": "menu-close-minimize-control",
  "Contact (Mini Card)": "navigation", "Bottom Rail": "fixed-bottom-sticky-utility-bar", "Local Time (Clock)": "clock",
  "Follow Us (Text)": "sticky-actions-label", "Language (Switch)": "sticky-language-switch-group",
  "English (Link)": "english-language-toggle", "Dutch (Link)": "dutch-language-toggle", "Toggle (Link)": "toggle",
  "Direct Contact (Callout)": "footer-callout", "Services (Callout)": "services-callout", "Project Enquiry": "enquiry", "Contact Details": "contact-footer-closing-line",
  "Telephone (Link)": "phone-link", "Email (Link)": "email-link", "Address (Text)": "postal-address-block",
  "Floating (Filter Bar)": "filters", "Result Count (Text)": "count", "Title (Text)": "project-title",
  "Summary (Text)": "project-summary", "Preview (Media Gallery)": "project-media", "Expanded (Media Gallery)": "project-media-gallery-stream",
  "View Case (Link)": "view-case-link", "Back to Work (Link)": "back-to-work-control", "Our Culture (Link)": "our-culture-link",
  "Featured Work (Text)": "section-label-eyebrow", "Services (Link Group)": "service-tab-strip", "Introduction (Video)": "service-hero-video-media",
  "Activate Camera (Button)": "activate-camera-control",
  "Back to Contact (Button)": "back-to-contact-control",
  "Camera (Backdrop)": "camera-preview-video-surface",
  "Appearance (Toggle Group)": "dark-light-appearance-toggle",
  "Grid Size (Slider)": "grid-settings-input-control",
  "View Our Awards (Disclosure)": "plus-minus-open-close-affordance",
  "Our Pitchdeck (Button)": "pitchdeck-trigger",
  "What We Do (Disclosure)": "primary-navigation-link-list",
  "Project Brief (Multi-step Form)": "multi-step-project-brief-form",
  "Project Type (Checkbox Group)": "project-type-selector-group",
  "Name (Field)": "name-input",
  "Email (Field)": "email-input",
  "Company (Field)": "optional-company-input",
  "Message (Field)": "project-details-textarea",
  "Cancel (Button)": "cancel-action", "Next (Button)": "next-step-action", "Submit (Button)": "form-submit-get-in-touch-action",
  "Schedule a Call (Link)": "schedule-a-call-cta",
  "Open Project (Link)": "external-project-site-cta",
  "Visit Site (Link)": "external-project-site-cta",
  "Seek (Slider)": "video-play-pause-control", "Subheading (Text)": "service-introduction",
  "Play (Button)": "video-play-pause-control",
  "Pause (Button)": "video-play-pause-control",
  "Mute (Button)": "video-mute-unmute-control",
  "Unmute (Button)": "video-mute-unmute-control",
  "Showreel (Video Player)": "this-is-us-video-overlay",
  "Contents (Disclosure)": "in-page-section-thumbnail-rail",
  "Slide Navigation": "embedded-about-section-navigator",
  "Value (Text)": "kpi-numeric-value", "Step (Text)": "process-step-number", "Quote (Text)": "staff-quote-expert-statement",
  "Primary Navigation": "primary-navigation-link-list",
  "Culture (Media Gallery)": "explore-our-culture-label-link",
  "Team List": "team-roster-section",
  "Metrics (Detail List)": "kpi-statistics-grid",
  "Lars (Image)": "portrait-image", "Speaker (Image)": "speaker-image",
  "Testimonial (Card)": "quote",
  "Credits (Detail List)": "credits-block",
};

const context: Record<string, Record<string, string>> = {
  cta: { H6: "brief-us-cta", W3: "global-footer-contact-cta", B7: "outline", C4: "case-footer-cta", S9: "service-footer-contact-cta", T1: "start-a-project-cta", G2: "start-a-project-cta", P10: "outline" },
  heading: { H1: "hero-headline", H3: "services-title", W1: "work-archive-heading", B1: "all-in-or-nothing-headline", B2: "culture-narrative", B3: "core-value-headline", B6: "culture-title", S1: "service-hero-title", S6: "process-step-title", S7: "platform-technology-statement" },
  eyebrow: { H1: "hero-eyebrow-label", W1: "work-archive-eyebrow", S1: "service-eyebrow", S6: "process-step-eyebrow", B3: "core-value-index-label", B6: "culture-label" },
  body: { H1: "hero-body-copy", S3: "editorial-explanation-block", S6: "service-process-intro" },
  row: { H2: "work-project-card", W2: "repeated-work-card", C3: "related-project-card", S8: "service-project-card" },
  image: { B2: "responsive-image", B6: "culture-photo", H5: "culture-teaser-media" },
  description: { B3: "core-value-description", S6: "process-step-description", C2: "case-intro-description" },
};
const stacks: Record<string, string> = {
  H1: "hero-reel",
  H3: "service-deck",
  H5: "awards-talk-media-module",
  B1: "about-pitchdeck-preview",
  B2: "awwwards-talk-video",
  S2: "next-service-control",
  T1: "join-in-our-dna-interactive-module",
};
const generic: Record<string, string> = {
  Divider: "divider", Text: "text", Checkbox: "project-type-option",
  Figure: "service-feature-tile-card",
};

export function exampleFor(section: string, path: string[], state?: string): string | undefined {
  const name = path.at(-1);
  if (!name) return regions[section];
  const parent = path.at(-2);
  const type = name.match(/\(([^()]+)\)$/)?.[1] ?? name;
  if (type === "Mini Card" && (parent === "Contents (Disclosure)" || parent === "Slide Navigation")) return "section-thumbnail-item";
  if (name === "Language (Switch)" && parent !== "Bottom Rail" && section !== "G3") return "desktop-mobile-language-selector";
  if (name === "Global Header") return section === "T1" ? "compact" : "header";
  if (name === "Menu Bar") return section === "G2" ? "centered-floating-navigation-menu" : "menu-open-trigger";
  if (name === "Telephone (Mini Card)") return section === "T1" ? "contact-person-phone-chip" : section === "H3" ? "call-us-contact-teaser" : "telephone";
  if (name === "Social Links (Link Group)") return section === "T1" ? "social-follow-section" : section === "G2" ? "social-links-cluster" : "socials";
  if (parent === "Social Links (Link Group)" && type === "Link") {
    return section === "T1" ? (name.startsWith("Instagram") ? "instagram-link" : "linkedin-link") : "social";
  }
  if (name === "Time (Text)") return section === "G4" ? "video-elapsed-time-readout" : "clock";
  if (name === "Close (Button)") {
    if (section === "G4") return "video-close-minimize-control";
    if (section.startsWith("P")) return "pitchdeck-close-minimize-control";
    return;
  }
  if (name === "Project Brief (Multi-step Form)" && state === "confirmation") return "form-success-state";
  if (name === "Action Group") {
    if (parent === "Project Enquiry") return "actions";
    if (parent) return;
    return section === "T1" ? "contact-action-group" : "menu-actions";
  }
  if (name === "Start a Project (Button)") return context.cta[section];
  if (type === "Button" && parent === "Floating (Filter Bar)") return "filter";
  if (type === "Link" && parent === "Primary Navigation") return "menu-link";
  if (type === "Link" && parent === "What We Do (Disclosure)") return "primary-navigation-link-list";
  if (type === "Link" && parent === "Services (Link Group)") return name === "Branding (Link)" ? "service-tab-button" : undefined;
  if (section === "H3" && type === "Card") {
    if (name === "Digital (Card)") return "card-websites";
    if (name === "Marketing (Card)") return "card-marketing";
    return "service-detail-panel";
  }
  if (section === "H3" && parent?.endsWith("(Card)") && type === "Link") return "service-link";
  if (parent?.endsWith("(List)")) {
    if (name === parent.replace(/\(List\)$/, "(Text)")) return "service-label";
    if (type === "Text") return section === "S6" ? "process-capability-text" : "capability-item";
  }
  if (type === "List") {
    if (section === "S6") return "process-capability-list";
    if (name === "Digital (List)") return "list-websites";
    if (name === "Marketing (List)") return "list-marketing";
    return "service-capability-list";
  }
  if (section === "G2" && name === "Open Showreel (Button)") return "centered-floating-navigation-menu";
  if (Object.hasOwn(named, name)) return named[name];

  // Opening the containing card preserves its own disclosure behavior and
  // media motion. There is no standalone specimen for a card's folding button.
  if (path[0] === "Sticky Stack") {
    if (path.includes("Grid Settings (Mini Card)")) return "grid-settings-panel";
    if (section === "T1" && type === "Video") return "camera-preview-video-surface";
    if (type === "Image") return "image-media-tile";
    if (type !== "Text") return stacks[section];
  }
  if (name === "Hero Statement") return regions[section];
  if (section === "H1" && parent === "Showreel (Backdrop)" && type === "Video") return "hero-brand-video-media";
  if (name === "Headline (Text)") {
    if (parent === "Direct Contact (Callout)") return "display";
    return context.heading[section];
  }
  if (name === "Eyebrow (Text)") return context.eyebrow[section] ?? "eyebrow-bracket-label";
  if (name === "Supporting Copy (Text)") {
    if (parent === "Services (Callout)") return "services-callout-copy";
    if (parent === "Project Enquiry") return "copy";
    return context.body[section] ?? "text";
  }
  if (name === "Get in Touch (Text)" && parent === "Project Enquiry") return "caption";
  if (type === "Project List") return regions[section];
  if (type === "Project Row") return context.row[section];
  if (type === "Tag") return section === "S1" ? "service-attribute-tag" : "project-tag-chip";
  if (name === "View (Text)") return section === "W2" ? "parenthesized-plus-view-affordance" : "view-hover-affordance";
  if (name === "Work (Link)") return "view-more-work-link";
  if (name === "View All Work (Link)") return section === "C3" ? "case-study-view-all-work-cta" : "services-common-view-all-work-cta";
  if (name === "Visit Website (Link)") return section === "C1" || section === "C2" ? "external-project-site-cta" : "external-project-site-link";
  if (name === "Media Gallery") return section === "C2" ? "case-media-stream" : "project-media-gallery-stream";
  if (type === "Image" && context.image[section]) return context.image[section];
  if (parent === "Media Gallery" || parent?.endsWith("(Media Gallery)")) {
    if (type === "Image") return "project-image";
    if (type === "Video") return "video-media-tile";
  }
  if (name === "Clients (Marquee)") return section === "P9" ? "client-logo-grid-marquee" : section === "S4" ? "client-logo-strip" : "client-logo-marquee";
  if (parent === "Clients (Marquee)" && type === "Image") return "client-logo-item";
  if (name === "Photographs (Media Gallery)") return section === "B6" ? "culture-strip" : section === "H5" ? "culture-teaser" : undefined;
  if (type === "Stacking Panel") return section === "B3" ? "core-value-card" : "process-step";
  if (name === "Description (Text)") return context.description[section] ?? "text";
  if (name === "Awards (Detail List)" && section === "B4") return "awards-table";
  if (type === "Detail Row") {
    if (parent === "Metrics (Detail List)") return "kpi-stat-item";
    return parent === "Credits (Detail List)" ? "credit-row" : "award-row";
  }
  if (name === "Name (Text)" && section === "B5") return "team-member-name";
  if (name === "Role (Text)") return section === "S3" ? "staff-role-label" : "team-member-role-label";
  if (name === "Culture Caught on Camera (Text)" && section === "B6") return "culture-label";
  return Object.hasOwn(generic, type) ? generic[type] : undefined;
}
