import { tagRowSections } from "../specimens";
import { inventoryEntries } from "../catalog";
import { lookupSection, sectionHref, selection } from "../sections/catalog";
import { stories, storyForId, storyHref, type Story } from "../stories";
import { exampleFor, pageExample } from "./bindings";
import { families, reactName, reference, type Entry } from "./reference";
import data from "./parts.generated.json";

export type Node = [name: string, children: Node[], kind?: "local"];
export type Sample = { section: string; phone?: boolean; example?: string; state?: string; parts: Node[] };
export type Place = { sample: Sample; path: string[]; children: Node[]; local?: boolean };
export type Definition = Entry & { type: string; places: Place[]; family: string };

export const samples = data as unknown as Sample[];
export function split(name: string) {
  const match = name.match(/^(.+) \(([^()]+)\)$/);
  return { instance: match?.[1], type: match?.[2] ?? name };
}

export function describe(sample: Sample) {
  const { chapter, section, example } = selection(sample.section, sample.example);
  const states: Record<string, string> = {
    services: "What We Do", brief: "Project Brief", message: "Message", confirmation: "Confirmation",
    project: sample.section === "H2" ? "Jack & AI" : "Expanded project", camera: "Camera", paused: "Paused",
  };
  return [chapter.label, section.label, sample.state && states[sample.state], sample.example && example?.title,
    sample.phone && "Phone"].filter(Boolean).join(" / ");
}

// Each type has a documented job. Captures tell us where it occurs, never
// whether it is reusable. A closed disclosure is still a disclosure.
const familyOf = new Map(Object.entries(families).flatMap(([family, types]) =>
  types.map(type => [type, family] as const)));
const index = new Map<Sample, Map<string, Place>>();
export const definitions = new Map<string, Definition>();
function add(sample: Sample, nodes: Node[], parents: string[]) {
  for (const [name, children, kind] of nodes) {
    const path = [...parents, name];
    const place = { sample, path, children, local: kind === "local" };
    const paths = index.get(sample)!;
    const key = path.join("\n");
    if (paths.has(key)) throw Error("Duplicate path in " + sample.section + ": " + path.join(" / "));
    paths.set(key, place);
    if (place.local) {
      if (familyOf.has(name)) throw Error("Local part shadows a reusable type: " + path.join(" / "));
      add(sample, children, path);
      continue;
    }
    const { type } = split(name);
    let entry = definitions.get(type);
    if (!entry) {
      const family = familyOf.get(type);
      if (!family || !Object.hasOwn(reference, type)) throw Error("Undocumented part: " + type + " in " + sample.section);
      entry = { type, family, places: [], ...reference[type] };
      definitions.set(type, entry);
    }
    entry.places.push(place);
    add(sample, children, path);
  }
}
for (const sample of samples) {
  index.set(sample, new Map());
  add(sample, sample.parts, []);
}

// Keep the full editing tools on stories that have specialized controls.
export const editors: Record<string, string> = {
  Text: "text",
  Field: "name-input",
  Image: "responsive-image",
  Video: "hero-brand-video-media",
  Callout: "footer-callout", "Project Enquiry": "enquiry", "Contact Details": "contact-footer-closing-line",
  "Team List": "team-roster-section", "Detail List": "credits-block", Marquee: "client-logo-marquee",
  Button: "start-a-project-cta", Link: "social", "Mini Card": "navigation", "Project Row": "repeated-work-card",
  Card: "service-detail-panel",
  List: "process-capability-list",
  Disclosure: "plus-minus-open-close-affordance",
  Switch: "sticky-language-switch-group",
  Tag: "project-tag-chip",
  "Filter Bar": "filters",
  "Menu Bar": "menu-open-trigger",
  "Global Header": "header",
  "Bottom Rail": "fixed-bottom-sticky-utility-bar",
  "Checkbox Group": "project-type-selector-group",
  "Multi-step Form": "multi-step-project-brief-form",
  "Action Group": "actions",
  Clock: "clock",
  Icon: "icon",
  Divider: "divider",
  "Media Gallery": "project-media",
  "Video Player": "this-is-us-video-overlay",
  "Detail Row": "award-row", "Project List": "featured-work-section",
  "Stacking Panel": "core-value-card", "Primary Navigation": "primary-navigation-link-list", "Link Group": "socials",
};
export const editorTypes = new Map(Object.entries(editors).map(([type, id]) => [storyForId.get(id)?.key, type]));
// The camera controls are demonstrated together in a single section. Its
// workbook records still describe individual reusable parts of that section.
const cameraTypes: Record<string, string> = {
  "activate-camera-control": "Button",
  "back-to-contact-control": "Button",
  "camera-preview-video-surface": "Video",
  "grid-settings-panel": "Mini Card",
  "grid-settings-input-control": "Slider",
  "dark-light-appearance-toggle": "Toggle Group",
};
export function storyType(story: Story, id?: string | null) {
  if (story.key === "camera" && id && Object.hasOwn(cameraTypes, id)) return cameraTypes[id];
  return editorTypes.get(story.key) ?? split(story.name).type;
}
// Some captures isolate a part of a larger interactive example. Identify
// the visible part here while keeping its story and playback controls together.
const capturedParts: Record<string, string> = {
  "project-type-option": "Checkbox",
  "video-play-pause-control": "Button",
  "video-mute-unmute-control": "Button",
  "video-elapsed-time-readout": "Text",
  "video-duration-readout": "Text",
  "client-logo-grid-marquee": "Marquee",
  "service-feature-tile-card": "Figure",
  "join-in-our-dna-interactive-module": "Mini Card",
  "work-listing-sequence": "Project List",
  "featured-work-list-grid": "Project List",
  "repeating-card-list": "Project List",
};
export const inventoryRecords = inventoryEntries.map(source => {
  const story = storyForId.get(source.id)!;
  const example = story.examples.find(item => item.id === source.id)!;
  const type = capturedParts[source.id] ?? storyType(story, source.id);
  const definition = definitions.get(type);
  return {
    ...example, type, level: definition?.level ?? story.category,
    reactExport: definition ? reactName(type) : undefined,
    name: definition && example.name !== type ? example.name + " (" + type + ")" : example.name,
    purpose: definition?.content ?? example.purpose,
    interactions: definition?.behavior ?? example.interactions,
  };
});
export function homeFor(type: string) {
  const id = editors[type];
  const story = storyForId.get(id);
  return story ? storyHref(story) : "/library/?part=" + encodeURIComponent(type);
}
export function sectionUrl(sample: Sample, path: string[] = []) {
  const params = new URLSearchParams({ view: "hierarchy", section: sample.section });
  if (sample.phone && sample.section !== "S2") params.set("size", "Mobile");
  if (sample.example) params.set("slug", sample.example);
  if (sample.state) params.set("state", sample.state);
  for (const name of path) params.append("path", name);
  return "/library/?" + params;
}
export function sectionFrame(sample: Sample) {
  const { section } = selection(sample.section);
  return sectionHref(section, sample.example).replace("/sections/?", "/sections/frame/?");
}
// Sections and Playground use different query names for the same location.
export function viewerHref(sample: Sample, path: string[] = []) {
  const { section } = selection(sample.section);
  const query = new URLSearchParams();
  if (sample.state) query.set("state", sample.state);
  for (const name of path) query.append("part", name);
  return sectionHref(section, sample.example, sample.phone) + (query.size ? "&" + query : "");
}
export function pageHref(sample: Sample) {
  const id = pageExample(sample.section, sample.example);
  const story = id && storyForId.get(id);
  return story ? storyHref(story, id) + (sample.phone ? "&size=Mobile" : "") : sectionUrl(sample);
}

export function resolveSample(params: URLSearchParams) {
  const section = params.get("section") ?? "H1";
  const phone = params.get("size") === "Mobile";
  const slug = params.get("slug") ?? undefined;
  const state = params.get("state") ?? undefined;
  if (!lookupSection(section, slug)) return;
  const example = slug === selection(section).example?.slug ? undefined : slug;
  const sample = samples.find(s => s.section === section && !!s.phone === phone && s.state === state && s.example === example);
  return sample && slug !== example ? { ...sample, example: slug } : sample;
}
export function findSample(params: URLSearchParams) {
  const sample = resolveSample(params);
  if (!sample) throw new Error("Unknown section state");
  return sample;
}
export function matchingPlace(sample: Sample, path: string[]) {
  const key = path.join("\n");
  const exact = index.get(sample)?.get(key);
  if (exact) return exact;
  // A local action can reveal new parts, such as the fields of the brief.
  const slug = sample.example && selection(sample.section).example?.slug !== sample.example ? sample.example : undefined;
  for (const other of samples) {
    if (other.section !== sample.section || !!other.phone !== !!sample.phone || other.example !== slug) continue;
    const place = index.get(other)?.get(key);
    if (place) return place;
  }
}
export function partHref(sample: Sample, path: string[]) {
  const target = matchingPlace(sample, path);
  const context = target && target.sample.state !== sample.state ? target.sample : sample;
  if (target?.local) return sectionUrl(context, path);
  const { type } = split(path.at(-1)!);
  const id = exampleFor(context.section, path, context.state);
  const editor = storyForId.get(editors[type]);
  const mapped = id && storyForId.get(id);
  // A workbook example represents one member of a repeated list. Other
  // members and their children need their own text, images and position.
  const repeated = path.findIndex(name => / \((Project Row|Stacking Panel|Detail Row|Card|List)\)$/.test(name));
  const representative = repeated === path.length - 1 && type !== "Project Row"
    ? definitions.get(type)?.places.find(p => exampleFor(p.sample.section, p.path) === id) : undefined;
  const useExample = repeated < 0 || (representative && !sample.example &&
    representative.sample.section === sample.section && representative.path.join("\n") === path.join("\n"));
  // Labels inside controls and repeated rows need the wording at this exact location.
  const direct = !sample.example && useExample && mapped && editor && mapped.key === editor.key &&
    !["Image", "Video", "Tag"].includes(type) && id !== "text" && !(path[0] === "Team List" && type === "Text");
  // A live interaction (opening the brief, for example) can expose a
  // descendant which was absent from the initial state.
  const params = new URLSearchParams(sectionUrl(context, path).split("?")[1]);
  params.delete("view");
  if (direct && target) {
    params.set("component", editor.key);
    params.set("example", id);
  } else params.set("part", type);
  return "/library/?" + params;
}
// Only a captured path can select a dedicated editor. A newly expanded
// part is resolved against the live document by the in-place editor.
export function validEditorTarget(params: URLSearchParams) {
  const story = stories.find(item => item.key === params.get("component"));
  if (!story) return false;
  const id = params.get("example") ?? story.examples[0].id;
  if (storyForId.get(id) !== story) return false;
  const from = params.get("from");
  if (from !== null && storyForId.get(from)?.category !== "Pages") return false;
  const path = params.getAll("path");
  if (!path.length) return !params.has("section") && !params.has("slug") && !params.has("state");
  const sample = resolveSample(params);
  const target = sample && matchingPlace(sample, path);
  return !!sample && params.has("section") && !!target && !target.local &&
    storyType(story, id) === split(path.at(-1)!).type && exampleFor(sample.section, path, sample.state) === id;
}

// The first form step has a visible, stable fraction even before scrolling.
// Show it in the Gallery and editor instead of an empty stacking-panel bar.
function defaultPlace({ type, places }: Definition) {
  if (type === "Progress Bar") return places.find(p => p.sample.state === "brief") ?? places[0];
  return places[0];
}

export function placeFor(params: URLSearchParams, definition: Definition) {
  const path = params.getAll("path");
  if (!path.length) return defaultPlace(definition);
  const sample = findSample(params);
  const place = matchingPlace(sample, path);
  if (place && (place.sample === sample || !sample.example)) return place;
  return { sample, path, children: place?.children ?? [] };
}
// Several source specimens can document the same placement. Match
// variants to their page and layout before selecting the visible children.
export function matchesExample({ sample, path }: Place, id: string) {
  if (["video-play-pause-control", "video-elapsed-time-readout", "video-duration-readout", "video-mute-unmute-control"].includes(id)) return sample.section === "G4";
  const target = exampleFor(sample.section, path, sample.state);
  if (id === "clock") return target === "clock" || path.at(-1) === "Timecode (Clock)";
  if (id === "icon") return path.at(-1) === "Logo (Icon)" && path.at(-2) === "Home (Link)";
  if (id === "action-label") return path.at(-2) === "Start a Project (Button)";
  if (id === "section-divider-anchor-label") return target === "section-label-eyebrow";
  if (id === "inline-autoplay-video") return target === "service-hero-video-media";
  if (id === "responsive-visibility-variant") return target === "work-project-card";
  if (id === "sticky-action-button-item") return target === "social";
  if (id === "studio" || id === "sticky-bar-full-screen-positioning-wrapper") return target === "fixed-bottom-sticky-utility-bar";
  if (id === "project-type-option") return target === "project-type-selector-group";
  if (id === "project-brief-modal" || id === "form-error-state") return sample.state === "brief";
  if (storyForId.get(id)?.key === "switch" && id !== "desktop-mobile-language-selector") {
    return target === "sticky-language-switch-group";
  }
  if (id === "branding-outcome-metrics-variant") return target === "kpi-statistics-grid" && !sample.example;
  if (id === "website-performance-metrics-variant") return target === "kpi-statistics-grid" && sample.example === "websites";
  if (id === "marketing-growth-metrics-variant") return target === "kpi-statistics-grid" && sample.example === "marketing";
  if (id === "horizontal-logo-marquee") return target === "client-logo-marquee";
  if (id === "media-grid") return sample.section === "B6" && !!sample.phone;
  if (id === "shopify-platform-statement") return sample.section === "S7" && sample.example === "ecommerce";
  if (id === "team-member-card" || id === "team-member-portrait-video-media") return sample.section === "B5";
  const tagSections = tagRowSections(id);
  if (tagSections) return tagSections.includes(sample.section);
  if (id === "social-links-cluster") return sample.section === "G3" && target === "socials";
  if (id === "sticky-tag-chip-item" || id === "tag-chip") return sample.section === "H2";
  if (id === "in-page-section-thumbnail-nav-item") return target === "section-thumbnail-item";
  if (id === "embedded-about-section-navigator") return target === "in-page-section-thumbnail-rail";
  if (id === "plus-minus-disclosure-affordance") return target === "plus-minus-open-close-affordance";
  if (id === "get-in-touch-cta" || id === "animated-four-layer-button-link-label" ||
    id === "animated-layered-text-link-button" || id === "project-brief-form-trigger") {
    return sample.section === "T1" && target === "start-a-project-cta";
  }
  return target === id;
}

export function locations(definition: Definition, id?: string) {
  const seen = new Set<string>();
  return definition.places.filter(place => {
    if (id && !matchesExample(place, id)) return false;
    const { sample, path } = place;
    const key = [sample.section, sample.example, sample.phone, ...path].join("\n");
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

// Only one tile per reusable type belongs in the Playground.
export type GalleryItem = {
  key: string; name: string; level: string; href: string; story?: Story;
  sample?: Sample; place?: Place; page?: string;
};
export const galleryItems: GalleryItem[] = [
  ...stories.filter(s => s.category === "Pages").map(story => ({
    key: story.key, name: story.name, level: "Pages", href: storyHref(story), story,
  })),
  ...samples.filter(s => !s.state && !s.phone && !s.example).map(sample => {
    const { section, chapter } = selection(sample.section);
    return { key: "section-" + sample.section, name: section.label, page: chapter.label,
      level: "Sections", href: sectionUrl(sample), sample };
  }),
  ...[...definitions.values()].sort((a, b) => a.type.localeCompare(b.type, "en")).map(definition => {
    const { type, level } = definition;
    const story = storyForId.get(editors[type]);
    const place = defaultPlace(definition);
    return { key: story?.key ?? "part-" + type, name: type, level, href: homeFor(type),
      ...(story ? { story } : { sample: place.sample, place }) };
  }),
];
