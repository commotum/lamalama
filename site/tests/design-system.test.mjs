import assert from "node:assert/strict";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";
import { readFile } from "node:fs/promises";
import { createServer } from "vite";

const vite = await createServer({
  root: fileURLToPath(new URL("../", import.meta.url)),
  configFile: false, appType: "custom", logLevel: "silent",
  server: { middlewareMode: true, hmr: false, watch: null },
});
after(() => vite.close());

const load = (file) => vite.ssrLoadModule("/src/component-browser/" + file + ".ts");
const { inventoryEntries, previewBindings, getSourceFamily, getPreviewBinding, galleryExamples } = await load("catalog");
const { embedCode, reactCode } = await load("snippets");
const { stories, storyForId, storyHref, matchesStory } = await load("stories");
const { demoControls, parseArgs, readValues, toggle, text, choice, range } = await load("controls");
const { stylesFor, styleCount, styleOf } = await load("kitchen/styles");
const { palette, typeScale, tokenCSS, tokenReference } = await load("tokens");

test("every inventory record appears once and has a stable gallery link", () => {
  const ids = stories.flatMap((story) => story.examples.map((item) => item.id));
  assert.deepEqual(ids.sort(), [...galleryExamples.keys()].sort());
  for (const id of ids) assert.ok(getPreviewBinding(id), id);
  assert.equal(new Set(stories.map((story) => story.key)).size, stories.length);
  for (const { id } of inventoryEntries) {
    const story = storyForId.get(id);
    const href = new URL(storyHref(story, id), "http://localhost");
    assert.equal(href.searchParams.get("component"), story.key);
    assert.equal(href.searchParams.get("example") || story.examples[0].id, id);
    assert.ok(matchesStory(story, id.toLowerCase()));
  }
});

test("example menus distinguish placements and preserve project names", async () => {
  const { sourcePageLabel } = await load("specimens");
  for (const { key, examples } of stories) {
    assert.equal(new Set(examples.map(item => item.name)).size, examples.length, key);
  }
  const name = id => storyForId.get(id).examples.find(item => item.id === id).name;
  assert.equal(name("page-cases--jack-and-ai"), "Jack & AI");
  assert.equal(name("page-services--ecommerce"), "E-commerce");
  assert.equal(sourcePageLabel("cases--jack-and-ai.html"), "Case · Jack & AI");
  assert.equal(name("menu-button"), "Menu");
  assert.equal(storyForId.get("multi-step-project-brief-form").name, "Multi-step Form");
});

test("one visual style owns each placement in a grouped story", () => {
  for (const story of stories) {
    const group = stylesFor(story);
    assert.equal(styleCount(story), group?.length);
    if (!group) continue;
    assert.ok(group.length, story.key);
    assert.equal(new Set(group.map(style => style.name)).size, group.length, story.key);
    assert.deepEqual(group.flatMap(style => style.ids).sort(), story.examples.map(item => item.id).sort(), story.key);
    for (const style of group) {
      assert.ok(style.name.trim() && style.ids.length);
      assert.ok(matchesStory(story, style.name));
      for (const id of style.ids) {
        assert.equal(storyForId.get(id), story, id);
        assert.equal(styleOf(story, id), style, id);
      }
    }
  }
  const button = storyForId.get("start-a-project-cta");
  assert.deepEqual(stylesFor(button).map(style => style.ids[0]), ["start-a-project-cta", "service-footer-contact-cta", "next-step-action", "cancel-action", "filter", "animated-layered-text-link-button", "menu-button"]);
  for (const [a, b] of [["next-step-action", "form-submit-get-in-touch-action"], ["cancel-action", "pitchdeck-trigger"], ["start-a-project-cta", "get-in-touch-cta"], ["start-a-project-cta", "animated-four-layer-button-link-label"],
    ["project-tag-chip", "sticky-tag-chip-item"], ["schedule-a-call-cta", "external-project-site-link"], ["phone-link", "email-link"], ["name-input", "email-input"]]) {
    const story = storyForId.get(a);
    assert.ok(styleOf(story, a), a);
    assert.equal(styleOf(story, a), styleOf(story, b), a + " and " + b);
  }
});

test("shared editors group examples by their roles and styles", async () => {
  const { childrenOf, parentsOf } = await load("composition");
  const card = storyForId.get("navigation");
  assert.deepEqual(stylesFor(card).map(s => s.name), ["Floating", "Inline", "Slide", "Disclosure"]);
  for (const [key, ids] of Object.entries({
    "mini-card": ["navigation", "telephone", "contact-person-phone-chip", "call-us-contact-teaser", "section-thumbnail-item", "in-page-section-thumbnail-nav-item", "about-pitchdeck-preview", "next-service-control", "hero-reel", "awwwards-talk-video", "service-deck", "awards-talk-media-module"],
    card: ["service-detail-panel", "card-websites", "card-marketing", "quote"],
    image: ["client-logo-item", "portrait-image", "speaker-image", "responsive-image"],
    text: ["capability-item", "process-capability-text", "hero-headline", "hero-eyebrow-label", "service-label", "staff-role-label"],
    list: ["process-capability-list", "service-capability-list", "list-websites", "list-marketing"],
    callout: ["footer-callout", "services-callout"],
    "detail-list": ["credits-block", "awards-table", "kpi-statistics-grid"],
    field: ["name-input", "project-details-textarea"],
    "stacking-panel": ["core-value-card", "process-step"], "detail-row": ["award-row", "credit-row"],
  })) {
    for (const id of ids) assert.equal(storyForId.get(id).key, key, id);
  }
  const list = storyForId.get("process-capability-list");
  assert.deepEqual(stylesFor(list).map(s => s.name), ["Plain", "Titled"]);
  assert.deepEqual(childrenOf(list, "process-capability-list").map(item => item.key), ["text"]);
  assert.deepEqual(childrenOf(card, "navigation").map(p => p.key), ["image", "text"]);
  assert.deepEqual(childrenOf(card, "section-thumbnail-item").map(p => p.key), ["image", "text"]);
  assert.equal(parentsOf("section-thumbnail-item")[0].example, "in-page-section-thumbnail-rail");
  assert.equal(parentsOf("in-page-section-thumbnail-nav-item")[0].example, "embedded-about-section-navigator");
  assert.deepEqual(stylesFor(storyForId.get("service-detail-panel")), [
    { name: "Outlined", ids: ["service-detail-panel", "card-websites", "card-marketing", "quote"] },
  ]);

});

test("actions and destinations keep separate roles even when their arrows match", async () => {
  const { byKey, childrenOf, parentsOf } = await load("composition");
  const actions = byKey.get("action-group");
  for (const example of ["actions", "contact-action-group", "menu-actions"]) {
    const parts = childrenOf(actions, example);
    assert.deepEqual(parts.map(p => p.key).sort(), ["button", "link"]);
    for (const part of parts) {
      const params = new URL(storyHref(byKey.get(part.key), part.example), "http://localhost").searchParams;
      assert.equal(params.get("component"), part.key);
      assert.equal(parentsOf(part.example, example)[0].example, example);
    }
  }
  for (const id of ["schedule-a-call-cta", "view-case-link", "external-project-site-link", "external-project-site-cta", "our-culture-link", "service-link"]) {
    const story = storyForId.get(id);
    assert.equal(story.key, "link", id);
    assert.equal(new URL(storyHref(story, id), "http://localhost").searchParams.get("component"), "link");
  }
  const roles = id => childrenOf(storyForId.get(id), id).map(part => part.role);
  for (const id of ["pitchdeck-trigger", "cancel-action", "next-step-action", "form-submit-get-in-touch-action", "filter"]) assert.deepEqual(roles(id), ["Label"], id);
  for (const id of ["start-a-project-cta", "schedule-a-call-cta", "external-project-site-link", "service-footer-contact-cta"]) assert.deepEqual(roles(id), ["Label", "Arrow"], id);
  assert.equal(storyForId.get("start-a-project-cta").key, "button");
  assert.deepEqual(roles("back-to-work-control"), ["Arrow", "Label"]);
  assert.equal(childrenOf(byKey.get("link"), "view-more-work-link")[1].key, "text");
  assert.equal(childrenOf(byKey.get("link"), "social")[1].key, "icon");
});

test("example code uses real exported wrappers and valid captured occurrences", async () => {
  const { extractSourceComponentMarkup } = await vite.ssrLoadModule("/src/replica-kit/fragment-markup.ts");
  const wrappers = await readFile(new URL("../src/replica-kit/catalog.generated.tsx", import.meta.url), "utf8");
  const pages = new Map();
  for (const binding of previewBindings) {
    const snippet = reactCode(binding, "dark");
    if (binding.type !== "source") {
      assert.equal(snippet, "");
      continue;
    }
    const { family, sourceFile, occurrence } = binding;
    const wrapper = getSourceFamily(family).wrapperExport;
    assert.ok(wrappers.includes(`export function ${wrapper}(`));
    assert.ok(snippet.includes(`<${wrapper} html={html} theme="dark" />`));
    assert.ok(snippet.includes(`)[${occurrence}]`));
    if (!pages.has(sourceFile)) {
      pages.set(sourceFile, await readFile(new URL(`../public/source-pages/${sourceFile}`, import.meta.url), "utf8"));
    }
    assert.ok(extractSourceComponentMarkup(pages.get(sourceFile), family)[occurrence], binding.id);
  }
  const embed = embedCode("/library/preview/?view=inventory&id=start-a-project-cta&theme=dark", 'Button "A" <test>', [0, 0]);
  assert.ok(embed.includes('src="/library/preview/?view=inventory&amp;id=start-a-project-cta&amp;theme=dark"'));
  assert.ok(embed.includes('title="Button &quot;A&quot; &lt;test&gt;"'));
  assert.ok(embed.includes("width: 100%"));
});

test("demo presets produce valid, unique controls in isolation and context", () => {
  for (const binding of previewBindings.filter((item) => item.type === "demo")) {
    for (const isolated of [true, false]) {
      const schema = demoControls(binding.demo, binding.preset, isolated);
      assert.ok(schema.length, binding.id);
      const defaults = readValues(schema, {});
      assert.equal(Object.keys(defaults).length, schema.length, binding.id);
      for (const field of schema) {
        assert.equal(defaults[field.key], field.initial);
        if (field.type === "select") assert.ok(field.options.includes(field.initial));
        if (field.type === "range") assert.ok(field.initial >= field.min && field.initial <= field.max);
      }
    }
  }
});

test("shared settings accept only declared controls and safe bounded values", () => {
  const schema = [
    toggle("enabled", "Enabled", false), choice("style", "Style", ["Solid", "Outline"]),
    range("scale", "Scale", 100, 50, 200), text("label", "Label", "Hello"),
  ];
  for (const bad of [null, "", "null", "{", "[]", "3", '"text"', " ".repeat(25000)]) assert.deepEqual(parseArgs(bad), {});
  const args = parseArgs('{"enabled":"yes","style":"Unknown","scale":-8,"label":{},"selector":"html","html":"<b>"}');
  assert.deepEqual(readValues(schema, args), { enabled: false, style: "Solid", scale: 50, label: "Hello" });
  assert.deepEqual(readValues(schema, { label: "a".repeat(200), scale: 999, style: "Outline", enabled: true }),
    { enabled: true, style: "Outline", scale: 200, label: "a".repeat(160) });
});

test("the palette and type scale refer to the captured source stylesheet", async () => {
  const source = await readFile(new URL("../app/source.css", import.meta.url), "utf8");
  for (const key of Object.keys(palette)) assert.ok(source.includes("--" + key + ":"), key);
  const classes = Array.from(source.matchAll(/\.(ll-(?:display-|body-|heading-|add-|pitchdeck-(?:display--|body--|label))[a-zA-Z0-9-]*)\{/g),
    (match) => match[1].slice(3));
  assert.deepEqual(Object.keys(typeScale).sort(), [...new Set(classes)].sort());
  const green = { key: "--green", value: "208 255 126", hex: "#D0FF7E" };
  const body = { key: ".ll-body-rg", value: "font-size: 16px;" };
  assert.equal(tokenReference(green), "rgb(var(--green))");
  assert.equal(tokenReference(body), "ll-body-rg");
  assert.equal(tokenReference({ key: ".ll-pitchdeck-body--xl" }), "ll-pitchdeck-body ll-pitchdeck-body--xl");
  assert.equal(tokenCSS([green, body]), ":root {\n  --green: 208 255 126;\n}\n.ll-body-rg { font-size: 16px; }");
});
test("every nested example opens its actual immediate parent and all paths terminate", async () => {
  const { byKey, childrenOf, parentsOf } = await load("composition");
  const complete = new Set();
  function visit(story, id, path = []) {
    assert.ok(!path.includes(id), [...path, id].join(" > "));
    if (complete.has(id)) return;
    for (const part of childrenOf(story, id)) {
      const linked = new URL(storyHref(byKey.get(part.key), part.example), "http://localhost").searchParams;
      const child = byKey.get(linked.get("component"));
      const example = linked.get("example") ?? child.examples[0].id;
      assert.equal(storyForId.get(example)?.key, child.key, example);
      assert.equal(parentsOf(example, id)[0]?.example, id, id + " > " + example);
      visit(child, example, [...path, id]);
    }
    complete.add(id);
  }
  for (const story of stories) {
    for (const item of story.examples) {
      visit(story, item.id);
      const parents = parentsOf(item.id);
      if (story.category === "Pages") assert.equal(parents.length, 0);
      else if (story.key !== "shell") assert.ok(parents.length, story.name);
    }
  }
  assert.equal(complete.size, galleryExamples.size);
  for (const [child, parent] of Object.entries({
    navigation: "header", telephone: "footer-callout", filter: "filters", count: "filters",
    filters: "work-listing-sequence", "project-title": "work-project-card", "repeated-work-card": "work-listing-sequence", "work-listing-sequence": "page-work", "work-archive-footer-cta": "page-work",
    toggle: "sticky-language-switch-group", "sticky-language-switch-group": "fixed-bottom-sticky-utility-bar", "desktop-mobile-language-selector": "work-archive-footer-cta", outline: "actions", actions: "enquiry", enquiry: "work-archive-footer-cta",
    "culture-label": "culture-image-gallery", "culture-title": "culture-image-gallery", "culture-strip": "culture-image-gallery", "culture-photo": "culture-strip",
  })) assert.equal(parentsOf(child)[0].example, parent, child);
  assert.deepEqual(childrenOf(byKey.get("filter-bar")).map((p) => [p.key, p.role, p.repeat]),
    [["button", "Filter", "n"], ["text", "Result count", undefined]]);
  assert.deepEqual(childrenOf(byKey.get("button"), "filter").map((p) => p.key), ["text"]);
  assert.equal(stories.filter((item) => item.category === "Pages").flatMap((item) => item.examples).length, 45);
});
test("anatomy includes only examples of the correct component, including every alternate state", async () => {
  const { byKey, childrenOf, parentsOf } = await load("composition");
  for (const parent of stories) {
    for (const { id } of parent.examples) {
      for (const part of childrenOf(parent, id)) {
        for (const child of [part.example, ...part.alternatives ?? []].filter(Boolean)) {
          assert.equal(storyForId.get(child)?.key, part.key, id + " > " + child);
          assert.equal(parentsOf(child, id)[0]?.example, id, child + " > " + id);
        }
      }
    }
  }
  for (const [child, parent] of Object.entries({
    "project-tag-chip": "project-category-tag-group", "sticky-tag-chip-item": "project-category-tag-group", "external-project-site-link": "work-project-card", "project-media-gallery-stream": "work-project-card", "view-more-work-link": "featured-work-section", "our-culture-link": "culture-teaser",
    "service-link": "service-detail-panel", "service-label": "service-capability-list", "services-title": "what-we-do-section",
    "back-to-work-control": "case-page-shell", "external-project-site-cta": "case-page-shell", "case-study-view-all-work-cta": "related-work-section", "case-intro-description": "case-intro", "credit-row": "credits-block",
    "brief-us-cta": "actions", "global-footer-contact-cta": "actions", "service-footer-contact-cta": "actions", "case-footer-cta": "actions", "services-common-view-all-work-cta": "service-related-work-section",
    "primary-navigation-link-list": "centered-floating-navigation-menu", "video-elapsed-time-readout": "main-site-shell-root", "in-page-section-thumbnail-rail": "pitchdeck-overlay-panel", "team-member-card": "team-roster-section", "team-member-name": "team-member-card", "award-row": "awards-table", "plus-minus-open-close-affordance": "awards-section",
    "service-attribute-tag": "service-attribute-tag-row", "service-introduction": "service-hero", "staff-role-label": "quote", "kpi-stat-item": "kpi-statistics-grid", "process-step-number": "process-step", "process-step-title": "process-step",
    "phone-link": "contact-footer-closing-line", "instagram-link": "social-follow-section", "grid-settings-panel": "contact-page-hero", "contact-person-phone-chip": "contact-page-hero", "service-project-card": "work-listing-sequence", "menu-link": "primary-navigation-link-list",
  })) assert.equal(parentsOf(child)[0]?.example, parent, child);
  assert.deepEqual(parentsOf("filter").map(item => item.example), ["filters"]);
  assert.deepEqual(parentsOf("back-to-work-control", "centered-floating-navigation-menu").map(item => item.example), ["case-page-shell"]);
  assert.equal(parentsOf("related-project-card", "related-work-section")[0].example, "related-work-section");
  assert.equal(parentsOf("work-project-card", "featured-work-section")[0].example, "featured-work-section");
  assert.equal(parentsOf("service-project-card", "service-related-work-section")[0].example, "service-related-work-section");
  assert.deepEqual(parentsOf("telephone").map(item => item.example), ["footer-callout"]);
  assert.equal(parentsOf("service-label", "service-capability-list")[0].example, "service-capability-list");
  assert.deepEqual(childrenOf(byKey.get("list"), "service-capability-list").map(item => item.key), ["text", "text"]);
  for (const id of ["service-detail-panel", "card-websites", "card-marketing"]) {
    assert.deepEqual(childrenOf(byKey.get("card"), id).map(item => item.key), ["list", "link"]);
    assert.equal(parentsOf(id)[0].example, "what-we-do-section");
  }
  assert.deepEqual(childrenOf(byKey.get("card"), "quote").map(item => item.key), ["image", "text", "text"]);
  assert.equal(parentsOf("quote")[0].example, "benefits");
  assert.deepEqual(childrenOf(byKey.get("text")), []);
});

test("page section order, optional branches and jump destinations match the source fixtures", async () => {
  const { byKey, childrenOf } = await load("composition");
  const { pageRegions } = await load("regions");
  const { selection } = await load("sections/catalog");
  const pageSections = { "home-page": "H1", "work-page": "W1", "about-page": "B1", "case-page": "C1",
    "service-page": "S1", "contact-page": "T1" };
  const files = new Set();
  for (const story of stories.filter(item => item.category === "Pages")) {
    for (const { id } of story.examples) {
      const file = getPreviewBinding(id).sourceFile;
      assert.ok(!files.has(file), "Duplicate page " + file);
      files.add(file);
      const markup = await readFile(new URL("../public/source-pages/" + file, import.meta.url), "utf8");
      const parts = childrenOf(story, id);
      const regions = pageRegions(id);
      const viewer = selection(pageSections[story.key]).chapter;
      assert.deepEqual(regions.map(region => region.label), viewer.sections.map(section => section.label), file);
      const selectors = [...markup.matchAll(/ll-section--(\w+)/g)].map(match => ".ll-section--" + match[1]);
      if (id === "page-contact") {
        // The shared stylesheet hides the footer adjacent to Contact.
        assert.deepEqual(parts.map(item => item.key), ["global-header", "contact-section", "bottom-rail"]);
        assert.deepEqual(regions.map(region => region.selector), selectors);
        continue;
      }
      assert.deepEqual(regions.slice(1, -1).map(region => region.selector), selectors.slice(1), file);
      assert.deepEqual(parts.slice(2, -1).map(item => item.example === "next-service-control" ? "next-service" : item.key), regions.slice(1).map(region => region.key), file);
      if (story.key === "case-page") {
        const [hero, detail] = parts.slice(1);
        const [intro, body] = markup.split("ll-section--other_cases_services")[0].split("ll-section--case_detail");
        assert.equal(childrenOf(byKey.get("hero"), hero.example).some(item => item.role === "Website"), intro.includes("_blank"), file);
        assert.equal(childrenOf(byKey.get("case-detail"), detail.example).some(item => item.key === "detail-list"), body.includes("js-award-list-item"), file);
      }
    }
  }
  assert.equal(files.size, 45);
});

test("matching video posters resolve to actual image assets", async () => {
  const { files } = JSON.parse(await readFile(new URL("../public/source-media/video-manifest.json", import.meta.url)));
  const posters = files.map(({ sourceMp4 }) => new URL(sourceMp4).pathname.split("/")[1]);
  // Contact shares the Showreel portrait and uses its own street still.
  const portrait = await readFile(new URL("../public/library/sections/portrait.webp", import.meta.url));
  assert.equal(portrait.toString("ascii", 8, 12), "WEBP");
  for (const id of [...posters, "bb87d135-ebad-4b23-8be9-209c564fa628"]) {
    const poster = await readFile(new URL("../public/library/posters/" + id + ".jpg", import.meta.url));
    assert.equal(poster.readUInt16BE(), 0xffd8, id);
  }
});
