import type { Story, StoryKey } from "../stories";

export type Style = { name: string; ids: string[] };

// Each treatment has one live representative, followed by the other places
// it appears. Different copy, hover states and languages share the same style.
function style(name: string, ...ids: string[]): Style {
  return { name, ids };
}

const styles: Partial<Record<StoryKey, Style[]>> = {
  button: [
    style("Outlined with arrow",
      "start-a-project-cta",
      "get-in-touch-cta",
      "animated-four-layer-button-link-label",
      "outline",
      "project-brief-form-trigger",
      "global-footer-contact-cta",
      "brief-us-cta",
      "case-footer-cta"),
    style("Filled with arrow", "service-footer-contact-cta"),
    style("Wide filled", "next-step-action", "form-submit-get-in-touch-action"),
    style("Wide outlined", "cancel-action", "pitchdeck-trigger"),
    style("Compact filter", "filter"),
    style("Text", "animated-layered-text-link-button"),
    style("Icon only", "menu-button", "menu-close-minimize-control", "pitchdeck-close-minimize-control", "video-close-minimize-control"),
  ],
  link: [
    style("Outlined with arrow", "schedule-a-call-cta", "view-case-link", "external-project-site-link", "our-culture-link", "service-tab-button"),
    style("Compact with arrow", "external-project-site-cta", "service-link"),
    style("Leading arrow", "back-to-work-control"),
    style("Filled with plus", "view-more-work-link", "case-study-view-all-work-cta", "services-common-view-all-work-cta"),
    style("Inline with plus", "social", "sticky-action-button-item", "instagram-link", "linkedin-link"),
    style("Inline", "phone-link", "email-link"),
    style("Menu row", "menu-link"),
    style("Icon only", "home-link"),
    style("Language toggle", "toggle"),
  ],
  card: [style("Outlined", "service-detail-panel", "card-websites", "card-marketing", "quote")],
  "mini-card": [
    style("Floating",
      "navigation"), style("Inline",
      "telephone",
      "contact-person-phone-chip",
      "call-us-contact-teaser"), style("Slide",
      "section-thumbnail-item",
      "in-page-section-thumbnail-nav-item"),
    style("Disclosure",
      "hero-reel",
      "awards-talk-media-module",
      "awwwards-talk-video",
      "about-pitchdeck-preview",
      "service-deck",
      "next-service-control"),
  ],
  image: [
    style("Framed", "responsive-image", "project-image", "image-media-tile", "culture-teaser-media", "culture-photo", "speaker-image"),
    style("Square", "portrait-image"),
    style("Fitted", "client-logo-item"),
  ],
  callout: [style("Headline", "footer-callout"), style("Supporting copy", "services-callout")],
  list: [
    style("Plain", "process-capability-list"),
    style("Titled", "service-capability-list", "list-websites", "list-marketing"),
  ],
  "detail-row": [
    style("With count", "award-row"), style("Two columns", "credit-row"), style("Trailing value", "kpi-stat-item"),
  ],
  "detail-list": [
    style("Two columns", "credits-block"), style("With count", "awards-table"),
    style("Trailing value", "kpi-statistics-grid", "branding-outcome-metrics-variant", "website-performance-metrics-variant",
      "marketing-growth-metrics-variant"),
  ],
  "stacking-panel": [style("Description", "core-value-card"), style("Numbered list", "process-step")],
  "project-row": [style("Expandable",
    "repeated-work-card",
    "work-project-card",
    "service-project-card",
    "related-project-card",
    "responsive-visibility-variant")],
  text: [
    style("Inline", "text", "team-member-name", "project-title"), style("Numeric", "count", "process-step-number", "kpi-numeric-value"),
    style("Regular",
      "project-summary",
      "case-intro-description",
      "editorial-explanation-block",
      "process-step-description",
      "postal-address-block",
      "copy", "capability-item", "process-capability-text", "services-callout-copy"),
    style("Medium", "hero-body-copy", "staff-quote-expert-statement"),
    style("Large", "service-process-intro"),
    style("Card description", "core-value-description"),
    style("Display", "work-archive-heading", "service-hero-title", "display", "culture-title", "services-title"),
    style("Small display", "hero-headline"),
    style("Heading 1", "all-in-or-nothing-headline", "core-value-headline", "process-step-title"),
    style("Heading 2", "culture-narrative", "platform-technology-statement", "shopify-platform-statement", "service-introduction"),
    style("Label",
      "hero-eyebrow-label", "eyebrow-bracket-label", "section-divider-anchor-label", "section-label-eyebrow",
      "work-archive-eyebrow", "core-value-index-label", "process-step-eyebrow", "service-eyebrow", "staff-role-label",
      "caption", "culture-label", "service-label", "team-member-role-label", "sticky-actions-label", "action-label"),
    style("Hover label", "view-hover-affordance", "parenthesized-plus-view-affordance"),
  ],
  tag: [
    style("Tonal", "project-tag-chip", "sticky-tag-chip-item", "tag-chip", "service-attribute-tag",
      "project-category-tag-group", "service-attribute-tag-row", "culture-attribute-row-team-culture-momentum"),
    style("Black", "case-category-tag-group"),
  ],
  field: [style("Single line", "name-input", "email-input", "optional-company-input"), style("Multiline", "project-details-textarea")],
  disclosure: [
    style("Full width", "plus-minus-open-close-affordance", "plus-minus-disclosure-affordance"),
    style("Rail", "in-page-section-thumbnail-rail", "embedded-about-section-navigator"),
  ],
  "link-group": [
    style("Inline", "socials", "social-follow-section", "social-links-cluster"),
    style("Stacked", "service-tab-strip"),
  ],
  "team-list": [style("Roster", "team-roster-section"), style("Row", "team-member-card", "team-member-portrait-video-media")],
  "action-group": [style("Outlined with arrows", "actions", "contact-action-group"), style("Wide filled", "menu-actions")],
  "switch": [style("Inline",
    "sticky-language-switch-group",
    "dutch-language-toggle",
    "english-language-toggle",
    "desktop-mobile-language-selector",
    "english-locale-variant",
    "dutch-locale-variant",
    "language-toggle-active-state",
    "translated-content-variant")],
  choice: [style("Checkboxes", "project-type-selector-group", "project-type-option")],
  gallery: [
    style("Preview strip", "project-media"),
    style("Expanded", "project-media-gallery-stream"),
    style("Horizontal strip", "culture-strip"),
    style("Swipe gallery", "media-grid"),
    style("With label", "explore-our-culture-label-link"),
  ],
  "global-header": [style("With Mini Card", "header"), style("Menu only", "compact")],
};

export function stylesFor(story: Story): Style[] | undefined {
  return styles[story.key];
}

export function styleCount(story: Story): number | undefined {
  return stylesFor(story)?.length;
}

export function styleOf(story: Story, id: string): Style | undefined {
  return stylesFor(story)?.find(style => style.ids.includes(id));
}
