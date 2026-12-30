import projects from "../data/archive-projects.json" with { type: "json" };
import type { InventoryEntry, PreviewBinding, SourceFamilyPage } from "./catalog";

// Source filenames discard punctuation and brand casing. Use the same
// project titles as the section viewer in page menus and capture selectors.
const pageTitles = new Map([
  ["home.html", "Home"], ["work.html", "Work"], ["about-us.html", "About"], ["contact.html", "Contact"],
  ["services--branding.html", "Branding"], ["services--websites.html", "Websites"],
  ["services--ecommerce.html", "E-commerce"], ["services--marketing.html", "Marketing"],
  ...projects.map(({ slug, title }) => ["cases--" + slug + ".html", title] as const),
]);

export function sourcePageLabel(file: string) {
  const prefix = file.startsWith("cases--") ? "Case · " : file.startsWith("services--") ? "Service · " : "";
  return prefix + (pageTitles.get(file) ?? file);
}

// Some source examples frame an entire row of tags. Reuse the individual
// Tag editor while preserving the surrounding row in these captures.
const tagRows: Record<string, string[]> = {
  "project-category-tag-group": ["H2", "W2", "C3", "S8"],
  "case-category-tag-group": ["C1"],
  "service-attribute-tag-row": ["S1"],
  "culture-attribute-row-team-culture-momentum": ["B2"],
};
export function tagRowSections(id: string) {
  return Object.hasOwn(tagRows, id) ? tagRows[id] : undefined;
}

// Gallery-only examples leave the generated source inventory reproducible.
export function additionalExamples(pages: SourceFamilyPage[]) {
  const entries = new Map<string, InventoryEntry>();
  const bindings = new Map<string, PreviewBinding>();
  function register(name: string, binding: PreviewBinding, purpose: string) {
    const { id } = binding;
    entries.set(id, {
      id, name, purpose, runtimeFamilies: binding.families, projectClasses: [], utilityClasses: [],
      group: "gallery", groupLabel: "Gallery", notes: "",
      representativeUrl: "", observedTemplates: [], classEvidenceStatus: "", confidence: "",
      interactions: id === "page-contact" ? "Switch the simulated camera on and off. This preview never requests device access." :
        binding.type === "page" && binding.selector === "#page"
        ? "Scroll the complete page or jump to a region. External navigation is disabled."
        : "Change the example with the live controls.",
    });
    bindings.set(id, binding);
  }
  function demo(id: string, name: string, purpose: string, demo = "element") {
    register(name, { id, type: "demo", demo, preset: id, families: [] }, purpose);
  }
  function work(id: string, name: string, selector: string, purpose: string) {
    register(name, { id, type: "page", sourceFile: "work.html", selector, families: [] }, purpose);
  }
  function section(id: string, name: string, source: string, selector: string, purpose: string) {
    register(name, { id, type: "page", sourceFile: source + ".html", selector, families: [] }, purpose);
  }
  demo("text", "Text", "A single label or passage using the site’s type scale.");
  demo("icon", "Icon", "A glyph used inside a control or alongside a label.");
  demo("divider", "Divider", "A horizontal rule separating adjacent regions.");
  demo("toggle", "Toggle", "The center link in Language (Switch) opens the other language.", "sticky-bar");
  demo("clock", "Local Time", "Current time at the Amsterdam studio.", "sticky-bar");
  demo("studio", "Studio Details", "The team, location and local time in the Bottom Rail.", "sticky-bar");
  demo("socials", "Social Links", "The social label and profile links.", "sticky-bar");
  demo("social", "Social", "A social profile link with a plus sign.", "sticky-bar");
  demo("home-link", "Home", "The pixel logo links to the homepage.", "header");
  demo("menu-button", "Menu", "The icon button that opens or closes navigation.", "menu-control");
  demo("menu-link", "Work · Main Menu", "One primary link in the expanded menu.", "menu");
  demo("menu-actions", "Main Menu", "Project and scheduling actions in the expanded menu.", "menu");
  demo("navigation", "Contact", "The floating contact link in the Global Header.", "header");
  demo("header", "Global Header", "Floating menu and desktop contact link.", "header");
  demo("compact", "Menu Only", "Global Header on the Contact page.", "header");
  register("Service Introduction", { id: "service-hero", type: "page", sourceFile: "services--branding.html",
    selector: ".ll-section--hero_service", families: [] }, "Service introduction, title and attributes.");
  section("about-intro", "Studio Introduction", "about-us", ".ll-section--introduction_about", "Team, introduction and culture gallery link.");
  section("culture-label", "Eyebrow · Gallery", "about-us", ".ll-section--gallery .ll-part--label", "The eyebrow above the desktop gallery title.");
  section("culture-title", "Headline · Gallery", "about-us", ".ll-section--gallery .js-title-item", "The heading over the desktop photo strip.");
  section("culture-strip", "Photographs · Desktop", "about-us", ".ll-section--gallery .js-image-slider", "Scroll the photos horizontally here or use vertical scrolling in the Culture gallery.");
  section("culture-photo", "Studio Photograph", "about-us", ".ll-section--gallery .js-webgl-slider-image", "A photograph in the studio gallery.");
  section("service-clients", "Service Clients", "services--branding", ".ll-section--logos", "Client logos on a service page.");
  section("benefits", "Service Benefits", "services--branding", ".ll-section--usps", "Benefits, testimonial and performance metrics.");
  section("quote", "Testimonial", "services--branding", ".ll-block--testimonial-card", "Quote with attribution.");
  section("speaker-image", "Speaker", "services--branding", ".ll-block--testimonial-card img", "The portrait alongside a quotation.");
  section("process-capability-text", "Brand Discovery", "services--branding", ".ll-add-stackingCard .js-text-reveal", "One line from a plain list.");
  section("platforms", "Service Capabilities", "services--branding", ".ll-section--split_content", "Split text and capabilities layout.");
  section("case-intro", "Case Introduction", "cases--jack-and-ai", ".ll-section--case_detail", "Project description and media.");
  section("project-image", "Project Preview", "home", ".js-case-item img.js-webgl-image", "One image from the project media strip.");
  section("project-media", "Preview", "home", ".js-case-item .js-highlighted-images", "Images and clips visible before expanding a row.");
  section("hero-reel", "Showreel · Home", "home", ".ll-section--hero_extended .js-sticky-item-showreel", "Floating showreel preview.");
  section("service-deck", "Pitchdeck · Services", "home", ".ll-section--services .js-sticky-item-pitchdeck", "Floating pitchdeck preview.");
  section("services-title", "Headline · Services", "home", ".ll-section--services h2", "The introduction to the services on the homepage.");
  const callout = ".ll-section--services div:has(> .ll-block--contact-card)";
  section("services-callout", "Services", "home", callout, "A short invitation and a telephone Mini Card.");
  section("services-callout-copy", "Supporting Copy · Services", "home", callout + " > .ll-body-rg", "Supporting text beside the telephone link.");
  // service-detail-panel covers the first card. Each sibling needs its own list and destination.
  for (const [name, slug, position] of [["Digital", "websites", 2], ["Marketing", "marketing", 3]] as const) {
    section("list-" + slug, name, "home", `.ll-section--services .ll-block--service-column:nth-child(${position})`,
      "A service label and its list of capabilities.");
    section("card-" + slug, name, "home", `.ll-block--service-card:has(a[href="/services/${slug}/"])`,
      "A list of capabilities and a link to the service.");
  }
  section("service-label", "Branding", "home", ".ll-section--services .ll-block--service-column .ll-part--label", "The service name above a list of capabilities.");
  section("service-link", "Branding · Mobile", "home", ".ll-block--service-card a", "The link from a mobile service card to its detail page.");
  for (const [type, file] of [["Service", "services--branding.html"], ["Case", "cases--moov.html"]]) {
    register(type + " Footer", { id: type.toLowerCase() + "-footer", type: "page", sourceFile: file,
      selector: "footer", families: ["blocks/footer"] }, "Direct contact and project enquiry.");
  }
  work("telephone", "Telephone", "footer .ll-block--contact-card", "The inline call link in the footer callout.");
  work("portrait-image", "Lars", "footer .ll-block--contact-card img", "The portrait on a contact Mini Card.");
  work("action-label", "Start a Project", "footer .ll-part--buttons-button .js-mono-text-reveal", "The label on a project action.");
  work("footer-callout", "Direct Contact", "footer > div:first-child", "The invitation and telephone Mini Card.");
  work("enquiry", "Project Enquiry", "footer > div:nth-child(2)", "The invitation, supporting copy and project actions.");
  work("actions", "Action Group", "footer .mt-10.flex", "The two project enquiry actions.");
  work("outline", "Outline", "footer .mt-10.flex > a", "A project action with an arrow.");
  work("filter", "Branding", ".js-work-categories [data-tag=branding]", "One selectable project category.");
  work("filters", "Floating", ".js-work-categories", "A single selection filters the project list. The count follows the active category.");
  work("count", "Result Count", ".js-filter-count", "Text showing the number of matching projects.");
  work("display", "Headline · Footer", "footer h2", "The invitation in the footer callout.");
  work("caption", "Get in Touch", "footer .ll-part--label", "The label above the enquiry copy.");
  work("copy", "Supporting Copy · Footer", "footer p", "Introductory text for project enquiries.");
  for (const { file, label, route } of pages) {
    // Branding is already a full-page example in the inventory.
    if (file === "services--branding.html") continue;
    const id = "page-" + file.replace(/\.html$/, "");
    register(pageTitles.get(file) ?? label, { id, type: "page", sourceFile: file, selector: "#page", families: [] }, "Full page at " + route);
  }
  return { entries, bindings };
}
