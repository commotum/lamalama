import type { Section } from "./catalog";
import { all, at, buttons, control, expanded, find, group, media, named, part, tags, text } from "./parts";

function projectRow(row: Element) {
  const block = find(row, ".ll-block--case-item-title");
  const title = find(block, ".ll-heading-6");
  const name = named(text(title), "Project Row");
  const divider = at(row)("Divider", ":scope > div:first-child", "divider");
  const identity = [part(named("Title", "Text"), title, [], "text"), tags(block)];
  const mobile = block?.matches("a");
  const open = row.getAttribute("aria-expanded") === "true";
  // The replica moves the same media between the two containers. Query the
  // active parent so that the numbered targets follow the actual assets.
  const gallery = find(row, open ? ".js-content-slider" : ".js-highlighted-images");
  const items = media(gallery, ".js-image-item :is(video,img)");
  const view = at(block)(named("View", "Text"), ".js-view-hover", "text");
  if (mobile) {
    return part(name, row, [divider, control(named("View Case", "Link"), block, [
      ...identity, view, at(block)(named("Plus", "Text"), ".js-plus", "text"),
    ]), part("Media Gallery", gallery, items)]);
  }
  const mark = block?.querySelector(".js-plus")?.closest(".ll-add-tag");
  const sign = part(named("Plus / Minus", "Text"), mark, [], "text");
  const details = open ? [
    at(row)(named("Summary", "Text"), ".js-description .js-text-reveal", "text"),
    ...buttons(row, ".js-zoom-button"),
  ] : [];
  const item = control(name, row, [
    divider, ...identity, ...(open ? [] : [view]), sign, ...details,
    part(named(open ? "Expanded" : "Preview", "Media Gallery"), gallery, items, open ? undefined : "strip"),
  ]);
  item.liveOpen = open;
  return item;
}

export function projects(root: Element, section: Section) {
  const filter = find(root, ".js-work-categories");
  const featured = section.id === "H2";
  const header = expanded(group("Section Header", [
    at(root)(named("Headline", "Text"), "h2"),
    at(root)(named(featured ? "Featured Work" : "Related Work", "Text"), ".ll-part--label", "text"),
  ]));
  const list = part(named(filter ? "All" : featured ? "Featured" : "Related", "Project List"),
    find(root, ".js-cases-list"), all(root, ".js-case-item").map(projectRow));
  return [
    header,
    part(named("Floating", "Filter Bar"), filter, [
      ...all(filter, ".js-tag-item").map((tag) => {
        const name = tag.getAttribute("data-tag") === "all" ? "All" : text(tag);
        return control(named(name, "Button"), tag, [
          at(tag)(named(name, "Text"), ".js-text-container:not(.js-animation-target)", "text"),
        ]);
      }),
      at(filter)(named("Result Count", "Text"), ".js-filter-count", "text"),
    ]),
    filter ? list : expanded(list),
    at(root)("Divider", ".js-sticky-button-container > div:first-child", "divider"),
    ...buttons(root, ".ll-part--buttons-button:not(.js-case-item *)").slice(0, 1),
  ];
}

type DetailGroup = "Awards" | "Recognition" | "Credits";

export function detailRow(row: Element, groupName: DetailGroup) {
  // The pitchdeck uses table cells for the fields that About and Cases animate.
  const table = row.matches("tr");
  const [first, second, countCell, statusCell] = all(row, table ? ":scope > td" : ".js-text-reveal");
  const count = table ? countCell : find(row, ".ll-add-tag.js-mono-text-reveal");
  const status = table ? statusCell : find(row, ":scope > .ll-add-tag > .js-mono-text-reveal");
  const award = groupName !== "Credits";
  const instance = [text(first), award && text(second)].filter(Boolean).join(" · ");
  return part(named(instance, "Detail Row"), row, [
    at(row)("Divider", ".js-line", "divider"),
    part(named(award ? "Organization" : "Role", "Text"), first, [], "text"),
    part(named(award ? "Award" : "Name", "Text"), second, [], "text"),
    part(named("Count", "Text"), text(count) ? count : null, [], "text"),
    part(named(text(status), "Text"), text(status) ? status : null, [], "text"),
  ]);
}

export function credits(root: Element, name: DetailGroup, label?: Element) {
  return group(named(name, "Detail List"), [
    part(named(name, "Text"), label, [], "text"),
    ...all(root, ".js-award-list-item").map((row) => detailRow(row, name)),
  ]);
}

export function caseDetail(root: Element) {
  // Credit and recognition blocks vary independently across the captures.
  const lists = all(root, ".ll-part--label").map((node) => {
    const name = text(node).toLowerCase() === "recognition" ? "Recognition" : "Credits";
    return credits(node.parentElement!, name, node);
  });
  return [
    at(root)(named("Description", "Text"), ".ll-body-rg"), ...lists, ...buttons(root),
    at(root)("Divider", ".js-line:not(.js-award-list-item *)", "divider"),
    group("Media Gallery", media(root, "video,img")),
  ];
}
