import assert from "node:assert/strict";
import puppeteer from "puppeteer-core";

const base = new URL("/library/", process.env.LOCAL_BASE_URL || "http://localhost:3000");
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome", headless: true, args: ["--disable-dev-shm-usage"],
});
const page = await browser.newPage();
page.setDefaultTimeout(10000);
const errors = [];
page.on("pageerror", (error) => errors.push(error.message));
page.on("console", (msg) => {
  if (msg.type() === "error" && /hydration|hydrated|React error|Maximum update depth/i.test(msg.text())) errors.push(msg.text());
});
page.on("response", response => {
  if (response.status() >= 400 && response.url().startsWith(base.origin)) errors.push(response.url());
});
await page.setRequestInterception(true);
page.on("request", req => {
  const url = new URL(req.url());
  if (req.method() !== "GET" || url.protocol.startsWith("http") && url.origin !== base.origin) void req.abort();
  else void req.continue();
});

async function go(path) {
  await page.goto(new URL(path, base).href, { waitUntil: "domcontentloaded" });
}
async function replace(selector, value) {
  await page.waitForSelector(selector);
  await page.focus(selector);
  await page.keyboard.down("Control");
  await page.keyboard.press("a");
  await page.keyboard.up("Control");
  await page.keyboard.type(value);
}

const edit = name => '[aria-label="Edit ' + name + '"]';
async function drill(...parts) {
  for (const name of parts.slice(0, -1)) {
    await page.waitForSelector(edit(name));
    const toggle = await page.$('[aria-label="Expand ' + name + '"]');
    if (toggle) await toggle.click();
  }
  const last = edit(parts.at(-1));
  await page.waitForSelector(last);
  await page.click(last);
}

const stage = ".ds-part-stage[data-crop] iframe";
async function label(...path) {
  await drill(...path);
  await page.waitForSelector(stage);
  await page.waitForSelector('[data-control="content"] input');
  assert.deepEqual(new URL(page.url()).searchParams.getAll("path"), path);
  assert.equal(await page.$eval("h1", el => el.textContent), "Text");
  await replace('[data-control="content"] input', "Test label");
  await page.waitForFunction(sel => document.querySelector(sel)?.contentDocument.body.textContent.includes("Test label"), {}, stage);
  await page.click(".ds-preview-foot button");
  await page.waitForSelector(".ds-part-stage:not([data-crop]) iframe");
  await page.waitForFunction(() => document.querySelector(".ds-part-stage iframe").contentDocument.body.textContent.includes("Test label"));
  await page.click(".ds-preview-foot button");
  await page.waitForSelector(stage);
}

async function fits() {
  assert.ok(await page.evaluate(() => [...document.querySelectorAll(".ds-workspace, .ds-main, .ds-playground, .ds-compare")]
    .every(n => n.scrollWidth <= n.clientWidth + 1)), "No horizontal overflow at " + page.url());
}

try {
  await page.setViewport({ width: 1440, height: 900 });
  const gallery = '.ds-gallery .ds-card[aria-label="Explore Button"]';
  async function checkGallery() {
    await page.waitForSelector(gallery);
    assert.equal(new URL(page.url()).href, base.href);
    assert.equal(await page.$$eval(".ds-gallery-section", groups => groups.length), 4);
    assert.equal(await page.$(".ds-playground"), null);
  }

  async function checkSectionsLink() {
    if (page.viewport().hasTouch) {
      await page.click('[aria-label="Open navigation"]');
      await page.waitForSelector('[aria-label="Open navigation"][aria-expanded="true"]');
    }
    const nav = ".ds-nav > .ds-nav-group:first-child > a";
    assert.deepEqual(await page.$$eval(nav, links => links.map(a => a.getAttribute("href"))), [
      "/library/?view=hierarchy", "/library/?view=gallery", "/library/sections/",
    ]);
    const viewer = '.ds-nav a[href="/library/sections/"]';
    assert.deepEqual(await page.$$eval(viewer, links => links.map(a => a.textContent.trim())), ["Sections Viewer"]);
    await page.locator(viewer).click();
    await page.waitForSelector(".ks-logo");
    assert.equal(new URL(page.url()).pathname, "/library/sections/");
    await page.click(".ks-logo");
    await checkGallery();
  }

  console.log("Checking the library home and the way back from an editor and a section");
  await go("");
  await checkGallery();
  await checkSectionsLink();
  await page.click(gallery);
  await page.waitForSelector("[data-styles]");
  await page.click(".ds-brand");
  await checkGallery();
  await go("sections/?section=H2");
  await page.click(".ks-logo");
  await checkGallery();
  await go("sections/?section=C1&example=ajax");
  await page.click(".ks-inspect");
  await page.waitForSelector('.ds-part-stage iframe[src*="example=ajax"]');
  await page.click(".ds-home");
  await checkGallery();

  console.log("Checking live styles and preserving edits when changing style");
  await go("?component=button");
  const choices = "[data-styles] select";
  await page.waitForSelector('.ds-compare-item iframe[src*="id=next-step-action"]');
  assert.equal(await page.$$eval(choices + " option", items => items.length), 7);
  await replace('[data-control="text0"] input', "Continue");
  await page.waitForFunction(() => document.querySelector('.ds-compare-item iframe[src*="id=next-step-action"]')
    ?.contentDocument.body.textContent.includes("Continue"));
  await page.select(choices, "next-step-action");
  await page.waitForFunction(() => document.querySelector(".ds-preview-panel iframe")?.contentDocument
    ?.querySelector(".replica-solid-button")?.textContent.includes("Continue"));
  await go("?component=link");
  await page.waitForSelector(choices);
  assert.equal(await page.$$eval(choices + " option", items => items.length), 9);

  console.log("Checking List styles and editable text across style changes");
  await go("?component=list");
  const items = '[data-control="items"] textarea';
  const titleInput = '[data-control="label"] input';
  const content = "Research\nDesign\nTesting";
  const checkList = async (id, title) => {
    await page.waitForFunction((id, items, content, title) => {
      const doc = document.querySelector(".ds-preview-panel iframe")?.contentDocument;
      const preview = doc?.querySelector(`[data-inventory-id="${id}"][data-preview-ready="true"]`);
      if (!preview || document.querySelector(items)?.value !== content) return false;
      const rows = [...preview.querySelectorAll('[role="listitem"]')];
      return rows.map(row => row.textContent.trim()).join("\n") === content && (!title || preview.textContent.includes(title));
    }, {}, id, items, content, title);
  };
  await page.waitForSelector(items);
  assert.deepEqual(await page.$$eval(choices + " option", options => options.map(o => o.textContent)), ["Plain", "Titled"]);
  assert.equal(await page.$(titleInput), null);
  await replace(items, content);
  await checkList("process-capability-list");
  await page.select(choices, "service-capability-list");
  await checkList("service-capability-list");
  await replace(titleInput, "Planning");
  await checkList("service-capability-list", "Planning");
  await page.select(choices, "process-capability-list");
  await checkList("process-capability-list");
  assert.equal(await page.$(titleInput), null);

  await go("?view=gallery");
  await page.waitForSelector(".ds-live iframe");
  assert.equal(await page.$('img[src*="/library/parts/"], img[src*="/library/covers/"]'), null);

  if (process.argv.includes("--all")) {
    const types = await page.$$eval(".ds-gallery .ds-card", cards => cards.filter(a =>
      !["Pages", "Sections"].includes(a.closest("ul").dataset.level)).map(a => [a.href, a.querySelector(".ds-card-name").textContent]));
    for (const [href, name] of types) {
      await go(href);
      await page.waitForSelector(".ds-type-notes");
      assert.equal(await page.$eval("h1", h => h.textContent), name);
      assert.deepEqual(await page.$$eval(".ds-type-notes dt", nodes => nodes.map(n => n.textContent)),
        ["Appearance", "Behavior", "Content"]);
      await page.waitForFunction(() => !!document.querySelector(".ds-part-stage[data-crop]") ||
        !!document.querySelector(".ds-stage iframe")?.contentDocument?.querySelector("[data-preview-ready=true]"));
      await fits();
      console.log("Checked live reference", name);
    }
  }

  console.log("Checking metric anatomy, source descriptions and service placement");
  await go("?component=detail-list&example=website-performance-metrics-variant");
  await page.waitForSelector(".ds-anatomy > strong");
  assert.match(await page.$eval(".ds-anatomy > strong", el => el.textContent), /Metrics \(Detail List\)/);
  const placements = await page.$$eval(".ds-paths a", links => links.map(link => link.href));
  assert.equal(placements.length, 2);
  for (const href of placements) {
    assert.equal(new URL(href).searchParams.get("section"), "S3");
    assert.equal(new URL(href).searchParams.get("slug"), "websites");
  }
  await page.click(".ds-prop-head button:nth-child(2)");
  await page.waitForSelector(".ds-detail");
  const [behavior, expectedContent] = await page.$$eval(".ds-type-notes dd", rows => rows.slice(1).map(r => r.textContent));
  const description = await page.$eval(".ds-detail", el => el.textContent);
  assert.ok(description.includes(expectedContent) && description.includes(behavior));

  console.log("Checking both directions of editing on standalone form controls");
  for (const [type, tag] of [["Input", "input"], ["Text Area", "textarea"]]) {
    await go("?" + new URLSearchParams({ part: type }));
    await page.waitForSelector(stage);
    assert.equal(await page.$eval("h1", el => el.textContent), type);
    const inspector = '[data-control="value"] ' + tag;
    const active = ".replica-brief__field.is-active " + tag;
    await replace(inspector, "Example");
    await replace('[data-control="placeholder"] input', "Enter a response");
    await page.waitForFunction((s, control) => {
      const node = document.querySelector(s).contentDocument.querySelector(control);
      return node?.value === "Example" && node.placeholder === "Enter a response";
    }, {}, stage, active);
    const frame = await (await page.$(stage)).contentFrame();
    await frame.focus(active);
    await page.keyboard.press("End");
    await page.keyboard.type(" answer");
    await page.waitForFunction(s => document.querySelector(s).value === "Example answer", {}, inspector);
    await page.click(".ds-preview-foot button");
    await page.waitForSelector(".ds-part-stage:not([data-crop]) iframe");
    assert.ok(await frame.$eval(active, input => input.labels[0].textContent.trim()));
  }

  console.log("Checking keyboard seeking on the public homepage");
  await go("/");
  await page.waitForSelector(".replica-loader", { hidden: true });
  await page.locator(".replica-source-sticky-stack .js-toggle-showreel").click();
  const seek = '.replica-video-modal [role="slider"][aria-label="Seek video"]';
  await page.waitForSelector(seek);
  // A static host may need to finish loading a seekable copy of the clip.
  await page.waitForFunction(selector => {
    const video = document.querySelector(".replica-video-modal video");
    return video.seekable.length && video.seekable.end(0) > 5 &&
      Number(document.querySelector(selector).getAttribute("aria-valuemax")) > 5;
  }, {}, seek);
  await page.$eval(".replica-video-modal video", video => video.pause());
  await page.focus(seek);
  for (const [key, seconds] of [["Home", 0], ["ArrowRight", 5], ["ArrowLeft", 0]]) {
    await page.keyboard.press(key);
    await page.waitForFunction((selector, seconds) => {
      const slider = document.querySelector(selector);
      const video = document.querySelector(".replica-video-modal video");
      return !video.seeking && Math.abs(video.currentTime - seconds) < .05 &&
        slider.hasAttribute("aria-valuenow") && Math.abs(Number(slider.getAttribute("aria-valuenow")) - seconds) < .05;
    }, {}, seek, seconds);
  }
  await page.keyboard.press("Escape");
  await page.waitForSelector(".replica-video-modal", { hidden: true });

  console.log("Checking video, nested playback controls and the shared reference");
  await go("?component=showreel&mode=context");
  await page.waitForFunction(() => !!document.querySelector(".ds-preview-panel iframe")
    ?.contentDocument?.querySelector('.replica-video-modal[role="dialog"]'));
  await go("?component=showreel");
  await page.waitForSelector(".ds-anatomy .ds-branch");
  assert.deepEqual(await page.$$eval(".ds-anatomy > ul > li > .ds-branch > a", nodes => nodes.map(n => n.textContent)),
    ["Showreel (Video)", "Playback", "Close (Button)"]);
  await page.click('[aria-label="Expand Playback"]');
  await page.click('[aria-label="Expand Seek (Slider)"]');
  for (const name of ["Track", "Fill"]) {
    const href = await page.$eval('.ds-branch a[href*="path=' + name + '"]', a => a.href);
    assert.equal(new URL(href).searchParams.get("view"), "hierarchy");
    assert.ok(!new URL(href).searchParams.has("part"));
  }
  const fill = await page.$eval('.ds-branch a[href*="path=Fill"]', a => a.href);
  await page.click('[aria-label="Expand Timecode (Clock)"]');
  await page.waitForSelector('.ds-branch a[href*="path=Time+%28Text%29"]');
  // The sticky breadcrumb can cover a summary that is barely in the viewport.
  await page.$eval(".ds-type-notes summary", el => el.scrollIntoView({ block: "center" }));
  await page.click(".ds-type-notes summary");
  await page.waitForSelector(".ds-type-notes details[open]");
  assert.ok(await page.$('.ds-type-notes a[href*="ui.shadcn.com/docs/components/base/slider"]'));
  await page.locator('.ds-type-notes a[href="/library/?component=video"]').click();
  await page.waitForSelector('[aria-label="Video reference"]');
  assert.equal(await page.$(".ds-anatomy .ds-branch"), null);

  await go(fill);
  await page.waitForFunction(() => document.querySelector('.ks-part .ks-name[aria-pressed="true"]')?.textContent.trim() === "Fill"
    && !!document.querySelector(".ds-part-stage iframe")?.contentDocument?.querySelector(".section-spotlight"));
  assert.equal(await page.$(edit("Fill")), null);
  assert.ok(await page.$(edit("Seek (Slider)")));

  console.log("Checking two paths to the same Text element and editing in context");
  await go("?view=hierarchy");
  await label("Global Header", "Contact (Mini Card)", "Get in Touch (Text)");
  await go("?view=hierarchy&section=H6");
  await label("Project Enquiry", "Action Group", "Start a Project (Button)", "Start a Project (Text)");

  console.log("Checking a nested part in a different expanded project");
  await go("?view=hierarchy&section=H2");
  await page.waitForSelector(edit("Featured (Project List)"));
  const expandList = await page.$('[aria-label="Expand Featured (Project List)"]');
  if (expandList) await expandList.click();
  await page.waitForSelector(edit("Moov (Project Row)"));
  await page.$eval(edit("Moov (Project Row)"), node => node.parentElement.querySelector(".ks-name").click());
  await page.waitForSelector(edit("Summary (Text)"));
  await page.click(edit("Summary (Text)"));
  await page.waitForSelector(stage);
  assert.match(await page.$eval('[data-control="content"] input', input => input.value), /Moov/i);
  assert.ok(new URL(page.url()).searchParams.getAll("path").includes("Moov (Project Row)"));

  console.log("Checking the shared Mini Card editor and each style");
  await go("?component=mini-card");
  await page.waitForSelector(choices);
  assert.equal(await page.$eval("h1", el => el.textContent), "Mini Card");
  assert.deepEqual(await page.$$eval(choices + " option", items => items.map(it => it.textContent)),
    ["Floating", "Inline", "Slide", "Disclosure"]);
  await page.waitForSelector('.ds-compare-item iframe[src*="id=section-thumbnail-item"]');
  await page.select(choices, "telephone");
  const specimen = ".ds-preview-panel iframe";
  const checkSpecimen = selector => page.waitForFunction((frame, target) =>
    !!document.querySelector(frame)?.contentDocument?.querySelector(target), {}, specimen, selector);
  await checkSpecimen('.ll-block--contact-card[href^="tel:"]');
  await page.select(choices, "hero-reel");
  await checkSpecimen(".js-sticky-item .js-title-toggle");
  await page.waitForSelector('[data-control="state"] select');
  await page.select('[data-control="state"] select', "Collapsed");
  await checkSpecimen('.js-sticky-item[data-replica-collapsed="true"] .js-title-toggle[aria-expanded="false"]');
  await page.waitForFunction(selector => document.querySelector(selector)?.contentDocument
    ?.querySelector(".js-sticky-item .js-children-container")?.getBoundingClientRect().height === 0, {}, specimen);
  assert.equal(await page.$eval(".ds-anatomy", el => el.textContent.includes("Open Showreel (Button)")), false);
  await page.select('[data-control="state"] select', "Expanded");
  await checkSpecimen('.js-sticky-item[data-replica-collapsed="false"] .js-title-toggle[aria-expanded="true"]');
  // The preview scales the desktop frame to fit. Click the rendered position
  // after the disclosure has stopped moving, including that transform.
  await page.waitForFunction(selector => document.querySelector(selector)?.contentDocument
    ?.querySelector(".js-sticky-item .js-children-container")?.style.height === "", {}, specimen);
  const point = await page.$eval(specimen, frame => {
    const outer = frame.getBoundingClientRect();
    const inner = frame.contentDocument.querySelector(".js-title-toggle").getBoundingClientRect();
    return [outer.x + (inner.x + inner.width / 2) * outer.width / frame.clientWidth,
      outer.y + (inner.y + inner.height / 2) * outer.height / frame.clientHeight];
  });
  await page.mouse.click(...point);
  await page.waitForFunction(() => document.querySelector('[data-control="state"] select')?.value === "Collapsed");
  await page.select(choices, "section-thumbnail-item");
  await checkSpecimen('.js-pitchdeck-thumbnail[aria-current="true"]');
  assert.equal(await page.$eval(choices, el => el.value), "section-thumbnail-item");
  await page.waitForSelector('[data-control="current"] input', { visible: true });
  await page.click('[data-control="current"] input');
  await checkSpecimen(".js-pitchdeck-thumbnail:not([aria-current])");
  await page.$eval(specimen, frame => frame.contentDocument.querySelector(".js-pitchdeck-thumbnail").click());
  await checkSpecimen('.js-pitchdeck-thumbnail[aria-current="true"]');
  await go("?view=hierarchy&section=P0");
  await drill("Contents (Disclosure)", "What We Do (Mini Card)");
  await page.waitForFunction(selector => document.querySelector(selector)?.contentDocument
    ?.querySelector(".js-pitchdeck-thumbnail")?.textContent.trim().toLowerCase() === "what we do", {}, specimen);
  assert.equal(await page.$eval(choices, el => el.value), "section-thumbnail-item");
  assert.ok(await page.$eval(".ds-anatomy", el => el.textContent.includes("What We Do (Text)")));
  await page.click(".ds-preview-foot button");
  await checkSpecimen(".js-pitchdeck-thumbnail:nth-child(3)[aria-current=true]");
  await go("?view=hierarchy&section=P0");
  await page.waitForSelector(edit("Contents (Disclosure)"));
  // Compare both layouts at the same 16px root size. The replica scales
  // its root font with the viewport. The slide's corner radius stays fixed.
  const dimensions = (frame, selector) => {
    const element = frame.contentDocument.querySelector(selector);
    const css = node => frame.contentWindow.getComputedStyle(node);
    const root = parseFloat(css(frame.contentDocument.documentElement).fontSize);
    const style = css(element);
    return [style.width, style.height, css(element.querySelector("img")).width, style.gap,
      style.paddingLeft, css(element.querySelector("span:last-child")).fontSize]
      .map(value => Math.round(parseFloat(value) * 16 / root));
  };
  const slide = await page.$eval(".ds-part-stage iframe", dimensions, ".replica-pitchdeck__thumbs button");
  console.log("Slide Mini Card", slide);
  assert.deepEqual(slide, [168, 50, 28, 20, 12, 10]);
  await go("?view=hierarchy&section=H1");
  await page.waitForSelector(edit("Global Header"));
  const contact = await page.$eval(".ds-part-stage iframe", dimensions, ".replica-contact-card");
  console.log("Floating Mini Card", contact);
  assert.deepEqual(contact, [160, 50, 28, 20, 11, 10]);
  await go("?view=hierarchy&section=P0");
  await page.waitForSelector(edit("Contents (Disclosure)"));
  await page.$eval(".ds-part-stage iframe", frame => frame.contentDocument.querySelectorAll(".replica-pitchdeck__thumbs button")[1].click());
  await page.waitForFunction(() => new URL(location.href).searchParams.get("section") === "P2");

  console.log("Checking one outlined style, instance switching and the correct service destinations");
  await go("?component=card");
  await checkSpecimen('.ll-block--service-card a[href="/services/branding/"]');
  assert.equal(await page.$eval("h1", el => el.textContent), "Card");
  assert.equal(await page.$(choices), null);
  assert.deepEqual(await page.$$eval(".ds-instances optgroup", groups => groups.map(g => g.label)), ["Outlined"]);
  for (const [id, title, slug] of [["card-websites", "Digital", "websites"], ["card-marketing", "Marketing", "marketing"]]) {
    await page.click(".ds-instances summary");
    await page.select(".ds-instances select", id);
    await checkSpecimen('.ll-block--service-card a[href="/services/' + slug + '/"]');
    assert.deepEqual(await page.$$eval(".ds-anatomy > ul > li > .ds-branch > a", links => links.map(a => a.textContent)),
      [title + " (List)", title + " (Link)"]);
    await page.click('[aria-label="Expand ' + title + ' (List)"]');
    const [heading, ...lines] = await page.$$eval(".ds-anatomy li > ul .ds-branch a", links => links.map(a => a.textContent));
    assert.equal(heading, title + " (Text)");
    assert.ok(lines.length > 0 && lines.every(name => name.endsWith(" (Text)")));
  }
  await page.click(".ds-instances summary");
  await page.select(".ds-instances select", "quote");
  await checkSpecimen(".ll-block--testimonial-card img");
  assert.deepEqual(await page.$$eval(".ds-anatomy .ds-branch a", items => items.map(a => a.textContent)),
    ["Speaker (Image)", "Role (Text)", "Quote (Text)"]);
  assert.equal(await page.$(".ds-branch [aria-label^='Expand Role']"), null);
  await go("?view=hierarchy&section=H3&size=Mobile");
  await drill("Capabilities (List Group)", "Marketing (Card)");
  await checkSpecimen('.ll-block--service-card a[href="/services/marketing/"]');
  await replace('[data-control="text0"] input', "Campaigns");
  await page.click(".ds-preview-foot button");
  await page.waitForFunction(selector => {
    const f = document.querySelector(selector);
    const card = f?.contentDocument.querySelector(".swiper-wrapper .ll-block--service-card[data-component-preview-target]");
    if (!card || !card.textContent.includes("Campaigns")) return false;
    const box = card.getBoundingClientRect();
    return box.left >= 0 && box.right <= f.contentWindow.innerWidth;
  }, {}, specimen);
  await go("?view=hierarchy&section=S3");
  await label("Testimonial (Card)", "Role (Text)");
  await go("?view=hierarchy&section=H3&size=Mobile");
  await label("Capabilities (List Group)", "Digital (Card)", "Digital (List)", "Digital (Text)");

  console.log("Checking invalid routes never select a different editor");
  for (const route of [
    "?view=saved",
    ...["header", "rail", "navigation", "button-group", "team", "language-selector", "brief"].map(key => "?component=" + key),
    "?part=Header", "?part=Utility+Footer", "?part=Navigation", "?part=Actions", "?part=Team",
    "?part=Language+Selector", "?part=Form",
    "sections/?section=H1&part=Header",
    "sections/?section=H1&part=Global+Header&part=Navigation+(Mini+Card)",
    ...["language","tags","team-member","studio","toggle","tabs","service-tab","gallery-link","thumbnails","socials","status", "icon-button", "playback", "heading", "label", "input", "text-area", "media", "avatar", "list-item", "capabilities", "logo", "metric", "metrics", "direct", "logos", "contact"]
      .map(key => "?component=" + key),
    "?category=Primitives", "?category=Component+groups",
    "?part=Language+Switcher", "?component=language-switcher", "?part=Pagination", "?part=Team+Member", "?part=Tag+Group", "?part=Slide", "?part=Control+Group",
    "?part=Heading", "?part=Label", "?part=Indicator", "?part=Playback", "?part=Lower+Block",
    "?part=Confirmation", "?part=Icon+Button", "?part=Text+Field", "?part=Textarea", "?part=Track",
    "?part=Avatar",
    "?part=List+Item",
    "?part=Service+Column",
    "?part=Logo",
    "?part=Metric",
    "?part=Metrics",
    "?part=Direct+Contact",
    "?part=Logos",
    "?part=Contact",
    "?part=Capabilities",
    "?component=list&example=capability-item",
    "sections/?section=H1&part=Global+Header&part=Contact+(Mini+Card)&part=Lars+(Avatar)",
    "?component=service-card",
    "?component=button&example=G43",
    "?component=mini-card&section=H1&path=Missing&path=Contact+(Mini+Card)",
    "?category=Compositions",
    "?view=hierarchy&open=G2",
    "?view=tree&page=page-cases--10-10",
    "?view=tree&page=S01",
    "sections/?section=A1",
    "sections/?section=C1&example=10-10",
    "sections/?section=H1&part=Global+Header&part=Contact+(Contact+Card)",
    "?group=buttons",
    "?part=Slide+Button",
    "?component=button&example=schedule-a-call-cta",
    "?part=Text&section=H1&path=Global+Header&path=Contact+(Contact+Card)&path=Get+in+Touch+(Text)",
  ]) {
    await go(route);
    await page.waitForSelector('.ds-missing a[href*="view=gallery"]');
    assert.equal(await page.$(".ds-playground"), null, route);
    assert.equal(page.url(), new URL(route, base).href);
  }
  await page.click('.ds-missing a[href*="view=gallery"]');
  await page.waitForSelector(".ds-card");

  console.log("Checking project selection, mobile navigation and gallery");
  await go("?view=hierarchy&section=C1&slug=youngcapital-next");
  await page.waitForSelector('.ds-part-stage iframe[src*="example=youngcapital-next"]');
  await page.setViewport({ width: 375, height: 800, isMobile: true, hasTouch: true });
  for (const path of ["?component=button", "?view=hierarchy", "?part=Text", "?view=gallery"]) {
    await go(path);
    await page.waitForSelector(path.includes("gallery") ? ".ds-live iframe" :
      path.includes("hierarchy") ? edit("Global Header") : path.includes("Text") ? stage : "[data-styles]");
    await fits();
    if (!path.includes("gallery")) {
      await page.click(".ds-home");
      await checkGallery();
    }
  }
  await checkSectionsLink();
  assert.deepEqual([...new Set(errors)], []);
  console.log("Live Playground checks passed");
} catch (error) {
  console.error("Failed at", page.url(), errors.slice(0, 4));
  throw error;
} finally {
  await browser.close();
}
