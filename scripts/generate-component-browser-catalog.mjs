import { mkdir, readFile, readdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { execFile as execFileCallback } from "node:child_process";
import { promisify } from "node:util";

const scriptDirectory = path.dirname(fileURLToPath(import.meta.url));
const projectRoot = path.resolve(scriptDirectory, "..");
const workspaceRoot = path.resolve(projectRoot, "..");
const inventoryPath = path.join(workspaceRoot, "lamalama-component-inventory.md");
const inventoryWorkbookPath = path.join(workspaceRoot, "lamalama-component-inventory.xlsx");
const sourceDirectory = path.join(projectRoot, "public", "source-pages");
const outputDirectory = path.join(projectRoot, "src", "component-browser");
const componentPattern = /data-component\s*=\s*(["'])([^"']+)\1/gi;
const execFile = promisify(execFileCallback);
const expectedInventoryCount = 204;
const workbookColumnCount = 13;
const requiredWorkbookColumns = [0, 1, 2, 3, 4, 5, 6, 9, 10, 11, 12];

const groupLabels = {
  G: "Global & Interaction",
  H: "Home",
  W: "Work Index",
  C: "Case Study",
  S: "Services Common",
  A: "About",
  T: "Contact",
  L: "Language",
  P: "Media & Layout Primitives",
};

const levelKeys = {
  "Atom / primitive": "atom",
  Molecule: "molecule",
  Organism: "organism",
};

function pascalCase(value) {
  return value
    .split(/[^a-z\d]+/i)
    .filter(Boolean)
    .map((part) => `${part[0]?.toUpperCase() ?? ""}${part.slice(1)}`)
    .join("");
}

function wrapperName(component) {
  const [group, ...parts] = component.split("/");
  const suffix = group === "blocks" ? "BlockFragment" : group === "sections" ? "SectionFragment" : "PartFragment";
  return `${pascalCase(parts.join("-"))}${suffix}`;
}

function pageLabel(file) {
  const key = file.replace(/\.html$/, "");
  if (key === "home") return "Home";
  if (key === "work") return "Work index";
  if (key === "about-us") return "About us";
  if (key === "contact") return "Contact";
  const [kind, ...parts] = key.split("--");
  const title = parts
    .join(" ")
    .split("-")
    .filter(Boolean)
    .map((part) => `${part[0]?.toUpperCase() ?? ""}${part.slice(1)}`)
    .join(" ");
  return kind === "cases" ? `Case / ${title}` : kind === "services" ? `Service / ${title}` : title || key;
}

function pageRoute(file) {
  const key = file.replace(/\.html$/, "");
  if (key === "home") return "/";
  if (key === "work" || key === "about-us" || key === "contact") return `/${key}/`;
  const [kind, ...parts] = key.split("--");
  return `/${kind}/${parts.join("/")}/`;
}

function cleanCell(value) {
  return value.replaceAll("`", "").trim();
}

function parseList(value) {
  if (!value || value === "—") return [];
  return value.split(";").map(cleanCell).filter(Boolean);
}

function parseInventory(markdown) {
  const entries = [];
  let section = "";
  for (const line of markdown.split(/\r?\n/)) {
    const heading = /^###\s+(.+)$/.exec(line);
    if (heading) section = heading[1].trim();
    if (!/^\|\s*[A-Z]\d{2}\s*\|/.test(line)) continue;
    const cells = line.split("|").slice(1, -1).map((cell) => cell.trim());
    const [id, name, level, purpose, projectClasses, utilityClasses, confidence] = cells;
    const group = id[0];
    entries.push({
      id,
      name,
      level,
      levelKey: levelKeys[level] ?? level.toLowerCase(),
      group,
      groupLabel: groupLabels[group] ?? section,
      purpose,
      interactions: "",
      observedTemplates: [],
      projectClasses: parseList(projectClasses),
      utilityClasses: parseList(utilityClasses),
      classEvidenceStatus: "",
      confidence,
      representativeUrl: "",
      notes: "",
    });
  }
  return entries;
}

function decodeXml(value) {
  return value
    .replace(/&#(\d+);/g, (_match, code) => String.fromCodePoint(Number(code)))
    .replace(/&#x([\da-f]+);/gi, (_match, code) => String.fromCodePoint(Number.parseInt(code, 16)))
    .replaceAll("&quot;", '"')
    .replaceAll("&apos;", "'")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&amp;", "&");
}

function columnIndex(cellReference) {
  const letters = /^[A-Z]+/.exec(cellReference)?.[0] ?? "A";
  return [...letters].reduce((value, letter) => value * 26 + letter.charCodeAt(0) - 64, 0) - 1;
}

async function parseWorkbookInventory() {
  let xml;
  try {
    ({ stdout: xml } = await execFile(
      "unzip",
      ["-p", inventoryWorkbookPath, "xl/worksheets/sheet2.xml"],
      { encoding: "utf8", maxBuffer: 8 * 1024 * 1024 },
    ));
  } catch (reason) {
    const detail = reason instanceof Error ? reason.message : String(reason);
    throw new Error(`Unable to read the canonical component inventory workbook: ${detail}`);
  }

  const rows = [];
  for (const rowMatch of xml.matchAll(/<x:row\b[^>]*r="(\d+)"[^>]*>([\s\S]*?)<\/x:row>/g)) {
    const rowNumber = Number(rowMatch[1]);
    if (rowNumber < 5) continue;
    const cells = Array(workbookColumnCount).fill("");
    for (const cellMatch of rowMatch[2].matchAll(/<x:c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/x:c>)/g)) {
      const reference = /\br="([A-Z]+\d+)"/.exec(cellMatch[1])?.[1];
      if (!reference) continue;
      const index = columnIndex(reference);
      if (index >= workbookColumnCount) continue;
      const raw = /<x:v>([\s\S]*?)<\/x:v>/.exec(cellMatch[2] ?? "")?.[1]
        ?? /<x:t[^>]*>([\s\S]*?)<\/x:t>/.exec(cellMatch[2] ?? "")?.[1]
        ?? "";
      cells[index] = decodeXml(raw).trim();
    }
    if (!/^[A-Z]\d{2}$/.test(cells[0])) continue;
    const missingColumns = requiredWorkbookColumns.filter((index) => !cells[index]);
    if (missingColumns.length) {
      throw new Error(
        `Workbook inventory row ${rowNumber} (${cells[0]}) is missing required metadata in column(s) ${missingColumns.map((index) => index + 1).join(", ")}`,
      );
    }
    rows.push(cells);
  }
  return rows;
}

function expandIdToken(token) {
  const match = /^([A-Z])(\d{2})(?:-([A-Z]?)(\d{2}))?$/.exec(token.trim());
  if (!match) return [];
  const [, prefix, startText, endPrefix, endText] = match;
  const start = Number(startText);
  const end = endText ? Number(endText) : start;
  const resolvedPrefix = endPrefix || prefix;
  if (resolvedPrefix !== prefix || end < start) throw new Error(`Invalid inventory range: ${token}`);
  return Array.from({ length: end - start + 1 }, (_, offset) => `${prefix}${String(start + offset).padStart(2, "0")}`);
}

function expandIds(value) {
  return value.split(",").flatMap((token) => expandIdToken(token.trim()));
}

const voidElements = new Set([
  "area",
  "base",
  "br",
  "col",
  "embed",
  "hr",
  "img",
  "input",
  "link",
  "meta",
  "param",
  "source",
  "track",
  "wbr",
]);

function escapeRegExp(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function findTagEnd(html, start) {
  let quote = "";
  for (let index = start; index < html.length; index += 1) {
    const character = html[index];
    if (quote) {
      if (character === quote) quote = "";
      continue;
    }
    if (character === '"' || character === "'") quote = character;
    else if (character === ">") return index;
  }
  return -1;
}

function extractElementAt(html, start) {
  const openEnd = findTagEnd(html, start);
  if (openEnd === -1) return null;
  const openTag = html.slice(start, openEnd + 1);
  const tagName = /^<\s*([a-z][\w:-]*)/i.exec(openTag)?.[1]?.toLowerCase();
  if (!tagName) return null;
  if (voidElements.has(tagName) || /\/\s*>$/.test(openTag)) return openTag;

  const tagPattern = new RegExp(`<\\/?\\s*${escapeRegExp(tagName)}\\b[^>]*>`, "gi");
  tagPattern.lastIndex = start;
  let depth = 0;
  let match;
  while ((match = tagPattern.exec(html))) {
    const token = match[0];
    if (/^<\s*\//.test(token)) depth -= 1;
    else if (!/\/\s*>$/.test(token)) depth += 1;
    if (depth === 0) return html.slice(start, tagPattern.lastIndex);
  }
  return null;
}

function extractSourceComponentMarkup(pageHtml, component) {
  const escaped = escapeRegExp(component);
  const pattern = new RegExp(`data-component\\s*=\\s*(["'])${escaped}\\1`, "gi");
  const fragments = [];
  let match;
  while ((match = pattern.exec(pageHtml))) {
    const start = pageHtml.lastIndexOf("<", match.index);
    if (start === -1 || pageHtml[start + 1] === "/") continue;
    const fragment = extractElementAt(pageHtml, start);
    if (fragment) fragments.push(fragment);
  }
  return fragments;
}

function searchableMarkup(markup) {
  return decodeXml(markup.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim().toLowerCase();
}

const familyCrosswalk = {
  "blocks/backdrop_theme": "G02,H01-H05,C03,S01-S09,P14",
  "blocks/case_highlighted": "H06-H20,C10-C12,S25-S27",
  "blocks/case_item": "H09-H19,W04-W05,C11,S26,P07",
  "blocks/contact_card": "G43-G47,H27,H35-H36,C13,S28,T02-T10",
  "blocks/footer": "G47,H36,W06,C13,S28,T10",
  "blocks/mobile_gallery_images": "H17-H19,C09,P01-P03",
  "blocks/process_item": "S17-S23",
  "blocks/stacking_cards": "A09-A15,P07,P10",
  "blocks/team_member_list": "A24-A28",
  "blocks/testimonial_card": "S09-S11,P07",
  "blocks/video/autoplay": "G24-G29,H05,H19,H31,A04,P02",
  "parts/buttons/button": "G10,G13-G14,G18,G20,G25,G28-G45,G49-G50,P09-P11",
  "parts/img": "H18,A26,C09,P01",
  "parts/lang_switch": "G06-G08,G17,L01-L04",
  "parts/mono_text_reveal": "G49,H02,H07,P08,P14",
  "parts/text_reveal": "H03-H04,H10,H16,S03,S06,S09-S11,S21,S23,P09",
  "parts/webgl_image": "H18,H33,A07,A26,C09,S07,S15,S26,P01",
  "parts/webgl_video": "H05,H19,H31,A04,A26,C09,S07,P02",
  "sections/awards": "A16-A18",
  "sections/contact": "T01-T17",
  "sections/gallery": "H17-H19,A07,C09,P03-P04",
  "sections/hero_extended": "H01-H05,S02-S08",
  "sections/logos": "H28-H30,S14,A19-A20,P06",
  "sections/services": "H21-H26,S01-S34",
  "sections/team": "A24-A28",
};

const demoOverrides = {
  G01: ["loader", "progress"],
  G02: ["site-shell", "complete"],
  G03: ["grid", "twelve-column"],
  G04: ["sticky-bar", "complete"],
  G05: ["sticky-bar", "wrapper"],
  G09: ["sticky-bar", "actions-label"],
  G11: ["tag", "default"],
  G12: ["menu", "open"],
  G13: ["menu-control", "trigger"],
  G14: ["menu-control", "close"],
  G15: ["menu", "navigation"],
  G16: ["menu", "social-links"],
  G18: ["pitchdeck-control", "trigger"],
  G19: ["pitchdeck", "overlay"],
  G20: ["pitchdeck-control", "close"],
  G21: ["pitchdeck", "split-media"],
  G22: ["pitchdeck", "multi-list"],
  G23: ["pitchdeck", "image-grid"],
  G24: ["video-player", "overlay"],
  G25: ["video-player", "play-pause"],
  G26: ["video-player", "elapsed"],
  G27: ["video-player", "duration"],
  G28: ["video-player", "mute"],
  G29: ["video-player", "close"],
  G30: ["brief-form", "modal"],
  G31: ["brief-form", "step-one"],
  G32: ["brief-form", "project-types"],
  G33: ["brief-form", "project-type-option"],
  G34: ["brief-form", "name-input"],
  G35: ["brief-form", "email-input"],
  G36: ["brief-form", "company-input"],
  G37: ["brief-form", "details-textarea"],
  G38: ["brief-form", "cancel-action"],
  G39: ["brief-form", "next-action"],
  G40: ["brief-form", "submit-action"],
  G41: ["brief-form", "success"],
  G42: ["brief-form", "error"],
  G48: ["responsive", "desktop-only"],
  G50: ["disclosure", "plus-minus"],
  H11: ["tag", "group"],
  H12: ["tag", "default"],
  H22: ["service-tabs", "strip"],
  H23: ["service-tabs", "button"],
  H32: ["culture-teaser", "complete"],
  H34: ["action", "culture-link"],
  H37: ["navigator", "rail"],
  H38: ["navigator", "item"],
  W01: ["work-hero", "complete"],
  W02: ["work-hero", "eyebrow"],
  W03: ["work-hero", "heading"],
  C01: ["case-intro", "shell"],
  C02: ["action", "back-to-work"],
  C04: ["tag", "group"],
  C05: ["case-intro", "description"],
  C06: ["action", "external-site"],
  C07: ["credits", "block"],
  C08: ["credits", "row"],
  S04: ["tag", "group"],
  S05: ["tag", "default"],
  S12: ["kpi", "grid"],
  S13: ["kpi", "item"],
  S16: ["process", "intro"],
  S24: ["platform", "statement"],
  S29: ["kpi", "branding"],
  S30: ["kpi", "performance"],
  S31: ["kpi", "growth"],
  S32: ["feature-pair", "ecommerce"],
  S33: ["process", "four-stage"],
  S34: ["platform", "shopify"],
  A01: ["about-hero", "complete"],
  A02: ["about-hero", "headline"],
  A03: ["pitchdeck", "preview"],
  A05: ["culture-teaser", "attributes"],
  A06: ["culture-teaser", "narrative"],
  A08: ["action", "culture-link"],
  A21: ["contact-cta", "section"],
  A22: ["navigator", "rail"],
  A23: ["navigator", "item"],
  T11: ["dna-camera", "module"],
  T12: ["dna-camera", "activate"],
  T13: ["dna-camera", "preview"],
  T14: ["dna-camera", "back"],
  T15: ["dna-camera", "settings"],
  T16: ["dna-camera", "control"],
  T17: ["dna-camera", "appearance"],
  L01: ["language", "english"],
  L02: ["language", "dutch"],
  L03: ["language", "active"],
  L04: ["language", "translated"],
  P05: ["multi-list", "columns"],
  P12: ["tag", "default"],
  P13: ["kpi", "item"],
};

const preferredSourceFilesByGroup = {
  G: ["contact.html", "home.html", "about-us.html", "work.html"],
  H: ["home.html"],
  W: ["work.html"],
  C: ["cases--moov.html"],
  S: ["services--branding.html"],
  A: ["about-us.html", "home.html"],
  T: ["contact.html"],
  P: ["home.html", "about-us.html", "services--branding.html", "cases--moov.html", "work.html", "contact.html"],
};

// The family crosswalk records runtime relationships. These overrides choose a
// concrete English specimen within that family for the browser's default view.
// `contains` is resolved to an occurrence at generation time and never emitted.
const sourceBindingOverrides = {
  G06: { sourceFile: "contact.html" },
  G07: { sourceFile: "contact.html", selector: '[data-swup-morph="lang-switch-item-nl"]' },
  G08: { sourceFile: "contact.html", selector: '[data-swup-morph="lang-switch-item-en"]' },
  G10: { sourceFile: "contact.html", contains: "start a project" },
  G13: { sourceFile: "home.html", contains: "( + ) work" },
  G14: { sourceFile: "about-us.html", contains: "view our awards" },
  G17: { sourceFile: "contact.html", selector: ".js-lang-switch-toggle" },
  G18: { sourceFile: "home.html", contains: "( + ) work" },
  G20: { sourceFile: "about-us.html", contains: "view our awards" },
  G43: { sourceFile: "contact.html", contains: "start a project" },
  G44: { sourceFile: "contact.html", contains: "schedule a call" },
  G45: { family: "sections/contact", sourceFile: "contact.html", selector: ".js-get-in-touch-label" },
  G46: { sourceFile: "contact.html" },
  G47: { family: "blocks/footer", sourceFile: "work.html" },
  G49: { sourceFile: "contact.html", contains: "start a project", selector: ".js-text" },
  G50: { sourceFile: "about-us.html", contains: "view our awards" },

  H01: { family: "sections/hero_extended", sourceFile: "home.html", occurrence: 0 },
  H02: { sourceFile: "home.html", contains: "we are lama lama" },
  H03: { sourceFile: "home.html", contains: "creative digital agency" },
  H04: { sourceFile: "home.html", contains: "we craft brands" },
  H05: { family: "sections/hero_extended", sourceFile: "home.html", occurrence: 0, selector: "video" },
  H06: { sourceFile: "home.html", occurrence: 0 },
  H07: { sourceFile: "home.html", contains: "featured work" },
  H08: { sourceFile: "home.html", occurrence: 0, selector: ".js-cases-list" },
  H09: { sourceFile: "home.html", occurrence: 0 },
  H10: { family: "blocks/case_item", sourceFile: "home.html", occurrence: 0, selector: ".ll-block--case-item-title .ll-heading-6" },
  H13: { family: "blocks/case_item", sourceFile: "home.html", occurrence: 0, selector: ".js-view-hover" },
  H14: { family: "blocks/case_item", sourceFile: "home.html", occurrence: 0, selector: 'a.js-zoom-button[href^="/cases/"]' },
  H15: { sourceFile: "home.html", occurrence: 0, selector: 'a.js-zoom-button[target="_blank"]' },
  H16: { sourceFile: "home.html", occurrence: 0, selector: ".js-description" },
  H17: { sourceFile: "home.html", occurrence: 0, selector: ".js-content-slider" },
  H18: { sourceFile: "home.html", occurrence: 0 },
  H19: { family: "blocks/case_item", sourceFile: "home.html", occurrence: 0, selector: "video" },
  H20: { sourceFile: "home.html", occurrence: 0, selector: 'a[href="/work/"]' },
  H21: { sourceFile: "home.html", occurrence: 0 },
  H24: { sourceFile: "home.html", occurrence: 0, selector: ".ll-block--service-card" },
  H25: { sourceFile: "home.html", occurrence: 0, selector: ".ll-block--service-column" },
  H26: { sourceFile: "home.html", occurrence: 0, selector: ".ll-block--service-column .mt-8 > div" },
  H27: { sourceFile: "home.html", occurrence: 0 },
  H28: { sourceFile: "home.html", occurrence: 0 },
  H29: { sourceFile: "home.html", occurrence: 0, selector: ".js-marquee-container" },
  H30: { sourceFile: "home.html", occurrence: 0, selector: ".ll-logo-item" },
  H31: { family: "blocks/backdrop_theme", sourceFile: "home.html", occurrence: 4, selector: ".js-sticky-item-showreel" },
  H33: { family: "blocks/backdrop_theme", sourceFile: "home.html", occurrence: 4, selector: "img.ll-part--webgl-image" },
  H35: { family: "blocks/footer", sourceFile: "home.html", occurrence: 0, selector: 'a[href="#form"]' },
  H36: { family: "blocks/footer", sourceFile: "home.html", occurrence: 0 },

  W04: { family: "blocks/backdrop_theme", sourceFile: "work.html", occurrence: 1, selector: ".js-cases-list" },
  W05: { sourceFile: "work.html", occurrence: 0 },
  W06: { sourceFile: "work.html", occurrence: 0 },

  C03: { family: "blocks/backdrop_theme", sourceFile: "cases--moov.html", occurrence: 0, selector: ".ll-heading-1, .ll-heading-2, .ll-text-reveal" },
  C09: { sourceFile: "cases--moov.html", occurrence: 0 },
  C10: { sourceFile: "cases--moov.html", occurrence: 0 },
  C11: { sourceFile: "cases--moov.html", occurrence: 0 },
  C12: { sourceFile: "cases--moov.html", occurrence: 0, selector: 'a[href="/work/"]' },
  C13: { sourceFile: "cases--moov.html", occurrence: 0 },

  S01: { family: "blocks/backdrop_theme", sourceFile: "services--branding.html", occurrence: 0 },
  S02: { sourceFile: "services--branding.html", occurrence: 0, selector: ".ll-part--label" },
  S03: { sourceFile: "services--branding.html", contains: "building brands people feel" },
  S06: { sourceFile: "services--branding.html", contains: "we craft brands with soul" },
  S07: { sourceFile: "services--branding.html", occurrence: 0 },
  S08: { sourceFile: "services--branding.html", occurrence: 1 },
  S09: { sourceFile: "services--branding.html", occurrence: 2 },
  S10: { family: "blocks/backdrop_theme", sourceFile: "services--branding.html", occurrence: 2, selector: ".ll-part--label" },
  S11: { family: "blocks/backdrop_theme", sourceFile: "services--branding.html", occurrence: 2, selector: ".ll-body-md" },
  S14: { sourceFile: "services--branding.html", occurrence: 0, selector: ".js-marquee-container" },
  S15: { sourceFile: "services--branding.html", occurrence: 0 },
  S17: { family: "blocks/backdrop_theme", sourceFile: "services--branding.html", occurrence: 5, selector: ".ll-block--stacking-cards" },
  S18: { sourceFile: "services--branding.html", occurrence: 0 },
  S19: { sourceFile: "services--branding.html", occurrence: 0, selector: ".ll-add-number" },
  S20: { sourceFile: "services--branding.html", occurrence: 0, selector: ".ll-part--label" },
  S21: { sourceFile: "services--branding.html", contains: "discover" },
  S22: { sourceFile: "services--branding.html", occurrence: 0, selector: ".ll-add-stackingCard" },
  S23: { family: "blocks/backdrop_theme", sourceFile: "services--branding.html", occurrence: 5, selector: "p.ll-body-rg" },
  S25: { family: "blocks/case_highlighted", sourceFile: "services--branding.html", occurrence: 0 },
  S26: { sourceFile: "services--branding.html", occurrence: 0 },
  S27: { sourceFile: "services--branding.html", occurrence: 0, selector: 'a[href="/work/"]' },
  S28: { sourceFile: "services--branding.html", occurrence: 0 },

  A04: { family: "blocks/backdrop_theme", sourceFile: "about-us.html", occurrence: 1, selector: ".js-sticky-item-showreel" },
  A07: { family: "blocks/backdrop_theme", sourceFile: "about-us.html", occurrence: 1, selector: "img.ll-part--webgl-image" },
  A09: { sourceFile: "about-us.html", occurrence: 0 },
  A10: { sourceFile: "about-us.html", occurrence: 0 },
  A11: { sourceFile: "about-us.html", occurrence: 0, selector: ".ll-part--label" },
  A12: { sourceFile: "about-us.html", occurrence: 0, selector: ".ll-heading-1" },
  A13: { sourceFile: "about-us.html", occurrence: 0, selector: ".ll-add-stackingCardDescription" },
  A14: { sourceFile: "about-us.html", occurrence: 0 },
  A15: { sourceFile: "about-us.html", occurrence: 0, selector: ".ll-heading-1", selectorOccurrence: 3 },
  A16: { sourceFile: "about-us.html", occurrence: 0 },
  A17: { sourceFile: "about-us.html", occurrence: 0, selector: ".js-content" },
  A18: { sourceFile: "about-us.html", occurrence: 0, selector: ".js-award-list-item" },
  A19: { sourceFile: "home.html", occurrence: 0 },
  A20: { sourceFile: "home.html", occurrence: 0, selector: ".js-marquee-container" },
  A24: { sourceFile: "about-us.html", occurrence: 0 },
  A25: { sourceFile: "about-us.html", occurrence: 0, selector: ".js-member-item" },
  A26: { family: "blocks/team_member_list", sourceFile: "about-us.html", occurrence: 0, selector: ".js-member-item video" },
  A27: { sourceFile: "about-us.html", occurrence: 0, selector: ".js-member-item .js-text-reveal" },
  A28: { sourceFile: "about-us.html", occurrence: 0, selector: ".js-member-item .js-role" },

  T01: { family: "sections/contact", sourceFile: "contact.html", occurrence: 0 },
  T02: { family: "sections/contact", sourceFile: "contact.html", occurrence: 0, selector: ".js-contact-description" },
  T03: { family: "sections/contact", sourceFile: "contact.html", occurrence: 0, selector: ".js-phone" },
  T04: { family: "sections/contact", sourceFile: "contact.html", occurrence: 0, selector: ".js-email" },
  T05: { family: "sections/contact", sourceFile: "contact.html", occurrence: 0, selector: ".js-buttons-container" },
  T06: { family: "sections/contact", sourceFile: "contact.html", occurrence: 0, selector: ".js-follow-us-label" },
  T07: { family: "sections/contact", sourceFile: "contact.html", occurrence: 0, selector: 'a.js-socials-link[href*="instagram"]' },
  T08: { family: "sections/contact", sourceFile: "contact.html", occurrence: 0, selector: 'a.js-socials-link[href*="linkedin"]' },
  T09: { family: "sections/contact", sourceFile: "contact.html", occurrence: 0, selector: '.js-buttons-container a[href="#form"]' },
  T10: { family: "sections/contact", sourceFile: "contact.html", occurrence: 0, selector: ".js-get-in-touch-label" },

  P01: { sourceFile: "about-us.html", occurrence: 3 },
  P02: { sourceFile: "services--branding.html", occurrence: 0 },
  P03: { sourceFile: "about-us.html", occurrence: 0 },
  P04: { sourceFile: "about-us.html", occurrence: 0 },
  P06: { sourceFile: "home.html", occurrence: 0, selector: ".js-marquee-container" },
  P07: { sourceFile: "work.html", occurrence: 0 },
  P08: { sourceFile: "home.html", contains: "we are lama lama" },
  P09: { sourceFile: "contact.html", contains: "start a project" },
  P10: { sourceFile: "about-us.html", contains: "view our awards" },
  P11: { family: "blocks/case_item", sourceFile: "work.html", occurrence: 0, selector: ".js-view-hover" },
  P14: { sourceFile: "home.html", contains: "featured work" },
};

const inventoryMarkdown = await readFile(inventoryPath, "utf8");
const markdownInventory = parseInventory(inventoryMarkdown);
const workbookRows = await parseWorkbookInventory();
if (markdownInventory.length !== expectedInventoryCount) {
  throw new Error(`Expected ${expectedInventoryCount} Markdown inventory rows, found ${markdownInventory.length}`);
}
if (workbookRows.length !== expectedInventoryCount) {
  throw new Error(`Expected ${expectedInventoryCount} workbook inventory rows, found ${workbookRows.length}`);
}
const markdownIds = markdownInventory.map((entry) => entry.id);
const workbookIds = workbookRows.map((row) => row[0]);
if (new Set(markdownIds).size !== markdownIds.length) throw new Error("Markdown inventory contains duplicate IDs");
if (new Set(workbookIds).size !== workbookIds.length) throw new Error("Workbook inventory contains duplicate IDs");
const missingWorkbookIds = markdownIds.filter((id) => !workbookIds.includes(id));
const extraWorkbookIds = workbookIds.filter((id) => !markdownIds.includes(id));
if (missingWorkbookIds.length || extraWorkbookIds.length) {
  throw new Error(
    `Workbook/Markdown inventory IDs disagree (missing: ${missingWorkbookIds.join(", ") || "none"}; extra: ${extraWorkbookIds.join(", ") || "none"})`,
  );
}
const workbookById = new Map(workbookRows.map((row) => [row[0], row]));
const inventory = markdownInventory.map((entry) => {
  const row = workbookById.get(entry.id);
  if (!row) throw new Error(`Workbook inventory is missing ${entry.id}`);
  return {
    ...entry,
    name: row[1],
    groupLabel: row[2],
    level: row[3],
    levelKey: levelKeys[row[3]] ?? row[3].toLowerCase(),
    purpose: row[4],
    interactions: row[5],
    observedTemplates: parseList(row[6]),
    projectClasses: parseList(row[7]),
    utilityClasses: parseList(row[8]),
    classEvidenceStatus: row[9],
    confidence: row[10],
    representativeUrl: row[11],
    notes: row[12],
  };
});

const files = (await readdir(sourceDirectory))
  .filter((file) => file.endsWith(".html") && file !== "nl.html" && !file.startsWith("nl--"))
  .sort((left, right) => left.localeCompare(right));
const families = new Map();
const sourceHtmlByFile = new Map();

for (const file of files) {
  const html = await readFile(path.join(sourceDirectory, file), "utf8");
  sourceHtmlByFile.set(file, html);
  const perFile = new Map();
  componentPattern.lastIndex = 0;
  let match;
  while ((match = componentPattern.exec(html))) {
    perFile.set(match[2], (perFile.get(match[2]) ?? 0) + 1);
  }
  for (const [component, count] of perFile) {
    const current = families.get(component) ?? {
      component,
      group: component.split("/")[0],
      wrapperExport: wrapperName(component),
      occurrences: 0,
      sourcePageCount: 0,
      exampleFile: `/source-pages/${file}`,
      pages: [],
    };
    current.occurrences += count;
    current.sourcePageCount += 1;
    current.pages.push({
      file,
      url: `/source-pages/${file}`,
      route: pageRoute(file),
      label: pageLabel(file),
      count,
    });
    families.set(component, current);
  }
}

const familyEntries = [...families.values()].sort((left, right) => left.component.localeCompare(right.component));
const inventoryFamilies = new Map(inventory.map((entry) => [entry.id, []]));
const familyInventoryIds = new Map(familyEntries.map((entry) => [entry.component, []]));
for (const [family, idExpression] of Object.entries(familyCrosswalk)) {
  for (const id of expandIds(idExpression)) {
    const list = inventoryFamilies.get(id);
    if (!list) throw new Error(`Crosswalk references unknown inventory ID ${id}`);
    if (!list.includes(family)) list.push(family);
    const ids = familyInventoryIds.get(family);
    if (!ids) throw new Error(`Crosswalk references unknown source family ${family}`);
    if (!ids.includes(id)) ids.push(id);
  }
}
for (const entry of familyEntries) {
  entry.inventoryIds = (familyInventoryIds.get(entry.component) ?? []).sort((left, right) => left.localeCompare(right));
}

function preferredFamilies(entry, candidateFamilies) {
  const name = entry.name.toLowerCase();
  const familyScore = (family) => {
    let score = 30;
    if (entry.levelKey === "atom" && family.startsWith("parts/")) score -= 12;
    if (entry.levelKey === "molecule" && family.startsWith("blocks/")) score -= 8;
    if (entry.levelKey === "organism" && family.startsWith("sections/")) score -= 10;
    if (/button|action|link|control|trigger|affordance/.test(name) && family === "parts/buttons/button") score -= 20;
    if (/image|portrait/.test(name) && /(?:parts\/img|webgl_image)/.test(family)) score -= 18;
    if (/video|media/.test(name) && /video/.test(family)) score -= 16;
    if (/headline|heading|title|description|copy|statement|quote|narrative/.test(name) && family === "parts/text_reveal") score -= 18;
    if (/eyebrow|label/.test(name) && family === "parts/mono_text_reveal") score -= 18;
    if (/language|locale/.test(name) && family === "parts/lang_switch") score -= 22;
    if (/card|project|work/.test(name) && family === "blocks/case_item") score -= 12;
    return score;
  };
  return [...candidateFamilies].sort((left, right) => familyScore(left) - familyScore(right));
}

function resolveSourceBinding(entry, mappedFamilies) {
  const override = sourceBindingOverrides[entry.id] ?? {};
  const family = override.family ?? mappedFamilies[0];
  if (!family) throw new Error(`Inventory entry ${entry.id} has no source family`);
  const familyEntry = families.get(family);
  if (!familyEntry) throw new Error(`Inventory entry ${entry.id} references unknown source family ${family}`);

  const familiesForBinding = [family, ...mappedFamilies.filter((candidate) => candidate !== family)];
  const preferredFiles = [
    override.sourceFile,
    ...(preferredSourceFilesByGroup[entry.group] ?? []),
  ].filter(Boolean);
  const sourcePage = preferredFiles
    .map((file) => familyEntry.pages.find((page) => page.file === file))
    .find(Boolean) ?? familyEntry.pages[0];
  if (!sourcePage) throw new Error(`Inventory entry ${entry.id} has no English source page for ${family}`);
  if (override.sourceFile && sourcePage.file !== override.sourceFile) {
    throw new Error(`Inventory entry ${entry.id} selects ${override.sourceFile}, which does not contain ${family}`);
  }

  const pageHtml = sourceHtmlByFile.get(sourcePage.file);
  if (!pageHtml) throw new Error(`Inventory entry ${entry.id} selects unavailable source page ${sourcePage.file}`);
  const fragments = extractSourceComponentMarkup(pageHtml, family);
  if (fragments.length !== sourcePage.count) {
    throw new Error(
      `Catalog count mismatch for ${family} in ${sourcePage.file}: declared ${sourcePage.count}, extracted ${fragments.length}`,
    );
  }

  let occurrence = override.occurrence ?? 0;
  if (override.contains) {
    occurrence = fragments.findIndex((fragment) => searchableMarkup(fragment).includes(override.contains.toLowerCase()));
    if (occurrence === -1) {
      throw new Error(`Inventory entry ${entry.id} could not find “${override.contains}” in ${family} on ${sourcePage.file}`);
    }
  }
  if (!Number.isInteger(occurrence) || occurrence < 0 || occurrence >= fragments.length) {
    throw new Error(`Inventory entry ${entry.id} selects invalid ${family} occurrence ${occurrence} on ${sourcePage.file}`);
  }

  const binding = {
    id: entry.id,
    type: "source",
    family,
    families: familiesForBinding,
    sourceFile: sourcePage.file,
    occurrence,
  };
  if (override.selector) {
    binding.selector = override.selector;
    binding.selectorOccurrence = override.selectorOccurrence ?? 0;
  }
  return binding;
}

const bindings = inventory.map((entry) => {
  const override = demoOverrides[entry.id];
  const mappedFamilies = preferredFamilies(entry, inventoryFamilies.get(entry.id) ?? []);
  if (override) {
    return {
      id: entry.id,
      type: "demo",
      demo: override[0],
      preset: override[1],
      families: mappedFamilies,
    };
  }
  if (!mappedFamilies.length) throw new Error(`Inventory entry ${entry.id} has no preview binding`);
  return resolveSourceBinding(entry, mappedFamilies);
});

const bindingById = new Map(bindings.map((binding) => [binding.id, binding]));
for (const entry of inventory) {
  entry.runtimeFamilies = [...(bindingById.get(entry.id)?.families ?? [])];
}

const catalog = {
  version: 1,
  inventorySource: ["lamalama-component-inventory.md", "lamalama-component-inventory.xlsx"],
  inventoryCount: inventory.length,
  sourcePageFileCount: files.length,
  familyCount: familyEntries.length,
  inventory,
  families: familyEntries,
};

await mkdir(outputDirectory, { recursive: true });
await Promise.all([
  writeFile(path.join(outputDirectory, "catalog.generated.json"), `${JSON.stringify(catalog, null, 2)}\n`),
  writeFile(path.join(outputDirectory, "bindings.generated.json"), `${JSON.stringify({ version: 1, bindings }, null, 2)}\n`),
]);

console.log(`Generated ${inventory.length} semantic specimens and ${familyEntries.length} English source families from ${files.length} pages.`);
