import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { execFileSync } from "node:child_process";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";

const vite = await createServer({
  root: fileURLToPath(new URL("../", import.meta.url)),
  configFile: false, appType: "custom", logLevel: "silent",
  server: { middlewareMode: true, hmr: false, watch: null },
});
after(() => vite.close());

const { chapters, sections, lookupSection, selection, sectionHref, sectionDestination } = await vite.ssrLoadModule("/src/component-browser/sections/catalog.ts");
const { named, partName } = await vite.ssrLoadModule("/src/component-browser/sections/parts.ts");

const { definitions, inventoryRecords, samples, split, homeFor, partHref, sectionFrame, sectionUrl, viewerHref, findSample, placeFor, validEditorTarget, locations, galleryItems } =
  await vite.ssrLoadModule("/src/component-browser/kitchen/catalog.ts");
const { locate } = await vite.ssrLoadModule("/src/component-browser/kitchen/instance.ts");
const { reference, families, shadcnUrl } = await vite.ssrLoadModule("/src/component-browser/kitchen/reference.ts");

const parameters = href => new URL(href, "http://localhost").searchParams;
const sampleKey = ({ section, phone, example, state }) =>
  [section, phone ? "phone" : "desktop", example, state].join("/");
const bySample = new Map(samples.map(sample => [sampleKey(sample), sample]));

test("part labels distinguish instances, reusable components and standalone parts", () => {
  assert.equal(partName(named("Showreel", "Mini Card")), "Showreel (Mini Card)");
  assert.equal(partName(named("Showreel", "Backdrop")), "Showreel (Backdrop)");
  assert.equal(partName(named("Next Service", "Mini Card")), "Next Service (Mini Card)");
  assert.equal(partName({ component: "Hero Statement" }), "Hero Statement");
  assert.equal(partName(named(" divider ", "Divider")), "Divider");
  assert.equal(partName(named("", "Text")), "Text");
});

test("Landing opens by default and unknown links do not silently select a different section", () => {
  assert.equal(new Set(sections.map((s) => s.id)).size, sections.length);
  assert.equal(sections[sections.findIndex((item) => item.id === "H6") + 1].id, "W1");
  assert.deepEqual(sections.filter((s) => selection(s.id).landing).map((s) => s.id), ["H1"]);
  assert.deepEqual(selection("H1").chapter.sections.map(({ id, label }) => [id, label]), [
    ["H1", "Landing"], ["H2", "Selected Work"], ["H3", "Services"],
    ["H4", "Clients"], ["H5", "Culture"], ["H6", "Page Footer"],
  ]);
  assert.equal(selection().section.id, "H1");
  assert.equal(sectionHref(selection("H1").section), "/library/sections/?section=H1");
  for (const key of ["A1", "A2", "A3", "A4", "A01", "c1", ""]) assert.equal(lookupSection(key), undefined);
  assert.equal(lookupSection("C1", "../../work"), undefined);
  assert.equal(lookupSection("H1", "ajax"), undefined);
  assert.throws(() => findSample(parameters("?section=H1&state=invalid")));
  assert.throws(() => findSample(parameters("?section=C1&slug=invalid")));
});

test("Landing keeps Bottom Rail beside the scrolling Lower Block at both sizes", () => {
  for (const phone of [false, true]) {
    const { parts } = bySample.get(sampleKey({ section: "H1", phone }));
    assert.deepEqual(parts.map(([name]) => name), [
      "Global Header", ...(phone ? [] : ["Sticky Stack"]), "Lower Block", "Bottom Rail", "Showreel (Backdrop)",
    ]);
    const [, children] = parts.find(([name]) => name === "Lower Block");
    assert.deepEqual(children.map(([name]) => name), ["Hero Statement", "Supporting Copy (Text)"]);
    const rail = definitions.get("Bottom Rail").places.find(({ sample }) =>
      sample.section === "H1" && !!sample.phone === phone);
    assert.deepEqual(rail.path, ["Bottom Rail"]);
  }
});

test("section labels distinguish the Global Header, Main Menu, Bottom Rail and Page Footer", () => {
  for (const [id, label] of Object.entries({
    G1: "Global Header", G2: "Main Menu", G3: "Bottom Rail", G4: "Showreel",
    H6: "Page Footer", W3: "Page Footer", B7: "Page Footer", S9: "Page Footer", C4: "Page Footer",
  })) {
    const { section } = selection(id);
    assert.equal(section.id, id);
    assert.equal(section.label, label, id);
  }
});

test("overlay actions stay inside the chosen preview size and preserve the case example", () => {
  for (const phone of [false, true]) {
    for (let i = 1; i <= 10; i++) {
      assert.equal(sectionDestination("#slide" + i, phone), sectionHref(selection("P" + i).section, undefined, phone));
    }
    assert.equal(sectionDestination("#brief", phone), sectionHref(selection("G2").section, undefined, phone) + "&state=brief");
    for (const { slug } of selection("C1").chapter.examples) {
      assert.equal(sectionDestination("/cases/" + slug + "/", phone), sectionHref(selection("C1").section, slug, phone));
    }
  }
  for (const path of ["#slide0", "#slide11", "/?post_type=case&p=501", "https://jackandai.com/"]) {
    assert.equal(sectionDestination(path), undefined);
  }
});

test("the menu has one section and its destinations stay in the viewer", () => {
  const { chapter } = selection("G2");
  assert.deepEqual(chapter.sections.map(({ key }) => key), ["header", "menu", "rail", "showreel"]);
  for (const [path, id] of Object.entries({
    "/": "H1", "/work/": "W1", "/about-us/": "B1", "/contact/": "T1",
    "#pitchdeck": "P1", "#showreel": "G4",
  })) assert.equal(sectionDestination(path), sectionHref(selection(id).section));
  for (const { slug } of selection("S1").chapter.examples) {
    assert.equal(sectionDestination("/services/" + slug + "/", true),
      sectionHref(selection("S1").section, slug, true));
  }
  for (const path of ["#cal", "https://lamalama.homerun.co/", "/services/missing/", "//example.com/"]) {
    assert.equal(sectionDestination(path), undefined);
  }
});

test("every canonical page contributes all its visible sections in capture order", async () => {
  const files = new Set();
  for (const { sections, route, examples } of chapters) {
    if (!route || !sections.some((s) => s.selector)) continue;
    for (const example of examples ?? [undefined]) {
      const { route: path } = selection(sections[0].id, example?.slug);
      const file = (path.slice(1, -1).replaceAll("/", "--") || "home") + ".html";
      assert.ok(!files.has(file), "Repeated capture " + file);
      files.add(file);
      const html = await readFile(new URL("../public/source-pages/" + file, import.meta.url), "utf8");
      const expected = [...html.matchAll(/ll-section--(\w+)/g)].map((match) => "." + match[0]);
      if (path !== "/contact/") {
        assert.match(html, /<footer/);
        expected.push("footer");
      }
      const actual = sections.map((s) => s.selector).filter(Boolean);
      if (path === "/") actual.unshift(".ll-section--hero_extended");
      assert.deepEqual(actual, expected, file);
      for (const section of sections) {
        const link = new URL(sectionHref(section, example?.slug, true), "http://localhost");
        assert.equal(link.searchParams.get("size"), "phone");
        const result = selection(link.searchParams.get("section"), link.searchParams.get("example"));
        assert.equal(result.section, section);
        assert.equal(result.route, path);
      }
    }
  }
  assert.equal(files.size, 45);
});

test("the pitchdeck index includes a contents view and every captured slide", async () => {
  const { pitchdeckSlidesMarkup } = await vite.ssrLoadModule("/src/data/pitchdeck-slides.ts");
  const deck = selection("P0").chapter.sections;
  assert.equal(deck[0].key, "contents");
  assert.deepEqual(deck.slice(1).map((s) => s.slide), pitchdeckSlidesMarkup.map((_, i) => i));
});

test("the kitchen sink has exactly one frame for each section, example, breakpoint and alternate state", () => {
  const expected = new Set();
  for (const phone of [false, true]) {
    for (const section of sections) {
      // Next Service is a desktop-only floating card. Each chapter's
      // default example is already stored once as the base view.
      if (phone && section.key === "next-service") continue;
      const { chapter, example } = selection(section.id);
      expected.add(sampleKey({ section: section.id, phone }));
      for (const { slug } of chapter.examples ?? []) {
        if (slug !== example.slug) expected.add(sampleKey({ section: section.id, phone, example: slug }));
      }
    }
    for (const [section, states] of Object.entries({
      G2: ["services", "brief", "message", "confirmation"], G4: ["paused"],
      T1: ["camera"],
    })) {
      for (const state of states) expected.add(sampleKey({ section, phone, state }));
    }
    if (!phone) {
      for (const section of ["H2", "W2", "S8", "C3"]) expected.add(sampleKey({ section, state: "project" }));
    }
  }
  assert.equal(bySample.size, samples.length, "duplicate frame");
  assert.deepEqual(new Set(bySample.keys()), expected);
  for (const sample of samples) {
    const frame = new URL(sectionFrame(sample), "http://localhost");
    assert.equal(frame.pathname, "/library/sections/frame/");
    assert.equal(frame.searchParams.get("section"), sample.section);
    assert.equal(frame.searchParams.get("example"), sample.example ?? null);
    assert.equal(findSample(parameters(sectionUrl(sample))), sample);
    const path = [sample.parts[0][0], ...sample.parts[0][1].slice(0, 1).map(([name]) => name)];
    const viewer = parameters(viewerHref(sample, path));
    assert.equal(viewer.get("section"), sample.section);
    assert.equal(viewer.get("state"), sample.state ?? null);
    assert.equal(viewer.get("size"), sample.phone ? "phone" : null);
    assert.equal(viewer.get("example"), sample.example ?? null);
    assert.deepEqual(viewer.getAll("part"), path);
    assert.ok(sample.parts.length, sample.section);
  }
});

test("Showreel keeps the film, its transport controls and the close action under one Video Player", () => {
  const leaf = name => [name, []];
  for (const phone of [false, true]) {
    for (const state of [undefined, "paused"]) {
      const sample = bySample.get(sampleKey({ section: "G4", phone, state }));
      const play = state === "paused" ? "Play" : "Pause";
      assert.deepEqual(sample.parts, [["Showreel (Video Player)", [
        leaf("Showreel (Video)"),
        ["Playback", [
          ["Seek (Slider)", [["Track", [], "local"], ["Fill", [], "local"]]],
          [play + " (Button)", [leaf(play + " (Text)")]],
          ["Timecode (Clock)", [["Dot", [], "local"], leaf("Time (Text)")]],
          ["Unmute (Button)", [leaf("Unmute (Text)")]],
        ], "local"],
        ["Close (Button)", [leaf("Close (Icon)")]],
      ]]], sampleKey(sample));
    }
  }
  assert.equal(definitions.get("Video Player").level, "Components");
  assert.equal(definitions.get("Video").level, "Elements");
  assert.ok(!definitions.has("Playback"));
});

test("the reference is generated from the current type definitions and live placements", () => {
  execFileSync(process.execPath, ["scripts/library-reference.mjs", "--check"], {
    cwd: fileURLToPath(new URL("../", import.meta.url)),
  });
});

test("Inventory identifies each captured part without moving it out of its interactive editor", async () => {
  const { storyForId, storyHref } = await vite.ssrLoadModule("/src/component-browser/stories.ts");
  const records = new Map(inventoryRecords.map(record => [record.id, record]));
  for (const [id, name, editor] of [
    ["sticky-language-switch-group", "Language (Switch)", "switch"],
    ["view-case-link", "View Case (Link)", "link"],
    ["cancel-action", "Cancel (Button)", "button"],
    ["work-project-card", "Jack & AI · Home (Project Row)", "project-row"],
    ["client-logo-item", "achmea (Image)", "image"],
    ["project-type-option", "Branding (Checkbox)", "choice"],
    ["video-mute-unmute-control", "Mute (Button)", "showreel"],
    ["video-elapsed-time-readout", "Elapsed Time (Text)", "showreel"],
    ["client-logo-grid-marquee", "Clients · Pitchdeck (Marquee)", "pitchdeck"],
    ["service-feature-tile-card", "Award Winning (Figure)", "features"],
  ]) {
    const story = storyForId.get(id);
    assert.equal(records.get(id)?.name, name, id);
    assert.equal(story.key, editor, id);
    assert.ok(validEditorTarget(parameters(storyHref(story, id))), id);
  }
  for (const { name, type } of inventoryRecords) {
    const { instance } = split(name);
    if (!instance) continue;
    const words = instance.toLowerCase();
    assert.ok(words !== type.toLowerCase() && !words.endsWith(" " + type.toLowerCase()), name);
  }
});

test("all inventory records use the same levels and descriptions as the editors", () => {
  for (const record of inventoryRecords) {
    const definition = definitions.get(record.type);
    if (!definition) {
      assert.ok(["Pages", "Sections", "Components"].includes(record.level), record.id);
      continue;
    }
    assert.equal(record.level, definition.level, record.id);
    assert.equal(record.purpose, definition.content, record.id);
    assert.equal(record.interactions, definition.behavior, record.id);
  }
  assert.equal(inventoryRecords.find(r => r.id === "capability-item").type, "Text");
  assert.equal(inventoryRecords.find(r => r.id === "client-logo-item").type, "Image");
  assert.equal(inventoryRecords.find(r => r.id === "awards-table").type, "Detail List");
});

test("each metric example has its own service and no unrelated detail lists", () => {
  for (const [id, slug] of [
    ["branding-outcome-metrics-variant", undefined],
    ["website-performance-metrics-variant", "websites"],
    ["marketing-growth-metrics-variant", "marketing"],
  ]) {
    const places = locations(definitions.get("Detail List"), id);
    assert.equal(places.length, 2);
    for (const { sample, path } of places) {
      assert.equal(sample.section, "S3");
      assert.equal(sample.example, slug);
      assert.deepEqual(path, ["Metrics (Detail List)"]);
    }
  }
});

test("every type has a single family, a documented level and a complete reference entry", () => {
  const assigned = new Set();
  for (const [family, types] of Object.entries(families)) {
    assert.ok(types.length, family);
    for (const type of types) {
      assert.ok(!assigned.has(type), "multiple families for " + type);
      assigned.add(type);
      assert.equal(definitions.get(type)?.family, family, type);
    }
  }
  assert.deepEqual(assigned, new Set(definitions.keys()));
  assert.deepEqual(assigned, new Set(Object.keys(reference)));
  const levels = new Set();
  for (const [type, entry] of Object.entries(reference)) {
    const definition = definitions.get(type);
    levels.add(entry.level);
    assert.equal(definition.level, entry.level, type);
    for (const key of ["appearance", "behavior", "content", "guidance", "comparison"]) {
      assert.ok(entry[key]?.trim(), type + " missing " + key);
      assert.equal(definition[key], entry[key]);
    }
    assert.ok(Array.isArray(entry.shadcn), type);
    assert.equal(new Set(entry.shadcn).size, entry.shadcn.length, type);
    for (const slug of entry.shadcn) {
      assert.match(slug, /^[a-z0-9]+(?:-[a-z0-9]+)*$/);
      assert.equal(new URL(shadcnUrl(slug)).origin, "https://ui.shadcn.com");
    }
  }
  assert.deepEqual(levels, new Set(["Components", "Elements"]));
});

test("canonical component names open the same editor from the Gallery and the inventory", () => {
  for (const [type, key, id] of [
    ["Global Header", "global-header"],
    ["Bottom Rail", "bottom-rail", "fixed-bottom-sticky-utility-bar"],
    ["Primary Navigation", "primary-navigation", "primary-navigation-link-list"],
    ["Action Group", "action-group", "contact-action-group"],
    ["Team List", "team-list", "team-roster-section"],
    ["Switch", "switch", "sticky-language-switch-group"],
    ["Multi-step Form", "multi-step-form", "multi-step-project-brief-form"],
  ]) {
    const tile = galleryItems.find(item => item.level === "Components" && item.name === type);
    assert.equal(tile?.key, key, type);
    assert.equal(parameters(tile.href).get("component"), key, type);
    assert.ok(validEditorTarget(parameters(tile.href)), type);
    // Global Header is a gallery-only specimen. The other examples are workbook entries.
    if (id) assert.equal(inventoryRecords.find(record => record.id === id)?.type, type, id);
  }
  assert.equal(parameters(homeFor("Text Area")).get("part"), "Text Area");
  for (const type of ["Header", "Utility Footer", "Navigation", "Actions", "Team", "Language Selector", "Language Switcher", "Form", "Textarea"]) {
    assert.ok(!definitions.has(type), type);
  }
  for (const key of ["header", "rail", "navigation", "button-group", "team", "language-selector", "language-switcher", "brief"]) {
    assert.ok(!validEditorTarget(parameters("?component=" + key)), key);
  }
});

test("Team names the section, Team List owns each member, and the video is a sibling", () => {
  assert.equal(selection("B5").section.label, "Team");
  for (const phone of [false, true]) {
    const { parts } = bySample.get(sampleKey({ section: "B5", phone }));
    assert.ok(parts.some(([name]) => name === "Team (Backdrop)"));
    const members = parts.find(([name]) => name === "Team List")[1];
    assert.ok(members.length > 1 && members.every(([, , kind]) => kind === "local"));
  }
});

test("a reusable type has one home and only the folded pitchdeck controls can hide all their children", () => {
  const homes = new Set();
  const slideNames = new Set(bySample.get(sampleKey({ section: "P0", phone: true })).parts
    .find(([name]) => name === "Contents (Disclosure)")[1].map(([name]) => name));
  for (const [type, definition] of definitions) {
    const href = homeFor(type);
    const params = parameters(href);
    assert.ok(params.get("component") || params.get("part") === type, type);
    assert.ok(!homes.has(href), "shared editor for unrelated types " + type);
    homes.add(href);
    assert.ok(definition.places.length, type);
    if (definition.level === "Elements") {
      assert.ok(definition.places.every(place => !place.children.length), type);
      const uses = locations(definition);
      const location = ({ sample, path }) => [sample.section, sample.example, sample.phone, ...path].join("\n");
      assert.deepEqual(new Set(uses.map(location)), new Set(definition.places.map(location)), type);
      continue;
    }
    if (["Input", "Text Area", "Divider"].includes(type)) {
      assert.ok(definition.places.every(place => !place.children.length), type);
      continue;
    }
    assert.ok(definition.places.some(place => place.children.length), type);
    for (const { sample, path, children } of definition.places) {
      if (children.length) continue;
      assert.equal(selection(sample.section).section.key, "slide", sampleKey(sample) + " " + path.join(" > "));
      if (type === "Disclosure") assert.deepEqual(path, ["Contents (Disclosure)"]);
      else {
        assert.equal(type, "Mini Card");
        assert.equal(sample.phone, true);
        assert.deepEqual(path, ["Slide Navigation", path.at(-1)]);
        assert.ok(slideNames.has(path.at(-1)));
      }
    }
  }
  assert.equal(definitions.get("Menu Bar").level, "Components");
  assert.equal(definitions.get("Button").level, "Components");
  assert.equal(definitions.get("Disclosure").level, "Components");
  assert.equal(definitions.get("Text").level, "Elements");
  const labels = locations(definitions.get("Text"));
  assert.ok(labels.some(({ sample, path }) => sample.section === "H1" &&
    path.join("/") === "Global Header/Contact (Mini Card)/Get in Touch (Text)"));
  assert.ok(labels.some(({ sample, path }) => sample.section === "G2" &&
    path.at(-1) === "Submit (Text)"));
});

test("local parts reopen their own section and state and have no editor", () => {
  const contexts = new Set();
  function visit(sample, parts, parent = []) {
    for (const [name, children, kind] of parts) {
      const path = [...parent, name];
      if (kind === "local") {
        const params = parameters(partHref(sample, path));
        assert.equal(params.get("view"), "hierarchy");
        assert.equal(findSample(params), sample);
        assert.deepEqual(params.getAll("path"), path);
        assert.ok(!params.has("part") && !params.has("component"));
        assert.deepEqual(parameters(viewerHref(sample, path)).getAll("part"), path);
        contexts.add(children.length ? "group" : "leaf");
      }
      visit(sample, children, path);
    }
  }
  for (const sample of samples) visit(sample, sample.parts);
  assert.deepEqual(contexts, new Set(["group", "leaf"]));
});

test("form controls have independent uses and preserve their field prompts", () => {
  for (const type of ["Field", "Input", "Text Area", "Progress Bar"]) {
    assert.equal(definitions.get(type).level, "Components");
  }
  const brief = findSample(parameters("?section=G2&state=brief")).parts.find(([name]) => name === "Project Brief (Multi-step Form)")[1];
  const fields = brief.filter(([name]) => split(name).type === "Field");
  assert.deepEqual(fields.map(([, children]) => children.map(([name]) => split(name).type)),
    [["Text", "Input"], ["Text", "Input"], ["Text", "Input"], ["Text", "Text Area"]]);
  assert.deepEqual(brief.find(([name]) => name === "Progress Bar")[1], [["Track", [], "local"], ["Fill", [], "local"]]);
});

test("assets and phrases keep the same element in different parents", () => {
  const elements = [...definitions.values()].filter(d => d.level === "Elements").map(d => d.type).sort();
  assert.deepEqual(elements, ["Icon", "Image", "Text", "Video"]);
  for (const type of ["Indicator", "Icon Button", "Icon Link", "Heading", "Label", "Text Field", "Avatar", "List Item", "Logo", "Service Column", "Logos", "Metric", "Metrics", "Contact", "Direct Contact", "Capabilities"]) {
    assert.equal(definitions.has(type), false, type);
  }
  for (const [id, type] of [["H1", "Text"], ["G2", "Icon"]]) {
    assert.ok(definitions.get(type).places.some(({ sample, path }) =>
      sample.section === id && path.at(-1) === "Plus / Minus (" + type + ")"));
  }
  for (const place of definitions.get("Marquee").places) {
    assert.equal(place.path.at(-1), "Clients (Marquee)");
    assert.ok(place.children.length > 0);
    assert.ok(place.children.every(([name]) => split(name).type === "Image"));
  }
  assert.deepEqual(new Set(definitions.get("Callout").places.map(p => p.path.at(-1))),
    new Set(["Services (Callout)", "Direct Contact (Callout)"]));
  for (const p of definitions.get("Callout").places) {
    assert.equal(p.children.at(-1)[0], "Telephone (Mini Card)");
    assert.equal(p.children[0][0], p.sample.section === "H3" ? "Supporting Copy (Text)" : "Headline (Text)");
  }
  for (const p of definitions.get("Detail List").places.filter(p => p.sample.section === "S3")) {
    assert.equal(p.path.at(-1), "Metrics (Detail List)");
    for (const [name, children] of p.children) {
      assert.equal(split(name).type, "Detail Row");
      assert.deepEqual(children.map(([field]) => field), ["Caption (Text)", "Value (Text)"]);
    }
  }
});

test("Language uses one Switch with the same link order as its visible controls", () => {
  const control = definitions.get("Switch");
  assert.equal(control.level, "Components");
  assert.equal(parameters(homeFor(control.type)).get("component"), "switch");
  assert.deepEqual(new Set(control.places.map(p => !!p.sample.phone)), new Set([true, false]));
  for (const { path, children } of control.places) {
    assert.equal(path.at(-1), "Language (Switch)");
    const order = ["English (Link)", "Toggle (Link)", "Dutch (Link)"];
    assert.deepEqual(children.map(([name]) => name), order);
    assert.deepEqual(children[1][1].map(([name]) => name), ["Track", "Thumb"]);
  }
});

test("one list component owns the optional label and every plain line", () => {
  assert.equal(definitions.get("List").level, "Components");
  assert.equal(parameters(homeFor("List")).get("component"), "list");
  assert.equal(definitions.get("List Group").level, "Components");
  for (const section of ["H3", "P3"]) {
    const groups = definitions.get("List Group").places.filter(p => p.sample.section === section);
    assert.equal(groups.length, 2);
    for (const { sample, children } of groups) {
      assert.deepEqual(children.map(([name]) => split(name).type), Array(3).fill(sample.phone ? "Card" : "List"));
    }
  }
  for (const { sample, path, children } of definitions.get("List").places) {
    const plain = sample.section === "S6";
    if (plain) {
      assert.equal(split(path.at(-2)).type, "Stacking Panel");
      assert.equal(path.at(-1), "Capabilities (List)");
    } else {
      assert.equal(path[0], "Capabilities (List Group)");
      assert.equal(children[0][0], split(path.at(-1)).instance + " (Text)");
      assert.equal(split(path.at(-2)).type, sample.phone ? "Card" : "List Group");
    }
    const lines = children.slice(plain ? 0 : 1);
    assert.ok(lines.length);
    for (const [name, parts] of lines) {
      assert.equal(split(name).type, "Text");
      assert.deepEqual(parts, []);
    }
  }
});

test("outlined cards share an editor, keep their actual children and preserve non-default examples", () => {
  const cards = definitions.get("Card");
  assert.equal(cards.level, "Components");
  assert.equal(parameters(homeFor("Card")).get("component"), "card");
  for (const old of ["Service Card", "Testimonial", "Disclosure Card", "Stacking Card", "Column", "Eyebrow"]) {
    assert.ok(!definitions.has(old), old);
  }
  for (const [name, id] of [["Branding", "service-detail-panel"], ["Digital", "card-websites"], ["Marketing", "card-marketing"], ["Testimonial", "quote"]]) {
    const section = id === "quote" ? "S3" : "H3";
    const instances = cards.places.filter(p => p.sample.section === section && p.path.at(-1) === name + " (Card)");
    assert.equal(instances.length, id === "quote" ? selection(section).chapter.examples.length * 2 : 1);
    for (const { sample, path, children } of instances) {
      assert.deepEqual(children.map(([child]) => child), id === "quote"
        ? ["Speaker (Image)", "Role (Text)", "Quote (Text)"]
        : [name + " (List)", name + " (Link)"]);
      const p = parameters(partHref(sample, path));
      if (sample.example) {
        assert.equal(p.get("slug"), sample.example);
        assert.equal(p.get("part"), "Card");
      } else {
        assert.equal(p.get("component"), "card");
        assert.equal(p.get("example"), id);
      }
    }
  }
  for (const { sample, children, path } of cards.places.filter(p => p.sample.section.startsWith("P"))) {
    assert.equal(sample.phone, true);
    const name = split(path.at(-1)).instance;
    assert.deepEqual(children.map(([child]) => child), sample.section === "P3"
      ? [name + " (List)"]
      : ["Eyebrow (Text)", "Headline (Text)", "Description (Text)"]);
    assert.equal(parameters(partHref(sample, path)).get("part"), "Card");
  }
});

test("floating, inline, disclosure and slide Mini Cards share one editor and expose their visible parts", () => {
  const cards = definitions.get("Mini Card");
  assert.equal(cards.level, "Components");
  assert.equal(parameters(homeFor(cards.type)).get("component"), "mini-card");
  for (const [section, name, phone, children] of [
    ["H1", "Contact", false, ["Lars (Image)", "Get in Touch (Text)"]],
    ["H1", "Showreel", false, ["Expand / Collapse (Button)", "Open Showreel (Button)"]],
    ["S2", "Next Service", false, ["Expand / Collapse (Button)", "Next Service (Link)"]],
    ["H6", "Telephone", true, ["Lars (Image)", "Phone Number (Text)"]],
    ["P0", "Welcome", false, ["Preview (Image)", "Welcome (Text)"]],
    ["P0", "What We Do", true, ["Preview (Image)", "What We Do (Text)"]],
    ["P1", "Welcome", true, []],
  ]) {
    const card = cards.places.find(({ sample, path }) => sample.section === section &&
      !!sample.phone === phone && !sample.state && path.at(-1) === name + " (Mini Card)");
    assert.ok(card, section + " " + name);
    assert.deepEqual(card.children.map(([child]) => child), children);
    assert.equal(parameters(partHref(card.sample, card.path)).get("component"), "mini-card");
  }
});

test("gallery, sidebar and live sections share a single classification", () => {
  assert.equal(new Set(galleryItems.map(item => item.href)).size, galleryItems.length);
  assert.equal(new Set(galleryItems.map(item => item.key)).size, galleryItems.length);
  for (const { type, level } of definitions.values()) {
    const item = galleryItems.find(item => item.name === type && item.level === level);
    assert.equal(item?.href, homeFor(type), type);
    assert.ok(item.story || item.place, type);
  }
  for (const section of sections) {
    const item = galleryItems.find(item => item.level === "Sections" && item.sample.section === section.id);
    assert.equal(item?.name, section.label);
    assert.equal(item?.page, selection(section.id).chapter.label);
  }
  const selected = findSample(parameters("?section=C1&slug=ajax"));
  assert.equal(selected.example, "ajax");
  assert.equal(parameters(sectionFrame(selected)).get("example"), "ajax");
  const submit = definitions.get("Text").places.find(p => p.sample.section === "G2" && p.path.at(-1) === "Submit (Text)");
  assert.equal(parameters(partHref(findSample(parameters("?section=G2")), submit.path)).get("state"), "message");
});

test("project lists retain the same media when a row opens or becomes a phone link", () => {
  for (const section of ["H2", "W2", "S8", "C3"]) {
    const first = options => bySample.get(sampleKey({ section, ...options })).parts
      .find(([name]) => split(name).type === "Project List")[1][0];
    const [name, closed] = first();
    const [openedName, opened] = first({ state: "project" });
    const [mobileName, mobile] = first({ phone: true });
    assert.equal(openedName, name, section);
    assert.equal(mobileName, name, section);
    const gallery = nodes => nodes.find(([label]) => split(label).type === "Media Gallery");
    const [preview, media] = gallery(closed);
    assert.equal(preview, "Preview (Media Gallery)");
    assert.ok(media.length, section);
    assert.deepEqual(gallery(opened), ["Expanded (Media Gallery)", media]);
    assert.deepEqual(gallery(mobile), ["Media Gallery", media]);
    assert.ok(opened.some(([name]) => name === "Summary (Text)"));
    assert.ok(mobile.some(([name]) => name === "View Case (Link)"));
  }
});

test("an explicit default slug keeps the live example and the children of the selected part", () => {
  for (const [section, slug, name] of [["C2", "moov", "Credits (Detail List)"], ["S3", "branding", "Testimonial (Card)"]]) {
    for (const phone of [false, true]) {
      const sample = findSample(parameters(sectionUrl({ section, example: slug, phone })));
      const type = split(name).type;
      const params = parameters(partHref(sample, [name]));
      assert.equal(params.get("slug"), slug);
      assert.equal(params.get("part"), type);
      assert.ok(!params.has("component") && !params.has("example"));
      const place = placeFor(params, definitions.get(type));
      assert.equal(place.sample.example, slug);
      assert.equal(!!place.sample.phone, phone);
      assert.ok(place.children.length);
      assert.deepEqual(place.children, sample.parts.find(([label]) => label === name)[1]);
    }
  }
});

test("each part opens the correct branch in its section, size, example and state", () => {
  const counts = new Map();
  function buildTree(nodes, parent) {
    const names = new Set();
    return nodes.map(([name, children, kind]) => {
      assert.ok(!names.has(name), "duplicate sibling " + parent + " > " + name);
      names.add(name);
      if (kind === "local") {
        assert.ok(!definitions.has(name), name);
        return { local: name, children: buildTree(children, parent + " > " + name) };
      }
      const { instance, type } = split(name);
      counts.set(type, (counts.get(type) ?? 0) + 1);
      return { instance, component: type, children: buildTree(children, parent + " > " + name) };
    });
  }
  // Share a single tree per sample across all of its path checks.
  const trees = new Map(samples.map(sample => [sample, buildTree(sample.parts, sampleKey(sample))]));
  assert.deepEqual(new Set(definitions.keys()), new Set(counts.keys()));
  for (const [type, definition] of definitions) {
    assert.equal(definition.places.length, counts.get(type), type);
    for (const place of definition.places) {
      const { sample, path } = place;
      const params = parameters(partHref(sample, path));
      assert.equal(params.get("section"), sample.section);
      assert.equal(params.get("size"), sample.phone ? "Mobile" : null);
      assert.equal(params.get("slug"), sample.example ?? null);
      assert.equal(params.get("state"), sample.state ?? null);
      if (sample.example) {
        assert.equal(params.get("part"), type);
        assert.ok(!params.has("component") && !params.has("example"));
      } else {
        assert.ok(params.get("part") === type || params.get("component") && params.get("example"), type);
      }
      if (params.has("component")) {
        assert.ok(validEditorTarget(params), params.toString());
        const stale = new URLSearchParams(params);
        stale.delete("path");
        stale.append("path", "Missing parent");
        for (const name of path) stale.append("path", name);
        assert.equal(validEditorTarget(stale), false);
      }
      assert.ok(placeFor(params, definition) === place, sampleKey(sample) + " > " + path.join(" > "));
      const branch = locate(trees.get(sample), params.getAll("path"));
      assert.deepEqual(branch.map(partName), path);
      assert.equal(branch.at(-1).component, type);
    }
  }
});
