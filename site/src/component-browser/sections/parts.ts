import type { Section } from "./catalog";
import { aboutContactParts } from "./about-contact";
import { overlayParts } from "./overlays";
import { projects, caseDetail } from "./projects";
export { credits, detailRow } from "./projects";
import { previewAction } from "./actions";

// A local part has a name and a target within its owner. It has no
// reusable type, so it never gets a separate story or catalog entry.
type PartName = { instance?: string; component: string; local?: never }
  | { local: string; component?: never; instance?: never };
type Name = string | PartName;

export type Part = PartName & {
  nodes: Element[];
  children: Part[];
  mode?: "background" | "layer" | "divider" | "text" | "separate" | "panel" | "strip" | "button-label" | "button-plus";
  expanded?: boolean;
  // A live control acts on the same element as a click in the specimen.
  activate?: () => void;
  disclosed?: boolean;
  current?: boolean;
  // The row's disclosure and its index branch are independent controls.
  liveOpen?: boolean;
  pressed?: boolean;
};

// A bare name is a component with no distinct instance. Keep the two
// fields separate so visual emphasis never changes the spoken name.
export function named(instance: string, component: string): PartName {
  const value = instance.trim();
  return value && value.toLowerCase() !== component.toLowerCase()
    ? { instance: value, component }
    : { component };
}
export function partName({ instance, component, local }: PartName) {
  if (local !== undefined) return local;
  return instance ? `${instance} (${component})` : component;
}

type Scope = ParentNode | null;
function visible(node: Element) {
  const box = node.getBoundingClientRect();
  return box.width > 0 && box.height > 0 && !node.closest("[hidden]");
}
export function all(scope: Scope, selector: string) {
  return scope ? Array.from(scope.querySelectorAll(selector)).filter(visible) : [];
}
export function find(scope: Scope, selector: string) {
  return all(scope, selector)[0] ?? null;
}
export function text(node?: Element | null) {
  if (!node) return "";
  const words = node.querySelectorAll(".replica-text-reveal-word");
  if (words.length) return Array.from(words, (word) => word.textContent).join(" ");
  const content = node.querySelector(".js-text-container:not(.js-animation-target)") ??
    node.querySelector(".replica-menu-row__label") ?? node;
  const clean = content.cloneNode(true) as Element;
  clean.querySelectorAll("br").forEach((br) => br.replaceWith(" "));
  return (clean.textContent ?? "").replace(/[[\]]/g, "").replace(/\(\s*\+\s*\)/g, "").trim().replace(/\s+/g, " ");
}
export function titleCase(value: string) {
  const label = value === value.toUpperCase() && /[A-Z]{4}/.test(value) ? value.toLowerCase() : value;
  return label.replace(/\b[a-z][a-z]*/g, (word, index) => {
    if (index && (/['’]/.test(label[index - 1]) || /^(a|an|the|and|or|of|to|in|for|on)$/.test(word))) return word;
    return word[0].toUpperCase() + word.slice(1);
  });
}
export function part(name: Name, node: Element | null | undefined | Element[], children: Part[] = [], mode?: Part["mode"]): Part {
  const nodes = Array.isArray(node) ? node : node && visible(node) ? [node] : [];
  const title = typeof name === "string" ? { component: name } : name;
  return { ...title, nodes, children: children.filter(hasTarget), mode };
}
export function local(name: string, node: Element | null | undefined) {
  return part({ local: name }, node);
}

// The current amount can be zero. Keep the actual fill node addressable
// through that state, without inventing a second node for a painted line.
export function barParts(track: Element | null, fill: Element | null | undefined) {
  return [local("Track", track), part({ local: "Fill" }, fill ? [fill] : [])];
}
export function progressBar(node: Element | null) {
  const track = find(node, ":scope > .opacity-20") ?? node;
  const fill = node?.querySelector(".js-progress-bar, .js-progress-line, :scope > i");
  return part("Progress Bar", node, barParts(track, fill));
}
function hasTarget(item: Part) { return item.nodes.length > 0; }
export function group(name: Name, children: Part[], mode?: Part["mode"]) {
  return part(name, children.flatMap((item) => item.nodes), children, mode);
}
export function at(root: Scope) {
  return (name: Name, selector: string, mode?: Part["mode"]) => part(name, find(root, selector), [], mode);
}
export function media(root: Scope, selector: string) {
  const items = all(root, selector);
  return items.map((item, i) => {
    const name = item.localName === "video" ? "Video" : "Image";
    return part(items.length === 1 ? name : named(String(i + 1).padStart(2, "0"), name), item);
  });
}
export function control(name: Name, node: Element | null, children: Part[] = [], mode?: Part["mode"]) {
  const item = part(name, node, children, mode);
  if (node && previewAction(node)) {
    item.activate = () => (node as HTMLElement).click();
    if (node.hasAttribute("aria-pressed")) item.pressed = node.getAttribute("aria-pressed") === "true";
  }
  return item;
}

// An icon is one visual unit even when built from bars or individual pixels.
// Only its enclosing control handles a click.
export function iconControl(name: string, node: Element | null, icon: string) {
  const glyph = find(node, ".js-icon, svg") ?? node;
  return control(named(name, node?.matches("a[href]") ? "Link" : "Button"), node, [part(named(icon, "Icon"), glyph)]);
}

// A backdrop is a placement. The clip or still is independently reusable.
export function backdrop(instance: string, node: Element | null) {
  const asset = node?.matches("video,img") ? node : find(node, "video,img");
  const kind = asset?.matches("img") ? "Image" : "Video";
  return part(named(instance, "Backdrop"), node, [part(named(instance, kind), asset, [], "background")], "background");
}

function actionName(item: Element) {
  const name = text(item);
  const labels: Record<string, string> = {
    "start a project": "Start a Project", "our pitchdeck": "Our Pitchdeck", "schedule a call": "Schedule a Call",
    "view case": "View Case", "view all work": "View All Work", "visit website": "Visit Website",
    "visit site": "Visit Site", "open project": "Open Project", "our culture": "Our Culture",
    "back to work": "Back to Work", "back to contact": "Back to Contact", "what we do": "What We Do", "about us": "About Us", "activate camera": "Activate Camera",
  };
  return labels[name.toLowerCase()] ?? name;
}

export function buttons(root: Scope, selector = ".ll-part--buttons-button") {
  return all(root, selector).map((item) => {
    const name = actionName(item);
    const type = item.matches('a[href]:not([href="#form"])') ? "Link" : "Button";
    const label = find(item, ".js-inner .js-text, .js-inner .js-mono-text-reveal");
    // Related Work prints the fixed mark inside the label. Home puts it
    // in a separate span. Expose the two pieces once in either layout.
    const inline = /\(\s*\+\s*\)\s*$/.test(label?.textContent ?? "");
    return control(named(name, type), item, [
      part(named(name, "Text"), label, [], inline ? "button-label" : undefined),
      at(item)(named("Arrow", "Icon"), ".js-inner .js-arrow"),
      inline ? part(named("Plus", "Text"), label, [], "button-plus")
        : at(item)(named("Plus", "Text"), ".js-inner .js-passed-children", "text"),
    ]);
  });
}

function menuBar(doc: Document) {
  const toggle = find(doc, ".replica-hamburger");
  const open = toggle?.getAttribute("aria-expanded") === "true";
  return part("Menu Bar", find(doc, ".replica-menu__topline"), [
    iconControl("Home", find(doc, ".replica-pixel-logo"), "Logo"),
    at(doc)(named("Section Message", "Text"), ".replica-menu__message"),
    iconControl(open ? "Close Menu" : "Menu", toggle, open ? "Close" : "Menu"),
  ], "panel");
}

export function miniCard(card: Element | null, slide?: { title: string; open: boolean }) {
  const telephone = card?.matches('[href^="tel:"]');
  const name = slide?.title ?? (telephone ? "Telephone" : "Contact");
  const child = at(card);
  // On phones a folded deck leaves only the slide markers visible.
  const item = control(named(name, "Mini Card"), card, slide?.open === false ? [] : [
    child(named(slide ? "Preview" : "Lars", "Image"), "img"),
    slide ? child(named(name, "Text"), ":scope > span", "text")
      : child(named(telephone ? "Phone Number" : "Get in Touch", "Text"), ".replica-contact-card__label, .js-contact-card-reveal"),
  ], slide ? undefined : "panel");
  if (slide) item.current = card?.getAttribute("aria-current") === "true";
  return item;
}

export function inlineMiniCard(root: Scope) {
  return miniCard(find(root, ".ll-block--contact-card"));
}

function globalHeader(doc: Document) {
  // The menu and contact link share the header. The stack begins below it.
  return group("Global Header", [menuBar(doc), miniCard(find(doc, ".replica-contact-card"))], "separate");
}

function pitchdeckPreview(button: Element) {
  // The capture paints back to front. List the visible cover first.
  const slides: Record<string, string> = {
    image_grid: "Who We Are", multi_list: "What We Do", splitted: "Our Vibe",
  };
  const layers = all(button, ".js-image").reverse().map((layer, index) => {
    const key = layer.querySelector("img")?.alt ?? "";
    return part(named(slides[key] ?? String(index + 1).padStart(2, "0"), "Image"), layer);
  });
  return group(named("Preview", "Thumbnail Stack"), layers);
}

function disclosureMiniCard(box: Element) {
  const toggle = find(box, ".js-title-toggle");
  // The wrapper measures zero on the first frame of an opening transition.
  // Its button and media still identify the card and keep their own sizes.
  const content = box.querySelector(".js-children-container");
  const title = find(toggle, ":scope > :first-child");
  // Two captures spell the Awwwards title differently. Both use the same player.
  const talk = /aw+ards? talk/i.test(text(title));
  const camera = box.matches(".js-sticky-video-room");
  const settings = box.matches(".js-settings-container");
  const pitchdeck = content?.querySelector(".js-open-pitchdeck-sticky");
  const service = !!content?.querySelector('a[href*="/services/"]');
  const name = settings ? "Grid Settings" : camera ? "Camera" : pitchdeck ? "Pitchdeck"
    : service ? "Next Service" : talk ? "Awwwards Talk" : "Showreel";
  const caption = camera ? "Join in Our DNA" : talk ? "Our Awwwards Talk" : name === "Showreel" ? "This Is Us" : name;
  const trigger = control(named("Expand / Collapse", "Button"), toggle, [
    part(named(caption, "Text"), title, [], "text"),
    at(toggle)(named("Plus / Minus", "Text"), ":scope > :last-child"),
  ]);
  const preview = pitchdeck
    ? pitchdeckPreview(pitchdeck)
    : at(content)(named("Preview", "Video"), "video");
  const slider = content?.querySelector<HTMLElement>(".js-grid-size-slider");
  const track = slider?.parentElement ?? null;
  const size = part(named("Grid Size", "Slider"), track, [
    local("Track", find(track, ":scope > div:first-child")),
    local("Thumb", find(track, ".js-slider-thumb > div")),
  ]);
  const themeButton = (name: string) => {
    const button = find(content, ".js-" + name.toLowerCase());
    return control(named(name, "Button"), button, [part(named(name, "Text"), button, [], "text")]);
  };
  if (slider) size.activate = () => slider.focus();
  const body = settings
    ? [size, group(named("Appearance", "Toggle Group"), [themeButton("Dark"), themeButton("Light")], "panel")]
    : camera ? [preview, ...buttons(content)]
    : [control(service ? named(name, "Link") : named("Open " + name, "Button"),
      find(content, ":scope > button, :scope > a"), [preview], "panel")];
  const visibleParts = box.matches('[data-replica-collapsed="true"]') ? [trigger] : [trigger, ...body];
  return part(named(name, "Mini Card"), box, visibleParts, "panel");
}

function stickyStack(doc: Document) {
  // Contact keeps its camera and settings inside the section. On the other
  // pages the replica moves cards into the stack as their sections arrive.
  const boxes = all(doc, ".replica-source-sticky-stack > .js-sticky-item, .js-sticky-video-room, .js-settings-container")
    .filter((box) => !box.matches('[data-replica-camera-active="true"] .js-sticky-video-room'))
    .filter((box) => !box.matches(".js-settings-container") || doc.defaultView!.getComputedStyle(box).opacity !== "0");
  return group("Sticky Stack", boxes.map(disclosureMiniCard), "panel");
}

function socialName(link: Element) {
  const name = text(link);
  if (name.toLowerCase() === "instagram") return "Instagram";
  if (name.toLowerCase() === "linkedin") return "LinkedIn";
  return name;
}

// The footer uses the shared shell. Mobile Contact renders the same group
// inline, with a bracketed prompt and the original label-button markup.
export function socialLinks(root: Scope) {
  const prompt = at(root)(named("Follow Us", "Text"), ".replica-bottom-rail__follow, .js-follow-us-label", "text");
  const links = all(root, ".js-socials-link, .replica-bottom-rail__inner > a");
  return group(named("Social Links", "Link Group"), [
    prompt,
    ...links.map((link) => {
      const contents = find(link, ".replica-shell-label-contents, :scope > div");
      const name = socialName(link);
      return part(named(name, "Link"), contents, [
        at(contents)(named(name, "Text"), ":scope > :first-child"), at(contents)(named("Plus", "Icon"), ".js-plus"),
      ]);
    }),
  ]);
}

export function languageSwitch(root: Scope) {
  const control = find(root, ".ll-part--lang-switch");
  // Read the stable label instead of the temporary animated characters.
  const children = all(control, ".js-first-label, .js-lang-switch-toggle, .js-second-label").map((node) => {
    if (node.matches(".js-lang-switch-toggle")) return part(named("Toggle", "Link"), node, [
      local("Track", find(node, ":scope > :first-child:not(:only-child)") ?? node),
      local("Thumb", find(node, ":scope > :last-child")),
    ]);
    const code = text(node).toLowerCase();
    const option = code === "en" ? "English" : code === "nl" ? "Dutch" : code.toUpperCase();
    return part(named(option, "Link"), node, [part(named(code.toUpperCase(), "Text"), node, [], "text")]);
  });
  // The wrapper fills the last grid column or an entire mobile footer row.
  // Measure the visible labels and toggle, just as we do for each option.
  return group(named("Language", "Switch"), children);
}

function bottomRail(doc: Document) {
  const root = find(doc, ".replica-bottom-rail.is-visible");
  const inner = find(root, ".replica-bottom-rail__inner");
  const p = at(inner);
  const clock = find(inner, ".replica-bottom-rail__clock");
  return part("Bottom Rail", root, [
    part("Divider", inner, [], "divider"),
    p(named("Team Size", "Text"), ":scope > span:first-child", "text"),
    p(named("Location", "Text"), ":scope > span:nth-child(2)", "text"),
    part(named("Local Time", "Clock"), clock, [
      local("Dot", find(clock, ".replica-bottom-rail__clock-dot")),
      part(named("Time", "Text"), all(clock, ".replica-bottom-rail__clock-part").slice(1, -1)),
    ], "text"),
    socialLinks(inner), languageSwitch(inner),
  ]);
}

function heroStatement(root: Scope) {
  const p = at(root);
  const headline = p(named("Headline", "Text"), "h1");
  const eyebrow = p(named("Eyebrow", "Text"), ".ll-part--label", "text");
  // A case title stands alone.
  return hasTarget(eyebrow) ? group("Hero Statement", [eyebrow, headline]) : headline;
}

function landing(doc: Document) {
  const hero = find(doc, ".ll-section--hero_extended");
  const p = at(hero);
  const lower = group({ local: "Lower Block" }, [
    expanded(heroStatement(hero)), p(named("Supporting Copy", "Text"), "p"),
  ]);
  return [
    expanded(globalHeader(doc)), expanded(stickyStack(doc)), expanded(lower), bottomRail(doc),
    backdrop("Showreel", find(hero, ".js-backdrop-video-item")),
  ];
}

export function tags(root: Scope, label = "Categories") {
  return group({ local: label }, all(root, ".ll-part--tag-item").map((item) => {
    const name = text(item);
    return part(named(name, "Tag"), item, [part(named(name, "Text"), item, [], "text")]);
  }));
}

function footer(root: Element) {
  const p = at(root);
  return [
    group(named("Direct Contact", "Callout"), [p(named("Headline", "Text"), "h2"), inlineMiniCard(root)]),
    group("Project Enquiry", [p(named("Get in Touch", "Text"), ".ll-part--label", "text"), p(named("Supporting Copy", "Text"), "p"), group("Action Group", buttons(root))]),
    languageSwitch(root),
  ];
}

function outlinedCard(instance: string, node: Element | null, children: Part[]) {
  return part(named(instance, "Card"), node, children);
}

// A phone card adds its own border and sometimes a link. Keep that
// enclosure out of the list's spotlight when both share the same wrapper.
export function textList(name: string, lines: Element[], label?: Element | null, container?: Element) {
  const children = [
    ...(label ? [part(named(name, "Text"), label, [], "text")] : []),
    ...lines.map(line => part(named(label ? titleCase(text(line)) : text(line), "Text"), line, [], "text")),
  ];
  const list = named(name, "List");
  return container ? part(list, container, children) : group(list, children);
}

export function capabilityLists(lists: Part[]) {
  return group(named("Capabilities", "List Group"), lists);
}

function services(root: Element) {
  const p = at(root);
  return [
    p(named("Headline", "Text"), "h2"),
    group(named("Services", "Link Group"), buttons(root, ".ll-part--buttons-button:not(.ll-block--service-card *)")),
    p(named("Supporting Copy", "Text"), ".ll-heading-4"),
    group(named("Services", "Callout"), [p(named("Supporting Copy", "Text"), ".ll-body-rg"), inlineMiniCard(root)]),
    capabilityLists(all(root, ".ll-block--service-column").map((column) => {
      const title = find(column, ".ll-part--label");
      const name = text(title);
      const card = column.closest(".ll-block--service-card");
      const list = textList(name, all(column, ".ll-body-md > div"), title, column);
      return card ? outlinedCard(name, card, [list, ...buttons(card)]) : list;
    })),
    progressBar(find(root, ".js-pagination")),
    backdrop("Services", find(root, ".js-backdrop-video-item")),
  ];
}

export function clientMarquee(root: Scope) {
  const seen = new Set<string>();
  const items = all(root, ".ll-logo-item").filter((item) => {
    const src = item.getAttribute("src");
    if (!src || seen.has(src)) return false;
    seen.add(src);
    return true;
  });
  // The marquee repeats its content to fill the track. Its first copy can
  // be entirely outside the viewport, so measure the track for the group.
  return part(named("Clients", "Marquee"), find(root, ".js-marquee-container"), items.map((item, index) => {
    const client = item.getAttribute("alt")?.trim();
    return part(named(client || String(index + 1).padStart(2, "0"), "Image"), item);
  }));
}

export function cards(root: Element) {
  const cards = all(root, ".js-stacking-card");
  return [at(root)(named("Supporting Copy", "Text"), ".ll-body-lg"), ...cards.map((card, i) => {
    const p = at(card);
    const title = find(card, ".ll-heading-1");
    const name = titleCase(text(title));
    return part(named(name || "Step " + (i + 1), "Stacking Panel"), card, [
      progressBar(find(card, ":scope > div:first-child:has(.js-progress-bar)")),
      p(named("Step", "Text"), ".ll-add-number", "text"),
      p(named("Eyebrow", "Text"), ".ll-part--label", "text"), part(named("Headline", "Text"), title, [], "text"),
      p(named("Description", "Text"), "p"),
      textList("Capabilities", all(card, ".ll-add-stackingCard .js-text-reveal")),
    ]);
  })];
}

function pageParts(root: Element, section: Section) {
  const p = at(root);
  switch (section.key) {
    case "hero": return [heroStatement(root), tags(root, section.id === "S1" ? "Attributes" : "Categories"), p("Divider", ".js-line"),
      p(named("Subheading", "Text"), ".ll-heading-2"), p(named("Supporting Copy", "Text"), ".ll-body-lg"), ...buttons(root),
      p(named("Introduction", "Video"), ".ll-part--webgl-video"), backdrop("Showreel", find(root, ".js-backdrop-video-item"))];
    case "work":
    case "project-list": return projects(root, section);
    case "footer": return footer(root);
    case "services": return services(root);
    case "clients": {
      const title = find(root, ".ll-part--label");
      const name = text(title).length > 40 ? "Clients" : titleCase(text(title));
      return [part(named(name, "Text"), title, [], "text"), p("Divider", ".js-line", "divider"), clientMarquee(root)];
    }
    case "culture": return [group(named("Photographs", "Media Gallery"), media(root, "img"), "separate"),
      p(named("Location", "Text"), ".ll-add-tag", "text"), p(named("Headline", "Text"), ".ll-heading-3"), ...buttons(root)];
    case "process": return cards(root);
    case "about-intro":
    case "values":
    case "awards":
    case "team-list":
    case "culture-gallery":
    case "contact-section": return aboutContactParts(root, section);
    case "benefits": {
      const quote = find(root, ".ll-block--testimonial-card");
      return [p(named("Supporting Copy", "Text"), ".ll-body-rg"), outlinedCard("Testimonial", quote, [
        at(quote)(named("Speaker", "Image"), "img"), at(quote)(named("Role", "Text"), ".ll-part--label", "text"),
        at(quote)(named("Quote", "Text"), ".ll-body-md"),
      ]), group(named("Metrics", "Detail List"), all(root, ".ll-body-md:has(.js-text-reveal)").map((item) => {
        const caption = find(item, ".js-text-reveal");
        return part(named(text(caption), "Detail Row"), item, [
          part(named("Caption", "Text"), caption, [], "text"),
          at(item)(named("Value", "Text"), ".ll-add-tag", "text"),
        ]);
      }))];
    }
    case "features":
    case "platforms": return [
      p(named("Headline", "Text"), ".ll-heading-2"), p(named("Supporting Copy", "Text"), ".ll-body-md"),
      ...buttons(root), ...media(root, "img,video").map((asset) => {
        const caption = find(asset.nodes[0].parentElement?.parentElement ?? null, ":scope > .ll-add-tag");
        if (!caption) return asset;
        const name = titleCase(text(caption));
        return group(named(name, "Figure"), [asset, part(named(name, "Text"), caption, [], "text")]);
      }),
    ];
    case "case-detail": return caseDetail(root);
    default: return [];
  }
}

export function expanded(item: Part) {
  item.expanded = true;
  return item;
}

function multiStepForm(brief: Element) {
  const actions = expanded(group("Action Group", buttons(brief)));
  if (brief.matches(".replica-brief--message")) {
    return expanded(part(named("Project Brief", "Multi-step Form"), brief, [
      local("Success Dot", find(brief, ".replica-brief__status")),
      at(brief)(named("Thank You", "Text"), "p:first-child"),
      at(brief)(named("Supporting Copy", "Text"), "p + p"), actions,
    ], "panel"));
  }
  const fields = all(brief, ".replica-brief__field").map((field, i) => {
    const input = field.querySelector<HTMLInputElement | HTMLTextAreaElement>("input, textarea");
    const type = input?.type === "checkbox" ? "Checkbox Group" : "Field";
    const name = ["Project Type", "Name", "Email", "Company", "Message"][i];
    const prompt = find(field, ".replica-brief__label");
    const row = part(named(name, type), field, [
      part(named(text(prompt), "Text"), prompt, [], "text"),
      ...all(field, ".replica-brief__choices label").map((option) => {
        const label = text(option);
        return control(named(label, "Checkbox"), option, [at(option)(named(label, "Text"), "span", "text")]);
      }),
      at(field)("Input", "input:not([type=checkbox])"),
      at(field)("Text Area", "textarea"),
      at(field)(named("Error", "Text"), "small", "text"),
    ]);
    row.current = field.matches(".is-active");
    if (input) row.activate = () => input.focus();
    return row;
  });
  return expanded(part(named("Project Brief", "Multi-step Form"), brief, [
    progressBar(find(brief, ".replica-brief__progress")), ...fields, actions,
  ], "panel"));
}

function mainMenu(doc: Document, menu: Element) {
  const top = globalHeader(doc);
  const brief = find(menu, ".replica-brief");
  if (brief) return [top, multiStepForm(brief)];
  const contents = (item: Element) => {
    const p = at(item);
    return [
      p(named("Pixel Mark", "Icon"), ".replica-pixel-glyph"),
      p(named("Bullet", "Icon"), ".replica-menu-child-dot"),
      p(named(actionName(item), "Text"), ".replica-menu-row__label", "text"),
      p(named("Arrow", "Icon"), ".replica-external-glyph"),
      p(named("Plus / Minus", "Icon"), ".replica-service-toggle"),
    ];
  };
  const link = (item: Element) => control(named(actionName(item), "Link"), item, contents(item));
  const links = all(menu, ".replica-menu-row:not(.is-child)").map((item) => {
    if (!item.matches("button")) return link(item);
    const open = item.getAttribute("aria-expanded") === "true";
    const services = open ? all(item.parentElement, ".is-child").map(link) : [];
    const disclosure = control(named(actionName(item), "Disclosure"), item, [...contents(item), ...services]);
    disclosure.disclosed = open;
    return disclosure;
  });
  const reel = find(doc, ".replica-mobile-reel.is-visible");
  return [top, expanded(group("Primary Navigation", links)), expanded(group("Action Group", buttons(menu))),
    control(named("Open Showreel", "Button"), reel, [
      at(reel)(named("Preview", "Video"), "video"), at(reel)(named("This Is Us", "Text"), ":scope > span:last-child"),
    ])];
}

function shared(doc: Document, key: string) {
  if (key === "rail") return bottomRail(doc).children;
  if (key === "header" || key === "menu") {
    const items = globalHeader(doc).children;
    if (key === "menu" && items.length) items[0].expanded = true;
    return items;
  }
  return [];
}

// Resolve the actual nodes in the specimen, including repeated rows, responsive
// alternatives, and controls the replica moves to its floating stack on mount.
export function collectParts(doc: Document, section: Section): Part[] {
  const menu = find(doc, ".replica-menu.is-open");
  if (menu) return mainMenu(doc, menu).filter(hasTarget);
  if (section.selector) {
    const root = doc.querySelector(section.selector);
    if (!root) return [];
    const parts = pageParts(root, section);
    const stack = stickyStack(doc);
    if (section.key === "next-service") stack.expanded = true;
    if (["hero", "footer", "contact-section", "next-service"].includes(section.key)) {
      return [globalHeader(doc), stack, ...parts, bottomRail(doc)].filter(hasTarget);
    }
    return [...parts, stack].filter(hasTarget);
  }
  if (["slide", "contents", "showreel"].includes(section.key)) return overlayParts(doc, section).filter(hasTarget);
  if (section.id.startsWith("G")) return shared(doc, section.key).filter(hasTarget);
  return landing(doc).filter(hasTarget);
}
