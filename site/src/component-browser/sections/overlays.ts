import type { Section } from "./catalog";
import {
  all, at, backdrop, barParts, buttons, capabilityLists, clientMarquee, control, detailRow, expanded, find, group,
  iconControl, inlineMiniCard, local, media, miniCard, named, part, text, textList, titleCase, type Part,
} from "./parts";

// Only the viewer handles destinations. The replica still owns playback,
// gesture thresholds, thumbnail selection and the desktop/phone layouts.
export function overlayAction(node: Element) {
  if (node.matches(".replica-video-modal .replica-overlay-close, .js-close-pitchdeck")) return "#back";
  if (node.matches(".replica-video-controls button, .js-open-thumbnails, .js-toggle-thumbnails, .js-pitchdeck-thumbnail")) {
    return "native";
  }
}

function showreel(doc: Document) {
  const player = find(doc, ".replica-video-modal");
  const controls = find(player, ".replica-video-controls");
  const timeline = controls?.querySelector<HTMLButtonElement>(".replica-video-controls__progress");
  const elapsed = timeline?.querySelector("i");
  const seek = part(named("Seek", "Slider"), timeline, barParts(timeline ?? null, elapsed));
  // A synthetic click has clientX = 0. Focus the playhead for keyboard
  // seeking without resetting the film when someone selects the part.
  if (timeline) seek.activate = () => timeline.focus();
  const button = (selector: string) => {
    const node = find(controls, selector);
    const name = text(node);
    return control(named(name, "Button"), node, [
      at(node)(named(name, "Text"), ".js-text-container:not(.js-animation-target)", "text"),
    ]);
  };
  const clock = find(controls, ".replica-video-controls__left > span");
  return [expanded(part(named("Showreel", "Video Player"), player, [
    at(player)(named("Showreel", "Video"), ".replica-video-modal__video", "background"),
    expanded(part({ local: "Playback" }, controls, [
      seek, button(".replica-video-controls__left button"),
      part(named("Timecode", "Clock"), clock, [
        local("Dot", find(clock, "i")),
        part(named("Time", "Text"), clock, [], "text"),
      ], "text"),
      button(":scope > .replica-video-control-label"),
    ])),
    iconControl("Close", find(player, ".replica-overlay-close"), "Close"),
  ], "layer"))];
}

function title(node: Element) {
  return titleCase(text(node));
}

function slideControls(doc: Document) {
  const rail = find(doc, ".js-pitchdeck-thumbnails");
  const phone = find(doc, ".js-toggle-thumbnails");
  const open = !!rail && !rail.classList.contains("--closed");
  const entries = all(rail, ".js-pitchdeck-thumbnail").map((item) => miniCard(item, { title: title(item), open }));
  // Desktop replaces the opener with the rail. Phone keeps its toggle and
  // turns the thumbnails into a row of small position markers when folded.
  const toggle = phone ?? find(doc, ".js-open-thumbnails");
  const contents = control(named("Contents", "Disclosure"), toggle, open ? entries : []);
  contents.disclosed = open;
  if (rail && open) {
    contents.nodes = phone ? [phone, rail] : [rail];
    contents.mode = "separate";
    if (!phone) contents.activate = () => doc.querySelector<HTMLButtonElement>(".js-toggle-thumbnails")?.click();
  }
  return [
    contents,
    ...(phone && !open ? [part("Slide Navigation", rail, entries)] : []),
    iconControl("Close", find(doc, ".js-close-pitchdeck"), "Close"),
  ];
}

function slideItem(heading: Element) {
  const listing = !!heading.closest(".ll-slide--listing");
  const row = listing ? heading.parentElement!.parentElement! : heading.parentElement!;
  // The same markup becomes an outlined card at the narrow breakpoint.
  // Follow the slide's own styles, independently of the viewer's width.
  const card = parseFloat(row.ownerDocument.defaultView!.getComputedStyle(row).borderLeftWidth) > 0;
  const name = title(heading);
  const p = at(row);
  if (listing) {
    return part(named(name, card ? "Card" : "Detail Row"), row, [
      ...(!card ? [part("Divider", row, [], "divider")] : []),
      p(named("Eyebrow", "Text"), ".ll-pitchdeck-label", "text"),
      part(named("Headline", "Text"), heading, [], "text"),
      p(named("Description", "Text"), ".ll-pitchdeck-body", "text"),
    ]);
  }
  const list = textList(name, all(row, "h4"), heading, card ? undefined : row);
  return card ? part(named(name, "Card"), row, [list]) : list;
}

function slideMedia(slide: Element) {
  if (slide.matches(".ll-slide--intro")) return [backdrop("Showreel", find(slide, "video"))];
  const assets = media(slide, "img:not(.ll-logo-item, .ll-block--contact-card img), video");
  return slide.matches(".ll-slide--image-grid") ? [group(named("Photographs", "Media Gallery"), assets, "separate")] : assets;
}

function slideParts(slide: Element) {
  const s = at(slide);
  const items = all(slide, "h3").map(slideItem);
  const awards = all(slide, "tr").map((row) => detailRow(row, "Awards"));
  return [
    ...(!items.length ? [s(named(awards.length ? "Awards" : "Eyebrow", "Text"), ".ll-pitchdeck-label", "text")] : []),
    s(named("Headline", "Text"), "h2", "text"),
    ...(!items.length ? [s(named("Supporting Copy", "Text"), ".ll-pitchdeck-body", "text")] : []),
    ...(slide.matches(".ll-slide--multi-list") ? [capabilityLists(items)] : items),
    inlineMiniCard(slide), group("Action Group", buttons(slide)), clientMarquee(slide),
    group(named("Awards", "Detail List"), awards), ...slideMedia(slide),
  ];
}

export function overlayParts(doc: Document, section: Section): Part[] {
  if (section.key === "showreel") return showreel(doc);
  const slide = doc.querySelectorAll(".js-pitchdeck-slide")[section.slide ?? 0];
  if (!slide) return [];
  const controls = slideControls(doc);
  const parts = slideParts(slide);
  if (section.key === "contents") return [...controls, part({ local: "Welcome Slide" }, slide, parts)];
  return [...parts, ...controls];
}
