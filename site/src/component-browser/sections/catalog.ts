import { slideLabels } from "../../data/deck-tabs";
import projects from "../../data/archive-projects.json";
import { pageRegions } from "../regions";

export type Section = {
  id: string;
  label: string;
  key: string;
  selector?: string;
  slide?: number;
};

type Example = { slug: string; title: string };
export type Chapter = {
  label: string;
  route?: string;
  examples?: Example[];
  sections: Section[];
};

function page(prefix: string, id: string, hero: string): Section[] {
  return pageRegions("page-" + id).map(({ label, selector, key }, index) => ({
    id: prefix + (index + 1),
    label,
    selector: key === "hero" ? ".ll-section--hero_" + hero : selector,
    key,
  }));
}

const shared = [
  ["Global Header", "header"], ["Main Menu", "menu"], ["Bottom Rail", "rail"], ["Showreel", "showreel"],
];

function numbered(prefix: string, items: string[][]): Section[] {
  return items.map(([label, key], index) => ({ id: prefix + (index + 1), label, key }));
}

export const chapters: Chapter[] = [
  { label: "Home", route: "/", sections: page("H", "home", "extended").map(section =>
    section.key === "hero" ? { id: section.id, label: section.label, key: "landing" } : section) },
  { label: "Work", route: "/work/", sections: page("W", "work", "basic") },
  { label: "About", route: "/about-us/", sections: page("B", "about-us", "extended") },
  { label: "Services", route: "/services/", sections: page("S", "services--branding", "service"),
    examples: [
      { slug: "branding", title: "Branding" }, { slug: "websites", title: "Websites" },
      { slug: "ecommerce", title: "E-commerce" }, { slug: "marketing", title: "Marketing" },
    ] },
  { label: "Cases", route: "/cases/", sections: page("C", "cases--moov", "case"),
    examples: [...projects].sort((a, b) => a.title.localeCompare(b.title, "en")) },
  { label: "Contact", route: "/contact/", sections: page("T", "contact", "") },
  { label: "Shared", sections: numbered("G", shared) },
  { label: "Pitchdeck", sections: [
    { id: "P0", label: "Contents", key: "contents" },
    ...slideLabels.map((label, slide) => ({ id: "P" + (slide + 1), label, key: "slide", slide })),
  ] },
];

export const sections = chapters.flatMap((chapter) => chapter.sections);

export function lookupSection(id?: string | null, slug?: string | null) {
  const section = id == null ? sections[0] : sections.find((item) => item.id === id);
  if (!section) return;
  const chapter = chapters.find((item) => item.sections.includes(section))!;
  const examples = chapter.examples;
  const example = slug == null ? examples?.find((item) => item.slug === "moov") ?? examples?.[0]
    : examples?.find((item) => item.slug === slug);
  if (slug != null && !example) return;
  const route = (chapter.route ?? "") + (example ? example.slug + "/" : "");
  const landing = section.key === "landing";
  return { chapter, section, example, route, landing };
}

export function selection(id?: string | null, slug?: string | null) {
  const selected = lookupSection(id, slug);
  if (!selected) throw new Error(`Unknown section or example: ${id} / ${slug}`);
  return selected;
}

export function sectionHref(section: Section, example?: string, phone = false) {
  const params = new URLSearchParams({ section: section.id });
  if (example) params.set("example", example);
  if (phone) params.set("size", "phone");
  return "/library/sections/?" + params;
}

// The specimen can visit other sections, never a live site or a scheduler.
export function sectionDestination(path: string, phone = false) {
  const chapter = chapters.find((item) => item.route === path);
  if (chapter) return sectionHref(chapter.sections[0], undefined, phone);
  for (const item of chapters) {
    const example = item.examples?.find(({ slug }) => item.route + slug + "/" === path);
    if (example) return sectionHref(item.sections[0], example.slug, phone);
  }
  const slide = path.match(/^#slide(\d+)$/);
  const target = slide && sections.find((section) => section.id === "P" + slide[1] && section.key === "slide");
  if (target) return sectionHref(target, undefined, phone);
  if (path === "#brief") return sectionHref(selection("G2").section, undefined, phone) + "&state=brief";
  if (path === "#pitchdeck") return sectionHref(selection("P1").section, undefined, phone);
  if (path === "#showreel") return sectionHref(selection("G4").section, undefined, phone);
}
