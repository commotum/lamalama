// Build documentation from the same types, placements and links as the Playground.
// Run after library-parts.mjs, or on its own after an editorial change.
import { build } from "esbuild";
import { readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const root = new URL("../src/component-browser/", import.meta.url);
const output = new URL("sections/REFERENCE.md", root);
const bundle = await build({
  stdin: {
    contents: `
      export { definitions, homeFor, samples, split, editors, sectionUrl } from "./kitchen/catalog";
      export { reference, reactName, shadcnUrl } from "./kitchen/reference";
      export { chapters, selection } from "./sections/catalog";
    `,
    resolveDir: fileURLToPath(root),
  },
  bundle: true, platform: "node", format: "esm", write: false,
});
const { definitions, homeFor, samples, split, editors, sectionUrl, reference, reactName, shadcnUrl, chapters, selection } =
  await import("data:text/javascript;base64," + Buffer.from(bundle.outputFiles[0].contents).toString("base64"));

const sort = (items) => [...new Set(items)].sort((a, b) => a.localeCompare(b, "en"));
const link = (text, url) => "[" + text + "](" + url + ")";
const anchor = (type) => link(type, "#" + type.toLowerCase().replaceAll(" ", "-"));
const links = (items) => sort(items).map(anchor).join(", ");
const live = (text, url) => link(text, new URL(url, "http://localhost:3000").href);
const lines = [];
function add(...paragraphs) {
  lines.push(...paragraphs, "");
}

function pattern(slug) {
  const name = slug === "typography" ? "Typeset" : slug === "textarea" ? "Text Area" : slug.split("-").map(word => word[0].toUpperCase() + word.slice(1)).join(" ");
  return link(name, shadcnUrl(slug));
}

// Follow local groups while looking for the nearest reusable parent and children.
// A track or a named group is inspectable only in its own context.
const parentsByType = new Map();
const localParts = new Map();
function visit(nodes, sample, parent = "", path = []) {
  for (const [name, children, kind] of nodes) {
    const current = [...path, name];
    if (kind === "local") {
      const owner = parent || sample.section + " " + selection(sample.section).section.label;
      const label = owner === "Team List" ? "Team member" : name;
      const key = owner + "/" + label;
      if (!localParts.has(key)) localParts.set(key, { owner, name: label, sample, path: current });
      visit(children, sample, parent, current);
      continue;
    }
    const type = split(name).type;
    if (!definitions.has(type)) throw Error("Unclassified part " + current.join(" / "));
    if (!parentsByType.has(type)) parentsByType.set(type, new Set());
    if (parent) parentsByType.get(type).add(parent);
    visit(children, sample, type, current);
  }
}
for (const sample of samples) visit(sample.parts, sample);
function contains(nodes) {
  return nodes.flatMap(([name, children, kind]) => kind === "local" ? contains(children) : [split(name).type]);
}
const types = sort(definitions.keys());
const anatomy = new Map();
const families = new Map();
for (const type of types) {
  const { level, places, family } = definitions.get(type);
  const entry = reference[type];
  if (!entry || entry.level !== level || !family || !entry.guidance?.trim() || !places.length) throw Error("Incomplete definition for " + type);
  if (!families.has(family)) families.set(family, []);
  families.get(family).push(type);
  const children = sort(places.flatMap(p => contains(p.children)));
  const parts = [...localParts.values()].filter(part => part.owner === type);
  const parents = sort(parentsByType.get(type) ?? []);
  if (level === "Elements" && places.some(p => p.children.length)) throw Error("Element contains parts " + type);
  anatomy.set(type, { children, parents, parts });
}
for (const key of Object.keys(reference)) {
  if (!definitions.has(key)) throw Error("No live example for " + key);
}

const pairs = [];
for (const [index, a] of types.entries()) {
  const left = anatomy.get(a).children;
  for (const b of types.slice(index + 1)) {
    const right = anatomy.get(b).children;
    const shared = left.filter(type => right.includes(type));
    const identical = shared.length === left.length && shared.length === right.length;
    pairs.push({ a, b, shared, identical });
  }
}

const bySection = new Map(samples.filter(s => !s.state && !s.phone && !s.example).map(s => [s.section, s]));
const levels = ["Elements", "Components"];
const sections = chapters.flatMap(c => c.sections);
add("# Component reference");
add("Browse " + types.length + " reusable types across " + sections.length + " sections. " +
  "Open a live example to change a style or inspect it in place. Links use the local replica on port 3000.");
add("[Style guide](STYLE_GUIDE.md) · [Sections](#sections) · [Families](#families) · [Local parts](#local-parts) · [Reuse decisions](#reuse-decisions) · " +
  levels.map(anchor).join(" · "));
add("## Sections");
add("Each link opens the live page hierarchy. Switch layouts or operate the preview to see the visible parts change.");
add("| Page | Sections |", "| --- | --- |", ...chapters.map(chapter => {
  const urls = chapter.sections.map(({ id }) => {
    const sample = bySection.get(id);
    if (!sample) throw Error("Missing base sample for " + id);
    return live(id + " " + selection(id).section.label, sectionUrl(sample));
  });
  return "| " + chapter.label + " | " + urls.join(" · ") + " |";
}));

add("## Families");
add("Find a type by its job. The Gallery groups components by these families. For the pieces inside a type, follow **Contains**. For the surrounding components, follow **Used inside**.");
add("| Family | Reusable types |", "| --- | --- |", ...sort(families.keys()).map(family =>
  "| " + family + " | " + links(families.get(family)) + " |"));

add("## Local parts");
add("These parts are useful inside their owner. Each link opens the part in its original section. Nested controls and media keep their own entries.");
add("| Owner | Inspect in context |", "| --- | --- |",
  ...sort([...localParts.values()].map(p => p.owner)).map(owner => {
    const targets = [...localParts.values()].filter(p => p.owner === owner)
      .map(({ name, sample, path }) => live(name, sectionUrl(sample, path)));
    return "| " + (definitions.has(owner) ? anchor(owner) : owner) + " | " + targets.join(" · ") + " |";
  }));
add("## Reuse decisions");
add("The comparison covers all " + pairs.length.toLocaleString("en-US") + " pairs of types across " + samples.length +
  " captured layouts, states and examples. For each pair, we compare the nearest reusable child types across all their appearances, ignoring repetition and order. " +
  "An identical set calls for checking who owns the action, how the pieces are arranged and what they mean. Elements and simple components can both have no children. Their job determines where they belong.");
// Matching anatomy can describe several different jobs. Show each group once.
const matching = new Map();
for (const { a, b, shared, identical } of pairs) {
  if (!identical || !shared.length) continue;
  const key = shared.join(" / ");
  if (!matching.has(key)) matching.set(key, new Set());
  matching.get(key).add(a).add(b);
}
const distinctions = {
  "Checkbox / Clock / Hero Statement / List / Section Header / Tag":
    "Checkbox changes a choice. Clock updates with time. Hero Statement introduces the page and Section Header introduces a collection. List orders phrases. Tag identifies one attribute.",
  "Contact Details / Link Group":
    "Contact Details combines a physical address with ways to reach the studio. Link Group offers a set of related destinations, such as social profiles.",
  "Marquee / Thumbnail Stack":
    "A marquee moves images past the reader. A thumbnail stack spreads overlapping previews under the pointer.",
  "Slide Navigation / Sticky Stack":
    "Slide Navigation selects one slide. Sticky Stack collects independently expandable actions as the page scrolls.",
};
if (matching.size) {
  add("### Matching sets of children");
  add("| Shared children | Components | What each one does |", "| --- | --- | --- |",
    ...[...matching].map(([key, members]) => {
      const names = sort(members);
      const decision = distinctions[names.join(" / ")] ?? names.map(type => anchor(type) + " " + reference[type].behavior).join(" ");
      return "| " + links(key.split(" / ")) + " | " + links(names) + " | " + decision + " |";
    }));
}

// Explain the common pieces in representative partial matches, where
// differences in ownership would be easy to miss from a screenshot.
const sharedParts = {
  "Button / Link": "Reuse labels, media and graphics. The control owns either a command or a destination.",
  "Card / List": "A card frames related material, including an entire list on phones. A list owns the order and optional label of a sequence.",
  "Figure / Media Gallery": "Give a single image its caption in Figure. A sequence can add video and a gallery label.",
  "Callout / Project Enquiry": "The callout pairs copy with a telephone link. The enquiry offers several ways to start a conversation.",
};
const related = pairs.filter(({ a, b, shared, identical }) =>
  shared.length && !identical && sharedParts[a + " / " + b]);
add("### Shared parts with different arrangements");
add("| Examples | Common children | Where the design changes |", "| --- | --- | --- |",
  ...related.map(({ a, b, shared }) =>
    "| " + anchor(a) + " and " + anchor(b) + " | " + links(shared) + " | " + sharedParts[a + " / " + b] + " |"));

add("### What to share");
add("| Where to look | Decision |", "| --- | --- |",
  "| [Mini Card](#mini-card) and [Disclosure](#disclosure) | Keep one compact surface for the contact link, telephone link, slide selector and expandable preview. The last has its own fold button and a separate action inside. The menu’s bare disclosure needs no card. |",
  "| [List](#list), [List Group](#list-group) and [Card](#card) | Process steps use a plain list. Each discipline adds a label to the same list. A group places the disciplines side by side. On phones, a card surrounds each titled list. |",
  "| [Stacking Panel](#stacking-panel) and [Card](#card) | Reuse the overlapping panels for About values and service steps. A step adds a number and optional capability list. Keep Card for a visible enclosure. |",
  "| [Detail List](#detail-list) and [Detail Row](#detail-row) | Credits, awards, recognition and metrics each align two or more fields per entry. The value treatment can vary without changing the row. |",
  "| [Link](#link), [Button](#button), [Tag](#tag) and [Checkbox](#checkbox) | Share the small or broad visual treatment. Links navigate, buttons run commands, tags describe attributes and checkboxes toggle answers. |",
  "| [Clock](#clock), [Slider](#slider) and [Progress Bar](#progress-bar) | Reuse the clock for local time and timecode. Elapsed time and the position of the seek control describe the same film. Only the slider accepts a new position. A passive line uses Progress Bar. |",
  "| [Media Gallery](#media-gallery) and [Thumbnail Stack](#thumbnail-stack) | The ordered gallery handles stills, clips or a mixture. Overlapping previews that move together use Thumbnail Stack inside a single button. |",
  "| [Backdrop](#backdrop), [Video](#video) and [Video Player](#video-player) | Share the asset across backgrounds, previews and the player. Backdrop places it behind content. The player adds playback and dismissal. |",
  "| [Callout](#callout), [Contact Details](#contact-details) and [Project Enquiry](#project-enquiry) | Services and the footer pair copy with a telephone Mini Card. Contact Details gathers contact information. Project Enquiry groups several actions, including opening the [Multi-step Form](#multi-step-form). |",
  "| [Switch](#switch), [Filter Bar](#filter-bar) and [Toggle Group](#toggle-group) | Language (Switch) leads to a translated page. Project filters and the camera’s Dark and Light buttons change selections within the current view. |");

add("### Elements, components and local parts");
add("| Choice | How to decide |", "| --- | --- |",
  "| [Image](#image), [Video](#video) or [Icon](#icon) | A portrait, client mark and photograph are all still images. A clip uses Video. The home mark identifies a control inside an icon-only [Link](#link). A moving strip of client marks uses a [Marquee](#marquee) containing Images. |",
  "| [Text](#text) and its roles | A paragraph, number or repeated phrase conveys content. A heading introduces a block. A label identifies something nearby. The [List](#list) owns the sequence and its optional label. |",
  "| [Icon](#icon) or [Text](#text) | The Main Menu draws a pixel glyph. The Sticky Stack changes a parenthesized text character. Their parent controls convey the expanded state. |",
  "| [Divider](#divider) or [Progress Bar](#progress-bar) | A rule separates areas. A fill length shows a measured value. A track whose value can be changed belongs to [Slider](#slider). |",
  "| [Input](#input), [Text Area](#text-area) and [Field](#field) | Choose Input for one line and Text Area for several. Field groups the chosen control with a prompt and any feedback. |",
  "| [Multi-step Form](#multi-step-form) and the success state | After submission the brief keeps its identity. Its completion message and Close action replace the fields. |",
  "| [Button](#button) and [Link](#link) with one icon | Use the icon-only style for a compact control. Keep its accessible name. The logo links home and the menu button opens navigation. |",
  "| [Project Row](#project-row) and [Team List](#team-list) | Each project opens its own gallery and summary. A team member controls one shared section preview, so the member stays a named row inside Team List. |",
  "| [Progress Bar](#progress-bar) and its parts | A progress bar conveys completion. Track and Fill only have meaning within the control. Keep them available to inspect in context. |");
add("## Reading the entries");
add("Children and parents combine all observed states. Relationships follow the closest reusable type through local groups. A type used directly in a section can also appear inside another type. " +
  "The [shadcn/ui catalog](https://ui.shadcn.com/docs/components) supplies naming and composition comparisons. " +
  "Each link points to the closest relevant pattern. Site-specific entries explain their local composition instead.");
for (const level of levels) {
  add("## " + level);
  for (const type of types.filter(t => definitions.get(t).level === level)) {
    const { appearance, behavior, content, guidance, shadcn, comparison } = reference[type];
    const { children, parents, parts } = anatomy.get(type);
    const { places, family } = definitions.get(type);
    const example = places.find(place => place.children.length) ?? places[0];
    const { sample, path } = example;
    const { chapter, section } = selection(sample.section);
    add("### " + type);
    add(link("`" + reactName(type) + "`", "../../components/index.ts") + " · " + family + " · " + live(editors[type] ? "Open editor" : "Open example", homeFor(type)) + " · " +
      live(chapter.label + " → " + section.label + (sample.phone ? " (phone)" : ""), sectionUrl(sample, path)));
    add("- **Appearance** " + appearance, "- **Behavior** " + behavior, "- **Content** " + content);
    add("**When to use it** " + guidance);
    if (parts.length) add("**Local parts** " + parts.map(p => live(p.name, sectionUrl(p.sample, p.path))).join(", "));
    if (parents.length || children.length) {
      add(...[children.length && "- **Contains** " + links(children), parents.length && "- **Used inside** " + links(parents)].filter(Boolean));
    }
    add("**shadcn/ui** " + (shadcn.length ? shadcn.map(pattern).join(", ") + " · " : "") + comparison);
  }
}
add("---", "Generated by [library-reference.mjs](../../../scripts/library-reference.mjs). " +
  "See [Refresh the reference](STYLE_GUIDE.md#refresh-the-reference) for the source files and checks.");
const document = lines.join("\n");
const headings = new Set([...document.matchAll(/^#{2,3} (.+)$/gm)].map(([, title]) => title.toLowerCase().replaceAll(" ", "-")));
for (const [, target] of document.matchAll(/\]\(#([^)]+)\)/g)) {
  if (!headings.has(target)) throw Error("Missing reference target #" + target);
}
if (process.argv.includes("--check")) {
  if (await readFile(output, "utf8") !== document) throw Error("Stale REFERENCE.md. Run node scripts/library-reference.mjs.");
} else {
  await writeFile(output, document);
}
console.log("REFERENCE.md", types.length, "types,", sections.length, "sections,", pairs.length, "pairs");
