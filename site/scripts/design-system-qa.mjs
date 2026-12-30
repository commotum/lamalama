import assert from "node:assert/strict";
import puppeteer from "puppeteer-core";
import catalog from "../src/component-browser/catalog.generated.json" with { type: "json" };
import samples from "../src/component-browser/kitchen/parts.generated.json" with { type: "json" };

const flags = new URLSearchParams(process.argv.slice(2).map((item) => item.replace(/^--/, "")).join("&"));
const theme = flags.has("dark") ? "dark" : "light";
const base = new URL("/library/", flags.get("base") || process.env.LOCAL_BASE_URL || "http://localhost:3000/");
const browser = await puppeteer.launch({
  executablePath: flags.get("chrome") || process.env.CHROME_PATH || "/usr/bin/google-chrome",
  headless: true,
  args: ["--no-sandbox", "--disable-dev-shm-usage", "--autoplay-policy=no-user-gesture-required"],
});
const page = await browser.newPage();
page.setDefaultTimeout(15000);
const errors = [];
page.on("pageerror", (error) => errors.push(error.message));
page.on("console", (message) => {
  if (message.type() === "error" && /hydration|hydrated|React error|Maximum update depth/i.test(message.text())) errors.push(message.text());
});
await page.setRequestInterception(true);
// Exercise the standalone fixtures with no dependency on remote CDN availability.
page.on("request", (request) => {
  const url = new URL(request.url());
  if (url.protocol.startsWith("http") && url.origin !== base.origin) void request.abort();
  else void request.continue();
});
await browser.defaultBrowserContext().overridePermissions(base.origin, ["clipboard-read", "clipboard-write", "clipboard-sanitized-write"]);
await page.setViewport({ width: 1440, height: 900 });

const stage = ".ds-preview-panel .ds-stage iframe";
const control = (name, type = "select") => `[data-control="${name}"] ${type}`;
const instanceSelect = ".ds-prop-scroll [data-instances] select";
const styleSelect = ".ds-prop-scroll [data-styles] select";
const named = (name) => `[aria-label="${name}"]`;
const partLink = (...names) => `.ds-anatomy a[href*="${new URLSearchParams(names.map(name => ["path", name]))}"]`;
const go = async (query = "") => {
  const url = new URL(query, base);
  // Streaming clips can keep loading indefinitely. For a component the
  // preview() assertion checks the actual iframe, specimen and inspector.
  const gallery = url.searchParams.get("view") === "gallery";
  const waitUntil = gallery || url.searchParams.has("component") ? "domcontentloaded" : "networkidle2";
  const response = await page.goto(url.href, { waitUntil });
  assert.equal(response?.status(), 200);
  if (gallery) await page.waitForFunction(() =>
    !!document.querySelector(".ds-live iframe")?.contentDocument?.querySelector('[data-preview-ready="true"]'));
};
const click = (selector) => page.$eval(selector, (node) => node.click());
// Translate the iframe's CSS pixels into the fitted canvas's actual pixels.
async function clickPreview(frame, selector) {
  const box = await (await frame.frameElement()).boundingBox();
  const [x, y] = await frame.$eval(selector, (node) => {
    const rect = node.getBoundingClientRect();
    return [(rect.x + rect.width / 2) / innerWidth, (rect.y + rect.height / 2) / innerHeight];
  });
  await page.mouse.click(box.x + x * box.width, box.y + y * box.height);
}
async function type(selector, text) {
  await page.focus(selector);
  await page.keyboard.down("Control");
  await page.keyboard.press("a");
  await page.keyboard.up("Control");
  await page.keyboard.type(text);
}
async function preview(id) {
  await page.waitForFunction((selector, id) => {
    const doc = document.querySelector(selector)?.contentDocument;
    return doc?.querySelector(`[data-preview-ready="true"][data-inventory-id="${id}"]`) &&
      document.querySelector(".ds-props [data-control]");
  }, {}, stage, id);
  const frame = await (await page.$(stage)).contentFrame();
  assert.ok(frame);
  return frame;
}
const choose = (key, value) => page.select(control(key), value);
async function openStory(key, id) {
  await click(`.ds-nav a[href="/library/?component=${key}"]`);
  await page.waitForSelector(instanceSelect);
  if (id) await page.select(instanceSelect, id);
  return preview(id ?? await page.$eval(instanceSelect, (select) => select.value));
}
async function assertFits() {
  const size = await page.$eval(".ds-workspace", (node) => ({ width: node.clientWidth, scroll: node.scrollWidth }));
  assert.ok(size.scroll <= size.width + 1, `Workspace overflows on ${page.url()} by ${size.scroll - size.width}px`);
}

async function assertNamedSliders() {
  const issues = await page.$$eval('input[type="range"]', (ranges) =>
    ranges.filter((range) => !range.labels[0]?.textContent.trim() || range.labels[0]?.control !== range ||
      !range.getAttribute("aria-valuetext")).map((range) => range.outerHTML));
  assert.deepEqual(issues, [], "every slider must have an associated label and value");
}

async function gallery() {
  await go("?view=gallery");
  assert.equal(await page.$eval(".ds", (root) => root.dataset.scheme), "dark");
  const cards = await page.$$eval(".ds-card", list => list.map(node => node.href));
  const destinations = await page.$$eval('.ds-nav a.ds-child', list => list
    .filter(node => !node.closest(".ds-reference")).map(node => node.href));
  assert.deepEqual(cards.sort(), destinations.sort(), "every gallery tile matches a sidebar editor");
  assert.equal(cards.length, new Set(cards).size);
  const levels = ["Elements", "Components", "Sections", "Pages"];
  const labels = selector => page.$$eval(selector, nodes => nodes.map(node => node.textContent.trim()));
  assert.deepEqual(await labels(".ds-gallery-section h2"), levels);
  assert.deepEqual(await labels(".ds-filters a"), ["All", ...levels]);
  assert.deepEqual(await labels(".ds-nav-group:not(.ds-reference) > details > summary"), levels);
  assert.ok(await page.$eval('[data-level="Elements"] .ds-card', node => node.getBoundingClientRect().bottom <= innerHeight));
  assert.ok(await page.$$eval('.ds-cover', covers => covers.every(cover => cover.childElementCount > 0)));
  const lastCard = '[data-level="Pages"] .ds-tile:last-child .ds-card';
  assert.ok(await page.$('[data-level="Elements"] .ds-card[href="/library/?component=video"]'));
  assert.ok(await page.$('[data-level="Components"] .ds-card[href="/library/?component=showreel"]'));
  assert.ok(await page.$('[data-level="Components"] .ds-card[href="/library/?component=field"]'));
  const galleryTop = await page.$eval(lastCard, (node) => {
    node.scrollIntoView({ block: "center" });
    return node.closest(".ds-workspace").scrollTop;
  });
  assert.ok(galleryTop > 0);
  await page.click(lastCard);
  await page.waitForSelector(".ds-playground");
  await page.goBack();
  await page.waitForFunction((top) => document.querySelector(".ds-gallery") &&
    Math.abs(document.querySelector(".ds-workspace").scrollTop - top) < 2, {}, galleryTop);
  await click('.ds-filters [href*="category=Components"]');
  assert.ok(await page.$('[data-level="Components"] .ds-card[href*="component=mini-card"]'));
  assert.equal(await page.$('.ds-card[href*="component=label"]'), null);
  await click(named("List view"));
  await page.waitForSelector('[data-layout="list"]');
  const componentLinks = await page.$$eval(".ds-card", nodes => nodes.map(node => node.href));
  await page.reload({ waitUntil: "networkidle2" });
  await page.waitForSelector('[data-layout="list"] .ds-card');
  assert.deepEqual(await page.$$eval(".ds-card", nodes => nodes.map(node => node.href)), componentLinks);
  await click(named("Grid view"));
  await page.keyboard.press("/");
  await page.waitForSelector("dialog[open]");
  await type("dialog input", "Button");
  await page.keyboard.press("Enter");
  assert.ok(await preview("start-a-project-cta"));
  await click(named("Light mode"));
  await page.waitForSelector('.ds[data-scheme="light"]');
  await page.reload({ waitUntil: "networkidle2" });
  await page.waitForFunction(() => document.querySelector(".ds")?.dataset.scheme === "light");
  if (theme === "dark") await click(named("Dark mode"));
  await page.waitForFunction((theme) => document.querySelector(".ds-preview-panel iframe")
    ?.contentDocument?.querySelector('[data-preview-ready="true"]')?.dataset.theme === theme, {}, theme);
  const keys = await page.$$eval('.ds-nav a.ds-child[href*="component="]', nodes =>
    [...new Set(nodes.map(node => new URL(node.href).searchParams.get("component")))]);
  assert.equal(keys.length, 62, "every current source editor is reachable");
  for (const key of ["image", "field", "text", "list", "marquee", "callout", "contact-section"]) assert.ok(keys.includes(key), key);
  for (const key of ["card", "mini-card", "text", "detail-list", "detail-row", "stacking-panel"]) assert.ok(keys.includes(key), key);
  for (const key of ["status", "label", "heading", "input", "text-area", "playback", "icon-button", "disclosure-card", "testimonial", "eyebrow", "credits", "award-list", "stacking-card",
    "media", "avatar", "list-item", "capabilities", "logo", "metric", "metrics", "direct", "logos", "contact"]) assert.ok(!keys.includes(key), key);
  return keys;
}

async function playground() {
  const frame = await preview("start-a-project-cta");
  const target = "[data-component-preview-target]";
  await assertNamedSliders();
  await page.focus(control("scale", "input"));
  await page.keyboard.press("ArrowRight");
  await page.waitForSelector('[data-control="scale"] [aria-valuetext="105%"]');
  await frame.waitForFunction(() => document.querySelector("[data-component-preview-target]")?.style.scale === "1.05");
  await page.keyboard.press("ArrowLeft");
  await click(".ds-prop-head button:nth-child(2)");
  await page.waitForSelector(".ds-measure dl");
  assert.match(await page.$eval(".ds-measure", (node) => node.innerText), /0px 16px/);
  await click(named("Copy computed CSS"));
  await page.waitForSelector('.ds-measure [data-copied="true"]');
  assert.match(await page.evaluate(() => navigator.clipboard.readText()), /border-radius: 4px/);
  await click(".ds-measure .ds-inline-btn");
  await frame.waitForSelector("html[data-ds-picking]");
  await clickPreview(frame, ".js-inner .js-text-container");
  await page.waitForSelector(named("Reset selected element"));
  await click(".ds-prop-head button:first-child");
  await frame.waitForFunction(() => !document.querySelector("[data-ds-picking],[data-ds-measured]"));
  assert.equal(await page.$(".ds-prop-head sup"), null);
  await page.mouse.move(0, 0);
  await type(control("text0", "input"), "Explore now");
  await frame.waitForFunction(() => document.querySelector("[data-component-preview-target]")?.textContent.toLowerCase().includes("explore now"));
  await choose("variant", "Solid");
  await frame.waitForSelector('[data-preview-variant="Solid"]');
  await choose("state", "Hover");
  await frame.waitForSelector('[data-replica-button-hover="true"]');
  await choose("state", "Disabled");
  await frame.waitForSelector('[inert][aria-disabled="true"]');
  await choose("state", "Default");
  await frame.waitForSelector('[data-preview-state="Default"]');
  await frame.click(target);
  await page.waitForSelector(".ds-prop-head sup");
  await click(".ds-prop-head button:nth-child(3)");
  await page.waitForSelector(".ds-events li");
  await click(".ds-prop-head button:first-child");
  await page.select(named("Viewport"), "Mobile");
  await page.waitForFunction((stage) => document.querySelector(stage)?.contentWindow.innerWidth === 390, {}, stage);
  await click(named("Full screen"));
  await page.waitForSelector('[data-expanded="true"]');
  await page.keyboard.press("Escape");
  await page.waitForSelector('[data-expanded="false"]');
  await page.select(named("Canvas background"), "Pink");
  await (await preview("start-a-project-cta")).waitForSelector('[data-preview-canvas="pink"] [data-preview-variant="Solid"]');
  await click(named("Copy link"));
  await page.waitForSelector('.ds-copy[data-copied="true"]');
  const url = new URL(await page.evaluate(() => navigator.clipboard.readText()));
  assert.equal(url.searchParams.get("size"), "Mobile");
  await go(url.href);
  const restored = await preview("start-a-project-cta");
  await restored.waitForSelector('[data-preview-canvas="pink"] [data-preview-variant="Solid"]');
  assert.equal(await page.$eval(control("text0", "input"), (node) => node.value), "Explore now");
  await click(".ds-config summary");
  await click('.ds-config [data-format="Embed"]');
  await click(named("Copy HTML"));
  await page.waitForSelector('.ds-config .ds-copy[data-copied="true"]');
  const embed = await page.evaluate(async () => {
    const template = document.createElement("template");
    template.innerHTML = await navigator.clipboard.readText();
    const frame = template.content.querySelector("iframe");
    return [frame.getAttribute("src"), frame.width, frame.height];
  });
  const standalone = await page.$eval(named("Open preview in new tab"), (node) => node.getAttribute("href"));
  assert.deepEqual(embed, [standalone, "390", "844"]);
  assert.equal(JSON.parse(new URL(standalone, base).searchParams.get("args")).text0, "Explore now");
  await click('.ds-config [data-format="React"]');
  await page.waitForFunction(() => document.querySelector(".ds-config pre")?.textContent.includes('from "@/src/components"'));
  assert.match(await page.$eval(".ds-config pre", el => el.textContent), /\bButton\b/);
  await click('.ds-config [data-format="Source"]');
  await page.waitForFunction(() => document.querySelector(".ds-config pre")?.textContent.includes("ButtonsButtonPartFragment"));
  await click(".ds-config summary");
  await click(".ds-reset");
  await (await preview("start-a-project-cta")).waitForSelector('[data-preview-state="Default"]');
  await page.waitForFunction(() => document.querySelector('[data-control="text0"] input')?.value === "Start a project");
  await page.select(named("Compare variants and states"), "state");
  await page.waitForSelector(".ds-compare-item button");
  assert.equal(await page.$$eval(".ds-compare-item", (items) => items.length), 5);
  await click(".ds-compare-item:nth-child(3) button");
  await (await preview("start-a-project-cta")).waitForSelector('[data-preview-state="Focus"]');
  await click(".ds-preview-foot .ds-inline-btn");
  const buttons = await preview("start-a-project-cta");
  await buttons.waitForSelector('.js-buttons-container [data-component-preview-target]');
  assert.equal(await buttons.$(".ll-section--contact, footer"), null);
  await page.select(named("Compare variants and states"), "examples");
  const styles = ["start-a-project-cta", "service-footer-contact-cta", "next-step-action", "cancel-action", "filter", "animated-layered-text-link-button"];
  const cards = ".ds-compare-item iframe";
  await page.waitForFunction((selector, count) => document.querySelectorAll(selector).length === count, {}, cards, styles.length);
  assert.deepEqual(await page.$$eval(cards, frames => frames.map(frame => new URL(frame.src).searchParams.get("id"))), styles);
  assert.equal(await page.$$eval(styleSelect + " option", options => options.length), styles.length + 1);
  assert.match(await page.$eval(".ds-pagination", el => el.innerText), /1–6 of 7/);
  await click(".ds-pagination button:last-child");
  await page.waitForSelector('.ds-compare-item iframe[src*="id=menu-button"]');
  await click(".ds-pagination button:first-child");
  await page.waitForSelector('.ds-compare-item iframe[src*="id=filter"]');
  assert.ok(await page.$$eval(cards, frames => frames.every(frame => !frame.closest("[inert]") &&
    getComputedStyle(frame).pointerEvents !== "none")));
  const filter = await page.$('.ds-compare-item iframe[src*="id=filter"]');
  await filter.evaluate(el => el.scrollIntoView({ block: "center" }));
  // Wait for lazy navigation before taking the frame handle.
  await page.waitForFunction(() => document.querySelector('.ds-compare-item iframe[src*="id=filter"]')
    ?.contentDocument?.querySelector('.js-tag-item[aria-pressed="false"]'));
  const tag = await filter.contentFrame();
  await clickPreview(tag, ".js-tag-item");
  await tag.waitForSelector('.js-tag-item[aria-pressed="true"]');
  await click('.ds-compare-item:has(iframe[src*="id=next-step-action"]) > button');
  await (await preview("next-step-action")).waitForSelector(".replica-solid-button");

  // Each editor keeps its own instances when restoring a shared URL.
  await openStory("button", "get-in-touch-cta");
  assert.equal(await page.$eval(control("text0", "input"), input => input.value), "Get in touch");
  await openStory("link", "schedule-a-call-cta");
  assert.equal(await page.$eval(control("text0", "input"), input => input.value), "Schedule a call");
  await page.select(named("Compare variants and states"), "examples");
  await page.waitForSelector(".ds-pagination button:last-child");
  await click(".ds-pagination button:last-child");
  assert.match(await page.$eval(".ds-pagination", e => e.innerText), /7–9 of 9/);
  await click(".ds-pagination button:first-child");
  await page.waitForSelector('.ds-compare-item iframe[src*="id=schedule-a-call-cta"]');
  await go("?component=link&example=schedule-a-call-cta");
  await preview("schedule-a-call-cta");
  assert.ok(await page.$('.ds-nav a[aria-current="page"][href*="component=link"]'));
}

async function states() {
  const input = await openStory("field", "name-input");
  await type(control("value", "input"), "Ada");
  await input.waitForFunction(() => document.querySelector(".is-active input")?.value === "Ada");
  await choose("state", "Error");
  await input.waitForSelector(".is-active small");
  await choose("state", "Disabled");
  await input.waitForSelector(".is-active[inert]");
  const choices = await openStory("choice", "project-type-selector-group");
  await click(control("choice1", "input"));
  await choices.waitForSelector(".replica-brief__choices input:checked");
  await choices.click(".replica-brief__choices label span");
  await page.waitForSelector('[data-control="choice0"] input:checked');
  const language = await openStory("switch", "sticky-language-switch-group");
  const current = '[data-ui="Switch"] a[aria-current="page"]';
  const toggle = '[data-ui="Switch"] .js-lang-switch-toggle';
  await language.waitForSelector(current + '[href="/"]');
  await language.click(toggle + '[href="/nl/"]');
  await page.waitForFunction(() => document.querySelector('[data-control="locale"] select')?.value === "Dutch");
  await language.waitForSelector(current + '[href="/nl/"]');
  await language.focus(toggle + '[href="/"]');
  await page.keyboard.press("Enter");
  await page.waitForFunction(() => document.querySelector('[data-control="locale"] select')?.value === "English");
  await language.waitForSelector(current + '[href="/"]');
  const menu = await openStory("menu", "menu-open-trigger");
  assert.equal(await page.$('.ds-anatomy a[href*="component=primary-navigation"]'), null);
  await choose("menu", "Services");
  await menu.waitForSelector('.replica-menu-services button[aria-expanded="true"]');
  await page.waitForSelector('.ds-anatomy a[href*="component=primary-navigation"]');
  await choose("menu", "Closed");
  await page.waitForSelector('.ds-anatomy a[href*="component=primary-navigation"]', { hidden: true });
  const brief = await openStory("multi-step-form", "multi-step-project-brief-form");
  await choose("step", "Success");
  await brief.waitForSelector(".replica-brief--message");
  const project = await openStory("project-row", "service-project-card");
  await project.waitForSelector('[data-replica-case-state="closed"]');
  const summary = partLink("Summary (Text)");
  assert.equal(await page.$(summary), null);
  await choose("state", "Expanded");
  await project.waitForSelector('[data-replica-case-state="open"]');
  await page.waitForSelector(summary);
  await choose("state", "Collapsed");
  await project.waitForSelector('[data-replica-case-state="closed"]');
  await page.waitForSelector(summary, { hidden: true });
  const disclosure = await openStory("disclosure", "plus-minus-open-close-affordance");
  assert.equal(await disclosure.$(".ll-section, .js-award-list-item"), null);
  await choose("state", "Expanded");
  await disclosure.waitForSelector('.js-mobile-toggle-button[aria-expanded="true"]');
  await click(".ds-preview-foot button.ds-inline-btn");
  const awards = await preview("awards-section");
  await awards.waitForSelector(".js-mobile-toggle-button", { visible: true });
  assert.equal(await awards.evaluate(() => innerWidth), 390);
  const tabs = await openStory("link-group", "service-tab-strip");
  await tabs.click('[data-preview-tab="Digital"]');
  await tabs.waitForSelector('[data-preview-tab="Digital"][aria-pressed="true"]');
  assert.match(await tabs.$eval(".ll-block--service-column", (node) => node.innerText), /Digital strategy/);
  await page.waitForFunction(() => document.querySelector('[data-control="service"] select')?.value === "Digital");
  await choose("service", "Branding");
  await tabs.waitForFunction(() => document.querySelector(".ll-block--service-column")?.innerText.includes("Brand identity"));
  const camera = await openStory("camera", "grid-settings-panel");
  assert.equal(await camera.$(".js-contact-title, .js-buttons-container"), null);
  await camera.waitForSelector('[data-replica-camera-active="true"]');
  await camera.waitForFunction(() => document.querySelector(".js-settings-container")?.checkVisibility({ checkOpacity: true }));
  await choose("appearance", "Light");
  await camera.waitForSelector('.js-light[aria-pressed="true"]');
  await page.focus(control("grid", "input"));
  await page.keyboard.press("End");
  await camera.waitForFunction(() => document.querySelector(".js-grid-size-slider")?.value === "24");
  await choose("camera", "Denied");
  await camera.waitForSelector(".preview-camera-message button");
  assert.match(await camera.$eval(".preview-camera-message", (el) => el.innerText), /not granted/);
  await clickPreview(camera, ".preview-camera-message button");
  await page.waitForFunction(() => document.querySelector('[data-control="camera"] select')?.value === "Inactive");
  const clip = await openStory("video", "video-media-tile");
  await clip.waitForSelector("video[data-preview-fallback]");
  assert.match(await clip.$eval("video", video => video.poster), /\/library\/posters\/[a-z0-9-]+\.jpg$/);
  await choose("clip", "Home hero");
  await clip.waitForSelector('video[src="/home-hero.mp4"]');
  await click(control("playing", "input"));
  await clip.waitForFunction(() => document.querySelector("video")?.paused);
  const deck = await openStory("pitchdeck", "pitchdeck-overlay-panel");
  await choose("slide", "What we do");
  await deck.waitForFunction(() => document.body.innerText.toLowerCase().includes("what we do"));
  await choose("thumbnails", "Closed");
  await deck.waitForSelector(".thumbs-closed");
  await choose("thumbnails", "Open");
  await deck.waitForSelector(".thumbs-open");
  const showreel = await openStory("showreel", "video-elapsed-time-readout");
  await showreel.waitForFunction(() => {
    const video = document.querySelector(".replica-video-modal video");
    return video?.paused && video.duration && Math.abs(video.currentTime / video.duration - .4) < .01;
  });
  await clickPreview(showreel, ".replica-video-controls__left button");
  await page.waitForSelector('[data-control="playing"] input:checked');
  await clickPreview(showreel, ".replica-video-controls > .replica-video-control-label");
  await page.waitForSelector('[data-control="muted"] input:not(:checked)');
  await click(control("playing", "input"));
  await showreel.waitForFunction(() => document.querySelector("video")?.paused);
}

async function contexts() {
  const toggle = ".ds-preview-foot button.ds-inline-btn";
  const rail = ".js-work-categories";
  const visible = ".js-cases-list .js-case-item:not(.hidden)";
  const checkIndex = async (frame, count) => {
    await frame.waitForSelector(rail + '[data-replica-visible="true"]');
    assert.equal(await frame.$("footer, .ll-section:not(.ll-section--case_overview), h1, .js-sticky-item"), null);
    assert.equal(await frame.$$eval(visible, (items) => items.length), count);
    // Wait for the mono text reveal to finish scrambling the label.
    await frame.waitForFunction((expected) => {
      const label = document.querySelector(".js-filter-count .js-text-container");
      return label?.textContent === expected && label.parentElement.dataset.replicaScramble === "complete";
    }, {}, `[ ${count} ]`);
    assert.deepEqual(await frame.$$eval(rail + " .js-tag-item", (buttons) => buttons.map((el) => el.dataset.slug)),
      ["all", "branding", "experience", "portfolio", "corporate", "campaign", "e-commerce"]);
    assert.ok(await frame.$eval(rail, (el) => {
      const rect = el.getBoundingClientRect();
      return getComputedStyle(el).position === "fixed" && innerHeight - rect.bottom <= 16 &&
        rect.bottom <= innerHeight && rect.left >= 0 && rect.right <= innerWidth;
    }));
  };
  await openStory("text", "project-title");
  await click(toggle);
  const heading = await preview("project-title");
  await heading.waitForSelector(".js-case-item [data-component-preview-target]");
  assert.equal(await page.$eval(".ds-parent-link", (link) => link.getAttribute("href")), "/library/?component=project-row&example=work-project-card");
  assert.equal(await heading.$$eval(".js-case-item", (rows) => rows.length), 1);
  assert.equal(await heading.$(".js-work-categories, footer, .ll-section"), null);

  await openStory("project-row", "service-project-card");
  await type(control("text0", "input"), "Edited project");
  await click(toggle);
  const card = await preview("service-project-card");
  await card.waitForFunction(() => document.querySelector('[data-slug="moov"][data-component-preview-target][data-replica-case-state="closed"] .ll-heading-6')
    ?.textContent.includes("Edited project"));
  await checkIndex(card, 37);
  await click(".ds-parent-link");
  const index = await preview("work-listing-sequence");
  await checkIndex(index, 37);
  assert.equal(await index.$$eval('.js-case-item[data-replica-case-state="closed"]', (rows) => rows.length), 37);
  await index.waitForFunction(() => document.querySelector(".js-work-categories .js-inner-container").getBoundingClientRect().bottom <= innerHeight);
  await clickPreview(index, '.js-work-categories [data-slug="campaign"]');
  await page.waitForFunction(() => document.querySelector('[data-control="category"] select')?.value === "Campaign");
  const matches = await index.$$eval("[data-tagcampaign]", (rows) => rows.length);
  assert.ok(matches > 0 && matches < 37);
  await checkIndex(index, matches);
  await click(named("Copy link"));
  await page.waitForSelector('.ds-copy[data-copied="true"]');
  const filteredUrl = await page.evaluate(() => navigator.clipboard.readText());
  await choose("category", "All");
  await index.waitForSelector('.js-work-categories [data-slug="all"][aria-pressed="true"]');
  await checkIndex(index, 37);
  await index.evaluate(() => document.querySelectorAll(".js-case-item").forEach((item, i) => { if (i < 2) item.click(); }));
  await index.waitForFunction(() => document.querySelectorAll('.js-case-item[data-replica-case-state="open"]').length === 2);
  await page.select(named("Viewport"), "Mobile");
  await page.waitForFunction((stage) => document.querySelector(stage)?.contentWindow.innerWidth === 390, {}, stage);
  await checkIndex(await preview("work-listing-sequence"), 37);
  await page.select(instanceSelect, "featured-work-list-grid");
  await checkIndex(await preview("featured-work-list-grid"), 7);
  await go(filteredUrl);
  await checkIndex(await preview("work-listing-sequence"), matches);
}

async function foundations() {
  for (const key of ["colors", "typography", "spacing", "grid", "icons", "tokens"]) {
    await click(`.ds-nav a[href="/library/?view=${key}"]`);
    await page.waitForSelector(`[data-page="${key}"] :is(.ds-band,.ds-token-tools)`);
    await assertFits();
    await assertNamedSliders();
    if (key === "colors") {
      assert.equal(await page.$eval(".ds-swatch code", (node) => node.textContent), "#1A1C1C");
      assert.deepEqual(await page.$$eval(".ds-accents code", (nodes) => nodes.map((node) => node.textContent)),
        ["#D0FF7E", "#FFC6DA", "#DCF2F4", "#E75D60"]);
      await click(".ds-segments button:last-child");
      assert.equal(await page.$eval(".ds-neutrals code", (node) => node.textContent), "rgb(var(--dark))");
      assert.equal(await page.$eval(".ds-accents code", (node) => node.textContent), "rgb(var(--green))");
    } else if (key === "typography") {
      await type(".ds-type-tools input[type=text]", "Studio");
      await page.waitForFunction(() => document.querySelector(".ll-display-rg")?.textContent === "Studio");
      assert.equal(await page.$$eval(".ds-type-row", (rows) => rows.length), 26);
    } else if (key === "spacing") {
      assert.equal(await page.$eval(".ds-scale-row code:nth-child(3)", (node) => node.textContent), "12px");
      await click(".ds-segments button:last-child");
      assert.equal(await page.$eval(".ds-scale-row code:nth-child(3)", (node) => node.textContent), "0.75rem");
    } else if (key === "grid") {
      await click(".ds-segments button:nth-child(2)");
      assert.equal(await page.$$eval(".ds-grid-column", (rows) => rows.length), 6);
    } else if (key === "icons") {
      assert.equal(await page.$$eval(".ds-pixel-grid svg[viewBox='0 0 12 12']", (items) => items.length), 6);
    } else {
      assert.equal(await page.$$eval(".ds-token-row", (rows) => rows.length), 74);
      await type(named("Search tokens"), "--spacing-md");
      assert.equal(await page.$$eval(".ds-token-row", (rows) => rows.length), 1);
      await click(named("Copy CSS"));
      await page.waitForSelector('.ds-copy[data-copied="true"]');
      assert.match(await page.evaluate(() => navigator.clipboard.readText()), /--spacing-md: max\(/);
    }
  }
}

async function hierarchy() {
  const toggle = ".ds-preview-foot button.ds-inline-btn";
  const filter = await openStory("filter-bar", "filters");
  assert.equal(await filter.$(".js-case-item, footer, .replica-header"), null);
  const filterLinks = await page.$$eval('.ds-anatomy a[href*="path="]', links => links
    .map(link => new URL(link.href).searchParams.getAll("path"))
    .filter(path => path.length === 2 && path[0] === "Floating (Filter Bar)")
    .map(path => path[1]));
  assert.deepEqual(filterLinks, [
    "All (Button)", "Branding (Button)", "Experience (Button)", "Portfolio (Button)",
    "Corporate (Button)", "Campaign (Button)", "E-commerce (Button)", "Result Count (Text)",
  ]);
  await choose("category", "Campaign");
  await filter.waitForSelector('.js-tag-item[data-slug="campaign"][aria-pressed="true"]');
  await filter.waitForFunction(() => {
    const active = document.querySelector('.js-tag-item[aria-pressed="true"]');
    return Number(active.dataset.previewCount) > 0 &&
      document.querySelector(".js-filter-count .js-text-container").textContent === "[ " + active.dataset.previewCount + " ]";
  });
  await click(partLink("Floating (Filter Bar)", "Branding (Button)") + '[href*="example=filter"]');
  await preview("filter");
  await choose("state", "Selected");
  await (await preview("filter")).waitForSelector('.js-tag-item[aria-pressed="true"]');
  await click(toggle);
  const bar = await preview("filters");
  await bar.waitForSelector('.js-tag-item[data-slug="branding"][aria-pressed="true"]');
  assert.equal(await bar.$(".js-case-item"), null);
  await click(".ds-parent-link");
  await preview("filters");
  await choose("category", "Campaign");
  await click(toggle);
  await (await preview("work-listing-sequence")).waitForSelector('.js-work-categories [data-slug="campaign"][aria-pressed="true"]');
  await click(".ds-parent-link");
  await preview("work-listing-sequence");
  await click(toggle);
  const work = await preview("page-work");
  // The full capture has dozens of clips. Hidden rows should not download
  // their videos or fallback images as soon as the iframe mounts.
  assert.ok(await work.$$eval(".js-case-item video", (videos) =>
    videos.length > 20 && videos.every((video) => video.preload === "none") &&
    videos.some((video) => video.hasAttribute("src") && !video.dataset.previewFallback)));
  for (const selector of [".replica-menu", ".replica-contact-card", ".ll-section--hero_basic", ".js-work-categories", "footer", ".replica-bottom-rail"]) {
    assert.ok(await work.$(selector), selector);
  }
  await work.waitForSelector(".ll-section--case_overview[data-component-preview-target]");
  const scroller = await work.$(".ll-scroller");
  await choose("region", "Page Footer");
  await work.waitForSelector("footer[data-component-preview-target]");
  await work.waitForFunction(() => document.querySelector("footer").getBoundingClientRect().top < innerHeight);
  await work.waitForFunction(() => {
    const rail = document.querySelector(".replica-bottom-rail.is-visible");
    const page = document.querySelector("#page");
    return rail && page && getComputedStyle(rail).color !== getComputedStyle(page).backgroundColor &&
      document.querySelector(".replica-shell").classList.contains("is-" + page.dataset.theme);
  });
  assert.equal(await work.$(".replica-mobile-reel video[src]"), null, "closed menu keeps the teaser unloaded");
  assert.ok(await scroller.evaluate((node) => node.isConnected), "Jump to keeps the enhanced scroller in the document");
  assert.equal(await work.$$eval(".js-case-item[data-replica-case-state]", rows => rows.length), 37);
  await choose("region", "Work Index");
  await work.waitForSelector(".ll-section--case_overview[data-component-preview-target]");
  await work.$eval('.js-work-categories [data-slug="campaign"]', node => node.click());
  await work.waitForFunction(() => {
    const matches = document.querySelectorAll(".js-case-item[data-tagcampaign]").length;
    return matches > 0 && matches < 37 && document.querySelectorAll(".js-case-item:not(.hidden)").length === matches;
  });
  await choose("region", "Introduction");
  await work.waitForFunction(() => document.querySelector("#page[data-component-preview-target]") &&
    document.querySelector(".ll-scroller").scrollTop === 0);
  await openStory("mini-card", "navigation");
  await click(toggle);
  await (await preview("header")).waitForSelector(".replica-header .replica-contact-card");
  await openStory("mini-card", "telephone");
  await click(toggle);
  const direct = await preview("footer-callout");
  assert.ok(await direct.$("h2"));
  assert.equal(await direct.$("footer, .replica-header, .js-work-categories"), null);
  await click(".ds-parent-link");
  await preview("footer-callout");
  await click(toggle);
  await (await preview("work-archive-footer-cta")).waitForSelector("footer");
}

async function checkWorkTree(phone) {
  const sections = ["W1", "W2", "W3"];
  assert.deepEqual(await page.$$eval('.ds-anatomy a[href*="view=hierarchy"]', links =>
    links.map(link => new URL(link.href).searchParams.get("section"))), sections);
  // The tree should use the same order, names and nesting as Sections at
  // each breakpoint, including every repeated project and its own media.
  const paths = (nodes, ancestors) => nodes.flatMap(([name, children]) => {
    const path = [...ancestors, name];
    return [path, ...paths(children, path)];
  });
  const expected = sections.flatMap(section => {
    const sample = samples.find(s => s.section === section && !!s.phone === phone && !s.example && !s.state);
    return paths(sample.parts, [section]);
  });
  await click(".ds-site-tree .ds-band button");
  await page.waitForSelector(partLink("Floating (Filter Bar)", "Branding (Button)"));
  assert.equal(await page.$('.ds-anatomy button[aria-expanded="false"]'), null);
  const actual = await page.$$eval('.ds-anatomy a[href*="path="]', (links, phone) => links.map(link => {
    const params = new URL(link.href).searchParams;
    if ((params.get("size") === "Mobile") !== phone) throw Error("Wrong viewport for " + link.href);
    return [params.get("section"), ...params.getAll("path")];
  }), phone);
  assert.equal(actual.length, expected.length);
  actual.forEach((path, i) => assert.deepEqual(path, expected[i], "Work tree link " + i));
  assert.equal(await page.$(partLink("Summary (Text)")), null);
  await click('.ds-anatomy ' + named("Collapse Work Index"));
  await page.waitForSelector('.ds-anatomy ' + named("Expand Work Index"));
  assert.equal(await page.$(partLink("Floating (Filter Bar)")), null);
  await click('.ds-anatomy ' + named("Expand Work Index"));
  await page.waitForSelector(partLink("Floating (Filter Bar)"));
  assert.equal(await page.$$eval(partLink("Global Header", "Contact (Mini Card)") + '[href*="component=mini-card"]',
    links => links.length), phone ? 0 : 2);
  const language = (phone ? partLink("Language (Switch)") : partLink("Bottom Rail", "Language (Switch)")) +
    '[href*="section=W3"][href*="component=switch"][href*="example=' + (phone ? "desktop-mobile-language-selector" : "sticky-language-switch-group") + '"]';
  assert.ok(await page.$(language), "The language editor belongs to the appropriate footer");
  return language;
}

async function siteTree() {
  await go("?view=tree");
  await page.waitForSelector(".ds-tree-root");
  const templates = await page.$$eval(".ds-template-links a small", counts => counts.map(n => Number(n.textContent)));
  assert.equal(templates.length, 6);
  assert.equal(templates.reduce((total, count) => total + count, 0), 45);
  assert.equal(await page.$eval(".ds-tree-root code", (el) => el.innerText), "/work/");
  assert.ok(await page.$eval(".ds-tree-root", (el) => getComputedStyle(el).color !== getComputedStyle(el).backgroundColor));
  await checkWorkTree(false);
  await click('.ds-tree-device button:last-child');
  await page.waitForSelector('.ds-tree-root[href*="size=Mobile"]');
  const language = await checkWorkTree(true);
  assert.ok(await page.$(partLink("Direct Contact (Callout)", "Telephone (Mini Card)") + '[href*="component=mini-card"]'));
  await click(language);
  await preview("desktop-mobile-language-selector");
  assert.match(await page.$eval(".ds-parent-link", el => el.href), /component=footer&size=Mobile/);
  await click(".ds-preview-foot .ds-inline-btn");
  const mobileFooter = await preview("work-archive-footer-cta");
  await mobileFooter.waitForSelector("footer .ll-part--lang-switch", { visible: true });
  assert.equal(await mobileFooter.evaluate(() => innerWidth), 390);
  await page.goBack();
  await page.waitForSelector('.ds-tree-root[href*="size=Mobile"]');
  await click('.ds-tree-device button:first-child');
  await page.waitForSelector('.ds-tree-root:not([href*="size=Mobile"])');
  await click('.ds-template-links a[href*="page=page-contact"]');
  await page.waitForSelector('.ds-tree-root[href*="component=contact-page"]');
  assert.deepEqual(await page.$$eval('.ds-anatomy a[href*="view=hierarchy"]', links =>
    links.map(link => new URL(link.href).searchParams.get("section"))), ["T1"]);
  await click('.ds-template-links a[href*="page=page-cases--"]');
  await page.waitForSelector(".ds-site-tree select");
  assert.equal(await page.$$eval(".ds-site-tree select option", options => options.length), 37);
  await page.select(".ds-site-tree select", "page-cases--ajax");
  await page.waitForFunction(() => document.querySelector(".ds-tree-root code")?.textContent === "/cases/ajax/");
  await click('.ds-anatomy a[href*="view=hierarchy"][href*="section=C1"][href*="slug=ajax"]');
  const edit = '.ds-preview-foot a[href*="component=hero"][href*="example=case-page-shell"][href*="from=page-cases--ajax"]';
  await page.waitForSelector(edit);
  await click(edit);
  const hero = await preview("case-page-shell");
  const source = '[data-source-file="cases--ajax.html"]';
  assert.ok(await hero.$(source));
  assert.match(await page.$eval(stage, (el) => el.title), /Ajax/);
  assert.match(await page.$eval(".ds-parent-link", (el) => el.href), /example=page-cases--ajax/);
  await click(".ds-prop-head button:nth-child(2)");
  assert.match(await page.$eval(".ds-detail", (el) => el.innerText), /cases--ajax\.html/);
  await click(".ds-preview-foot button.ds-inline-btn");
  assert.ok(await (await preview("page-cases--ajax")).$(source));
  await click(".ds-preview-foot button.ds-inline-btn");
  assert.ok(await (await preview("case-page-shell")).$(source));
}

async function allExamples(keys) {
  const seen = [];
  for (const key of keys) {
    await openStory(key);
    const ids = await page.$$eval(instanceSelect + " option", (nodes) => nodes.map((el) => el.value));
    assert.ok(ids.length, key + " has an example");
    for (const id of ids) {
      await page.select(instanceSelect, id);
      const frame = await preview(id);
      assert.equal(await frame.$eval("[data-preview-ready]", (root) => root.dataset.theme), theme, id);
      await frame.waitForFunction(() => {
        const node = document.querySelector("[data-component-preview-target], .replica-global-specimen");
        if (!node) return false;
        const rect = node.getBoundingClientRect();
        return rect.width > 0 && rect.height > 0 && rect.bottom > 0 && rect.top < innerHeight &&
          rect.left < innerWidth && rect.right > 0 && node.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true });
      });
      seen.push(id);
    }
    console.log(key, seen.length);
  }
  assert.equal(new Set(seen).size, seen.length);
  const inventory = new Set(catalog.inventory.map(item => item.id));
  assert.deepEqual(new Set(seen.filter(id => inventory.has(id))), inventory);
}

async function galleryStrips() {
  const gallery = await openStory("culture-gallery", "culture-image-gallery");
  const first = ".ll-section--gallery .js-webgl-slider-image";
  await gallery.waitForFunction(selector => document.querySelector(selector)?.getBoundingClientRect().left < innerWidth, {}, first);
  assert.equal(await gallery.$eval(first, node => getComputedStyle(node).maskImage), "none");
  const start = await gallery.$eval(first, node => node.getBoundingClientRect().left);
  await gallery.$eval(".ll-scroller", node => { node.scrollTop = (node.scrollHeight - node.clientHeight) / 2; });
  await gallery.waitForFunction((selector, start) => document.querySelector(selector).getBoundingClientRect().left < start - innerWidth, {}, first, start);
  assert.ok(await gallery.$eval(".ll-scroller", el => el.scrollWidth === el.clientWidth));
  await page.select(named("Viewport"), "Mobile");
  const phone = await preview("culture-image-gallery");
  const strip = ".ll-block--mobile-gallery-images .js-swiper";
  await phone.waitForSelector(strip, { visible: true });
  await phone.$eval(strip, node => { node.scrollLeft = node.scrollWidth; });
  await phone.waitForFunction(selector => document.querySelector(selector).scrollLeft > 0, {}, strip);
  await phone.waitForFunction(() => Number(document.querySelector(".ll-block--mobile-gallery-images")
    .style.getPropertyValue("--strip-progress")) > 0.95);

  await openStory("services", "what-we-do-section");
  await page.select(named("Viewport"), "Mobile");
  const services = await preview("what-we-do-section");
  const cards = '.js-swiper > [aria-label="Services"]';
  await services.waitForSelector(cards, { visible: true });
  const progressX = await services.$eval(".js-swiper .js-pagination", node => node.getBoundingClientRect().x);
  await services.$eval(cards, row => { row.scrollLeft = row.scrollWidth; });
  await services.waitForFunction(selector => {
    const row = document.querySelector(selector);
    const bounds = row.lastElementChild.getBoundingClientRect();
    return row.scrollLeft > 0 && bounds.left >= 0 && bounds.right <= innerWidth &&
      Number(row.parentElement.style.getPropertyValue("--strip-progress")) > 0.95;
  }, {}, cards);
  assert.equal(await services.$eval(".js-swiper .js-pagination", node => node.getBoundingClientRect().x), progressX);
  assert.ok(await services.$eval(".ll-scroller", el => el.scrollWidth === el.clientWidth));
}

async function sources() {
  await go("?view=source");
  await page.waitForSelector('[data-browser-ready="true"]');
  const frame = "[data-browser-preview]";
  const select = (name) => click(`[data-browser-result][data-entry-key="${name}"]`);
  async function ready(name, file, index = 0) {
    await page.waitForFunction((name, file, index) => {
      const root = document.querySelector("[data-browser-preview]")?.contentDocument?.querySelector('[data-preview-ready="true"]');
      const target = root?.querySelector("[data-component-preview-target]");
      return root?.dataset.sourceFamily === name && root.dataset.sourceFile === file &&
        root.dataset.sourceIndex === String(index) && !!document.querySelector(".ds-fields [data-control]") &&
        target?.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true });
    }, {}, name, file, index);
    return (await page.$(frame)).contentFrame();
  }
  const button = "parts/buttons/button";
  await select(button);
  await ready(button, "about-us.html");
  await page.select("[data-browser-page-select]", "contact.html");
  await ready(button, "contact.html");
  await click("[data-browser-isolate]");
  await (await ready(button, "contact.html")).waitForSelector(".preview-fragment");
  await type(control("text0", "input"), "New label");
  await click('[data-browser-theme="dark"]');
  await click('[data-browser-viewport="mobile"]');
  const edited = await ready(button, "contact.html");
  await edited.waitForFunction(() => document.querySelector('[data-theme="dark"] [data-component-preview-target]')?.textContent.includes("New label"));
  const previewLink = new URL(await page.$eval('.component-browser__selection-actions a[target="_blank"]', (el) => el.href));
  assert.equal(JSON.parse(previewLink.searchParams.get("args")).text0, "New label");
  await page.select("[data-browser-index-select]", "1");
  await ready(button, "contact.html", 1);
  assert.notEqual(await page.$eval(control("text0", "input"), (node) => node.value), "New label");
  if (flags.has("all")) {
    await go("?view=source");
    for (const family of catalog.families) {
      await select(family.component);
      await ready(family.component, family.pages[0].file);
    }
    console.log("Checked", catalog.families.length, "source families");
  }
}

async function mobile() {
  await page.setViewport({ width: 390, height: 844, isMobile: true, hasTouch: true });
  await go("?view=gallery");
  await assertFits();
  await page.click(named("Open navigation"));
  await page.waitForSelector('.ds[data-drawer="true"]');
  await page.waitForFunction(() => document.querySelector(".ds-side").getBoundingClientRect().left >= 0);
  await page.click('.ds-nav a[href="/library/?view=colors"]');
  await page.waitForSelector(".ds-color-grid");
  await assertFits();
  await page.click(named("Search components"));
  await type("dialog input", "Button");
  await page.keyboard.press("Enter");
  await preview("start-a-project-cta");
  await assertFits();
  await click(".ds-preview-foot button.ds-inline-btn");
  const buttonGroup = await preview("start-a-project-cta");
  await buttonGroup.waitForSelector("[data-preview-actions] [data-component-preview-target]", { visible: true });
  assert.equal(await buttonGroup.$$eval("[data-preview-actions] > a", items => items.length), 2);
  await go("?component=text&example=project-title&mode=context");
  const title = await preview("project-title");
  await title.waitForSelector("a.ll-block--case-item-title [data-component-preview-target]", { visible: true });
  await go("?component=contact-page");
  const contact = await preview("page-contact");
  await contact.waitForSelector(".js-mobile-video-room-button", { visible: true });
  assert.equal(await contact.$(".js-video-room-backdrop-video-item[src], .js-page-backdrop video[src]"), null,
    "the inactive camera does not load the full reel");
  assert.equal(await contact.$eval(".js-sticky-video-room video", video => video.getAttribute("poster")), "/library/sections/portrait.webp");
  assert.equal(await contact.$eval(".ll-section--contact", node => getComputedStyle(node, "::before").maskImage), "none");
  assert.ok(await contact.evaluate(() => {
    const rect = selector => document.querySelector(selector).getBoundingClientRect();
    return rect(".js-contact-title").top > rect(".replica-menu").bottom &&
      rect(".js-mobile-video-room-button").bottom <= innerHeight &&
      !document.querySelector(".replica-bottom-rail").classList.contains("is-visible");
  }));
  await clickPreview(contact, ".js-mobile-video-room-button");
  await contact.waitForSelector('[data-replica-camera-active="true"]');
  await contact.waitForSelector(".js-video-room-backdrop-video-item[src]");
  await page.waitForFunction(() => document.querySelector('[data-control="camera"] select')?.value === "Active");
  await choose("camera", "Inactive");
  await contact.waitForSelector('[data-replica-camera-active="false"]');
  await go("?component=project-row");
  const row = await preview("repeated-work-card");
  await row.waitForSelector(".js-case-item.is-replica-case-mobile");
  assert.equal(await page.$(control("state")), null);
  await page.select(named("Viewport"), "Laptop");
  await page.waitForSelector(control("state"));
  await (await preview("repeated-work-card")).waitForSelector('[data-replica-case-state="closed"]');
  await page.setViewport({ width: 320, height: 680, isMobile: true, hasTouch: true });
  await go("?view=gallery");
  await assertFits();
  assert.ok(await page.$eval(".ds-gallery-tools", tools => {
    const view = tools.querySelector(".ds-switch").getBoundingClientRect();
    const tabs = [...tools.querySelectorAll(".ds-filters a")].map(tab => tab.getBoundingClientRect());
    return view.bottom <= Math.max(...tabs.map(tab => tab.bottom)) + 2 &&
      tabs.every(tab => tab.right <= view.left || tab.bottom <= view.top);
  }), "gallery view controls fit alongside the last row of filters");
  await go("?view=spacing");
  await page.waitForSelector(".ds-scale-row i");
  await assertFits();
  assert.ok(await page.$$eval(".ds-scale-row", rows => rows.every(row => {
    const width = row.querySelector("i").getBoundingClientRect().width;
    const label = row.querySelector("code:last-of-type").innerText;
    return Math.abs(width - parseFloat(label)) < 1;
  })));

  // Long brand names, the numbered process steps and the shared contact
  // heading all have to fit before and after a resize.
  await page.setViewport({ width: 320, height: 760, isMobile: true, hasTouch: true });
  for (const id of ["page-contact", "page-services--marketing", "page-cases--youngcapital-next"]) {
    const url = new URL("preview/", base);
    url.search = new URLSearchParams({ id, view: "inventory", mode: "context", theme });
    await page.goto(url.href, { waitUntil: "domcontentloaded" });
    await page.waitForSelector('[data-preview-ready="true"]');
    await page.evaluate(() => document.fonts.ready);
    assert.ok(await page.$eval(".ll-scroller", root => root.scrollWidth <= root.clientWidth + 1), id + " fits at 320px");
  }
  const caseHeading = "h1.ll-display-rg";
  const wordFits = (selector) => {
    const word = document.querySelector(selector).querySelector(".replica-text-reveal-word");
    return word.textContent === "YoungCapital" && word.offsetWidth <= innerWidth - 32;
  };
  assert.ok(await page.evaluate(wordFits, caseHeading));
  await page.setViewport({ width: 430, height: 844, isMobile: true, hasTouch: true });
  await page.waitForFunction(selector => !document.querySelector(selector).style.fontSize, {}, caseHeading);
  assert.ok(await page.evaluate(wordFits, caseHeading));
}

try {
  console.log("Checking the gallery, preferences and keyboard search");
  const keys = await gallery();
  console.log("Checking live props, states, viewport, sharing and reset");
  await playground();
  console.log("Checking interactive fields, menus, project rows, disclosures, video and slides");
  await states();
  console.log("Checking immediate parents, expandable projects and floating category filters");
  await contexts();
  console.log("Checking Anatomy, Used in and full-page previews");
  await hierarchy();
  console.log("Checking the site tree and preserving the selected page across previews");
  await siteTree();
  console.log("Checking the studio gallery and mobile service cards");
  await galleryStrips();
  console.log("Checking measured design tokens and foundations");
  await foundations();
  if (flags.has("all")) {
    console.log("Checking all gallery examples in", theme, "mode");
    await allExamples(keys);
  }
  console.log("Checking source instances, live edits and standalone previews");
  await sources();
  console.log("Checking mobile navigation and search");
  await mobile();
  assert.deepEqual(errors, []);
  console.log("Design system QA passed.");
} catch (error) {
  console.error("Failed at", page.url(), errors);
  throw error;
} finally {
  await browser.close();
}
