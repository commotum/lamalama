import assert from "node:assert/strict";
import puppeteer from "puppeteer-core";
import { checkProjects } from "./project-sections-qa.mjs";
import { checkAboutContact } from "./about-contact-qa.mjs";
import { checkOverlays } from "./overlays-qa.mjs";

const base = new URL("/library/sections/", process.env.LOCAL_BASE_URL || "http://localhost:3000/");
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome",
  headless: true, args: ["--disable-dev-shm-usage"],
});
const page = await browser.newPage();
page.setDefaultTimeout(15000);
const errors = [];
page.on("pageerror", (error) => errors.push(error.message));
page.on("response", (response) => {
  if (response.status() >= 400 && response.url().startsWith(base.origin)) errors.push(response.url());
});
await page.setRequestInterception(true);
page.on("request", (req) => {
  const url = new URL(req.url());
  if (url.protocol.startsWith("http") && url.origin !== base.origin) void req.abort();
  else void req.continue();
});

async function ready(id) {
  await page.waitForFunction((id) => {
    const section = document.querySelector(".ks-section[aria-current] .ks-id")?.textContent;
    const frame = document.querySelector("iframe")?.contentDocument?.querySelector(".section-frame");
    return id === section && frame?.dataset.sectionReady === "true" &&
      document.querySelector(".ks-parts .ks-name");
  }, {}, id);
}

async function visit(id, phone = false) {
  await page.mouse.move(2, 2);
  const url = new URL(base);
  url.searchParams.set("section", id);
  if (phone) url.searchParams.set("size", "phone");
  assert.equal((await page.goto(url.href, { waitUntil: "domcontentloaded" })).status(), 200);
  await ready(id);
}

async function part(name) {
  const handle = await page.evaluateHandle((name) =>
    [...document.querySelectorAll(".ks-name")].find((item) => item.textContent.trim() === name), name);
  assert.ok(handle.asElement(), "Missing part " + name);
  return handle.asElement();
}

async function checkAperture(selector, paddingRem) {
  await page.waitForFunction((selector, paddingRem) => {
    const doc = document.querySelector("iframe").contentDocument;
    const spot = doc.querySelector(".section-spotlight:not(.section-spotlight--split)")?.getBoundingClientRect();
    const box = doc.querySelector(selector)?.getBoundingClientRect();
    if (!spot?.width || !spot.height || !box) return false;
    const gaps = [box.left - spot.left, box.top - spot.top, spot.right - box.right, spot.bottom - box.bottom];
    if (paddingRem == null) return gaps.every((gap) => gap >= -1);
    const padding = paddingRem * parseFloat(doc.defaultView.getComputedStyle(doc.documentElement).fontSize);
    return gaps.every((gap) => Math.abs(gap - padding) < 1);
  }, {}, selector, paddingRem);
}

async function cleared() {
  await page.waitForFunction(() => !document.querySelector("iframe").contentDocument
    .querySelector(".section-spotlight, [data-spot-dim], [data-spot-layer]"));
}

async function rows(parent) {
  return page.evaluate((name) => {
    const list = name
      ? [...document.querySelectorAll(".ks-name")].find((item) => item.textContent.trim() === name)?.closest("li")?.querySelector(":scope > ul")
      : document.querySelector(".ks-parts");
    return [...(list?.querySelectorAll(":scope > li > .ks-part .ks-name") ?? [])].map((el) => el.textContent.trim());
  }, parent);
}

async function expand(name) {
  const button = await page.$('[aria-label="Expand ' + name + '"]');
  if (button) await button.click();
  assert.ok((await rows(name)).length, "No children under " + name);
}

const contactCard = "Contact (Mini Card)";
const telephone = "Telephone (Mini Card)";
const social = "Social Links (Link Group)";
const language = "Language (Switch)";
const bottomRailLabels = ["Divider", "Team Size (Text)", "Location (Text)", "Local Time (Clock)", social, language];
const disclosure = "Expand / Collapse (Button)";
const lowerParts = ["Hero Statement", "Supporting Copy (Text)"];

async function checkLowerBlock() {
  await page.waitForFunction(() => {
    const doc = document.querySelector("iframe").contentDocument;
    const light = doc.querySelector(".section-spotlight:not(.section-spotlight--split)")?.getBoundingClientRect();
    if (!light || light.top < doc.querySelector(".replica-menu__topline").getBoundingClientRect().bottom) return false;
    if (light.bottom > doc.querySelector(".replica-bottom-rail").getBoundingClientRect().top) return false;
    return [".ll-section--hero_extended .ll-part--label", "h1", ".ll-section--hero_extended p"]
      .every((selector) => {
        const box = doc.querySelector(selector).getBoundingClientRect();
        return light.left <= box.left + 1 && light.top <= box.top + 1 &&
          light.right >= box.right - 1 && light.bottom >= box.bottom - 1;
      });
  });
  assert.equal(new URL(page.url()).searchParams.get("section"), "H1");
}

async function checkSocialLinks() {
  await expand(social);
  assert.deepEqual(await rows(social), ["Follow Us (Text)", "Instagram (Link)", "LinkedIn (Link)"]);
  for (const name of ["Instagram (Link)", "LinkedIn (Link)"]) {
    await expand(name);
    assert.deepEqual(await rows(name), [name.replace("(Link)", "(Text)"), "Plus (Icon)"]);
  }
}

async function checkLanguage(selector) {
  if (page.viewport().hasTouch) await tapPart(language);
  else await (await part(language)).hover();
  await page.waitForFunction((selector) => {
    const doc = document.querySelector("iframe").contentDocument;
    const control = doc.querySelector(selector);
    const spot = doc.querySelector(".section-spotlight")?.getBoundingClientRect();
    const first = control.querySelector(".js-first-label").getBoundingClientRect();
    const last = control.querySelector(".js-second-label").getBoundingClientRect();
    return spot && Math.abs(first.left - spot.left - 5) < 1 && Math.abs(spot.right - last.right - 5) < 1;
  }, {}, selector);
  await expand(language);
  const options = ["English (Link)", "Toggle (Link)", "Dutch (Link)"];
  assert.deepEqual(await rows(language), options);
}

async function tapPart(name) {
  const target = await part(name);
  // The sticky section heading can cover the first partially visible row.
  await target.evaluate((el) => el.scrollIntoView({ block: "center" }));
  await target.tap();
  await page.waitForFunction((el) => el.getAttribute("aria-pressed") === "true", {}, target);
}

async function checkPhoneParts() {
  await visit("T1", true);
  await checkSocialLinks();
  await tapPart("Follow Us (Text)");
  await checkAperture(".js-follow-us-label");
  await tapPart("Plus (Icon)");
  await checkAperture(".js-socials-link .js-plus");
  await checkLanguage(".js-lang-switch-contact");
  await tapPart("Dutch (Link)");
  await checkAperture(".js-lang-switch-contact .js-second-label");
  await visit("H6", true);
  await expand("Direct Contact (Callout)");
  await tapPart(telephone);
  await checkAperture('footer .ll-block--contact-card[href^="tel:"]', .5);
  await expand("Bottom Rail");
  assert.deepEqual(await rows("Bottom Rail"), bottomRailLabels.slice(0, 3));
  assert.ok((await rows()).includes(language), "The inline switch belongs to the Page Footer");
  await checkLanguage("footer .ll-part--lang-switch");
  await tapPart("English (Link)");
  await checkAperture("footer .ll-part--lang-switch .js-first-label");
}

async function checkGlobalHeader() {
  await (await part("Global Header")).hover();
  await page.waitForFunction(() => document.querySelector("iframe").contentDocument.querySelector(".section-spotlight--split"));
  const checks = await page.$eval("iframe", (frame) => {
    const doc = frame.contentDocument;
    const spot = doc.querySelector(".section-spotlight");
    const menu = doc.querySelector(".replica-menu__topline").getBoundingClientRect();
    const card = doc.querySelector(".replica-contact-card").getBoundingClientRect();
    const stack = doc.querySelector(".replica-source-sticky-stack > .js-sticky-item").getBoundingClientRect();
    // Hit-test the rounded cutouts on both sides of their half-rem margins.
    spot.style.pointerEvents = "auto";
    const probe = (x, y) => doc.elementFromPoint(x, y) === spot;
    const padding = parseFloat(frame.contentWindow.getComputedStyle(doc.documentElement).fontSize) / 2;
    const perimeter = (box, gap) => {
      const x = box.left + box.width / 2;
      const y = box.top + box.height / 2;
      return [probe(box.left - gap, y), probe(x, box.top - gap), probe(box.right + gap, y), probe(x, box.bottom + gap)];
    };
    const result = {
      litInside: [menu, card].every((box) => perimeter(box, padding - 1).every((dim) => !dim)),
      dimOutside: [menu, card].every((box) => perimeter(box, padding + 1).every(Boolean)),
      rounded: [menu, card].every((box) => probe(box.left - padding + .5, box.top - padding + .5)),
      dimBetween: probe((menu.right + card.left) / 2, menu.top + menu.height / 2),
      dimStackCenter: probe(stack.left + stack.width / 2, stack.top + stack.height / 2),
    };
    spot.style.pointerEvents = "";
    return result;
  });
  assert.deepEqual(checks, { litInside: true, dimOutside: true, rounded: true, dimBetween: true, dimStackCenter: true });
}

async function checkNavigation() {
  await visit("H1");
  const stills = () => page.$eval("iframe", (frame) => {
    const doc = frame.contentDocument;
    return [".js-backdrop-video-item video", ".replica-source-sticky-stack video"].map((selector) => {
      const video = doc.querySelector(selector);
      return video.getAttribute("src") ?? video.getAttribute("poster");
    });
  });
  assert.deepEqual(await stills(), ["/library/sections/landing.webp", "/library/sections/portrait.webp"]);
  assert.deepEqual(await rows(), [
    "Global Header", "Sticky Stack", "Lower Block", "Bottom Rail", "Showreel (Backdrop)",
  ]);
  assert.deepEqual(await rows("Lower Block"), lowerParts);
  await cleared();
  assert.deepEqual(await rows("Global Header"), ["Menu Bar", contactCard]);
  const reel = "Showreel (Mini Card)";
  assert.deepEqual(await rows("Sticky Stack"), [reel]);
  assert.deepEqual(await rows("Hero Statement"), ["Eyebrow (Text)", "Headline (Text)"]);
  assert.deepEqual(await (await part(reel)).evaluate((row) => {
    const suffix = row.querySelector(".ks-component");
    return [suffix.textContent, Number(getComputedStyle(suffix).opacity) < 1, row.nextElementSibling.ariaLabel];
  }), ["(Mini Card)", true, "Expand " + reel]);
  await expand("Showreel (Backdrop)");
  assert.deepEqual(await rows("Showreel (Backdrop)"), ["Showreel (Video)"]);
  await (await part("Showreel (Backdrop)")).hover();
  await page.waitForFunction(() => document.querySelector("iframe").contentDocument
    .querySelector(".js-backdrop-video-item[data-spot-layer]"));
  await (await part("Lower Block")).click();
  await page.mouse.move(2, 2);
  await checkLowerBlock();
  await (await part("Supporting Copy (Text)")).hover();
  await checkAperture(".ll-section--hero_extended p");
  await page.waitForFunction(() => {
    const doc = document.querySelector("iframe").contentDocument;
    const light = doc.querySelector(".section-spotlight")?.getBoundingClientRect();
    return light && light.left > doc.querySelector("h1").getBoundingClientRect().right &&
      light.bottom < doc.querySelector(".replica-bottom-rail").getBoundingClientRect().top;
  });
  await page.mouse.move(2, 2);
  await checkLowerBlock();
  await page.keyboard.press("Escape");
  await cleared();
  await checkGlobalHeader();
  await (await part("Menu Bar")).hover();
  await checkAperture(".replica-menu__topline", .5);
  await expand("Menu Bar");
  assert.deepEqual(await rows("Menu Bar"), ["Home (Link)", "Section Message (Text)", "Menu (Button)"]);
  await expand("Home (Link)");
  assert.deepEqual(await rows("Home (Link)"), ["Logo (Icon)"]);
  await expand("Menu (Button)");
  assert.deepEqual(await rows("Menu (Button)"), ["Menu (Icon)"]);
  await (await part("Home (Link)")).hover();
  await checkAperture(".replica-pixel-logo");
  await page.mouse.move(2, 2);
  await cleared();
  await expand(contactCard);
  assert.deepEqual(await rows(contactCard), ["Lars (Image)", "Get in Touch (Text)"]);
  await (await part(contactCard)).hover();
  await checkAperture(".replica-contact-card", .5);
  await (await part("Sticky Stack")).click();
  await page.mouse.move(2, 2);
  await checkAperture(".replica-source-sticky-stack > .js-sticky-item", .5);
  await page.keyboard.press("Escape");
  await cleared();
  await expand(reel);
  assert.deepEqual(await rows(reel), [disclosure, "Open Showreel (Button)"]);
  await expand(disclosure);
  assert.deepEqual(await rows(disclosure), ["This Is Us (Text)", "Plus / Minus (Text)"]);
  await (await part("Plus / Minus (Text)")).hover();
  await checkAperture(".js-title-toggle > :last-child");
  await expand("Open Showreel (Button)");
  assert.deepEqual(await rows("Open Showreel (Button)"), ["Preview (Video)"]);
  await (await part(reel)).hover();
  await checkAperture(".replica-source-sticky-stack > .js-sticky-item", .5);
  await (await part("Open Showreel (Button)")).hover();
  await checkAperture(".js-sticky-item .js-toggle-showreel", .5);
  await (await part("Preview (Video)")).hover();
  await checkAperture(".js-showreel-preview video");
  await checkDisclosure(reel, "Open Showreel (Button)", ".js-sticky-item .js-title-toggle");
  await expand("Open Showreel (Button)");
  await (await part("Preview (Video)")).click();
  await page.click('[aria-label="Collapse Sticky Stack"]');
  await page.mouse.move(2, 2);
  await cleared();
  await (await part("Headline (Text)")).hover();
  await checkAperture("h1");
  await (await part("Headline (Text)")).click();
  await page.click('[aria-label="Collapse Lower Block"]');
  await page.mouse.move(2, 2);
  await cleared();
  assert.deepEqual(await rows("Lower Block"), []);
  await (await part("Bottom Rail")).hover();
  await checkAperture(".replica-bottom-rail");
  await expand("Bottom Rail");
  assert.deepEqual(await rows("Bottom Rail"), bottomRailLabels);
  await expand("Lower Block");
  assert.deepEqual(await rows("Lower Block"), lowerParts);
  assert.deepEqual(await rows("Hero Statement"), ["Eyebrow (Text)", "Headline (Text)"]);
  assert.deepEqual(await rows("Bottom Rail"), bottomRailLabels);
  await expand("Local Time (Clock)");
  assert.deepEqual(await rows("Local Time (Clock)"), ["Dot", "Time (Text)"]);
  await (await part("Dot")).hover();
  await checkAperture(".replica-bottom-rail__clock-dot");
  await checkSocialLinks();
  await (await part("Instagram (Link)")).hover();
  await checkAperture(".replica-bottom-rail__inner > a .replica-shell-label-contents");
  await checkLanguage(".replica-language-switch");
  await page.keyboard.press("Tab");
  assert.equal(await page.evaluate(() => document.activeElement.innerText), "English (Link)");
  await page.keyboard.press("Tab");
  assert.equal(await page.evaluate(() => document.activeElement.ariaLabel), "Expand English (Link)");
  await page.keyboard.press("Tab");
  assert.equal(await page.evaluate(() => document.activeElement.innerText), "Toggle (Link)");
  await checkAperture(".replica-language-switch__toggle");
  await expand("English (Link)");
  assert.deepEqual(await rows("English (Link)"), ["EN (Text)"]);
  await expand("Toggle (Link)");
  assert.deepEqual(await rows("Toggle (Link)"), ["Track", "Thumb"]);
  await page.keyboard.press("Escape");
  await page.keyboard.press("ArrowRight");
  await ready("H2");
  assert.ok((await rows()).includes("Featured (Project List)"));
  await page.keyboard.press("ArrowRight");
  await ready("H3");
  assert.ok((await rows()).includes("Services (Link Group)"));
  await page.goBack();
  await ready("H2");
  await page.goForward();
  await ready("H3");
  await page.click('.ks-section[href*="section=H6"]');
  await ready("H6");
  await page.keyboard.press("ArrowRight");
  await ready("W1");
  await page.keyboard.press("ArrowLeft");
  await ready("H6");
  await page.click('.ks-header a[href*="section=H1"]');
  await ready("H1");
  assert.deepEqual(await rows("Lower Block"), lowerParts);
  assert.deepEqual(await stills(), ["/library/sections/landing.webp", "/library/sections/portrait.webp"]);
  const videos = await page.$eval("iframe", (frame) =>
    frame.contentWindow.performance.getEntriesByType("resource").filter((entry) => entry.name.includes(".mp4")).length);
  assert.equal(videos, 0, "Held references must not download the films");
}

// Send real input through the transformed iframe, including the compact
// phone view. A DOM .click() would bypass the trusted-event guard.
async function pressControl(selector) {
  await page.waitForFunction((selector) => {
    const doc = document.querySelector("iframe").contentDocument;
    const target = doc.querySelector(selector);
    if (!target || target.closest("[inert]")) return false;
    const { x, y, width, height } = target.getBoundingClientRect();
    return !doc.querySelector(".replica-service-list")?.getAnimations().length &&
      !doc.querySelector(".replica-menu__expand")?.getAnimations().length &&
      target.contains(doc.elementFromPoint(x + width / 2, y + height / 2));
  }, {}, selector);
  const [x, y] = await page.$eval("iframe", (frame, selector) => {
    const box = frame.getBoundingClientRect();
    const { x, y, width, height } = frame.contentDocument.querySelector(selector).getBoundingClientRect();
    return [box.x + (x + width / 2) * box.width / frame.clientWidth,
      box.y + (y + height / 2) * box.height / frame.clientHeight];
  }, selector);
  if (page.viewport().hasTouch) await page.touchscreen.tap(x, y);
  else await page.mouse.click(x, y);
}

async function pressPart(name) {
  const row = await part(name);
  await row.evaluate((el) => el.scrollIntoView({ block: "center" }));
  if (page.viewport().hasTouch) await row.tap();
  else await row.click();
}

async function waitForPart(name) {
  await page.waitForFunction((name) =>
    [...document.querySelectorAll(".ks-name")].some((el) => el.textContent === name), {}, name);
}

async function checkDisclosure(card, action, selector, openRows = [disclosure, action]) {
  const trigger = await page.evaluateHandle((card, name) => {
    const row = [...document.querySelectorAll(".ks-name")].find((el) => el.textContent === card);
    return [...row.closest("li").querySelectorAll(".ks-name")].find((el) => el.textContent === name);
  }, card, disclosure);
  await trigger.asElement().click();
  await page.waitForFunction((sel, action) => {
    const box = document.querySelector("iframe").contentDocument.querySelector(sel).nextElementSibling;
    // Settings hides immediately. The index reads the resulting layout on
    // the next frame, even when the replica has no closing animation.
    return (box.hidden || !box.offsetHeight) &&
      ![...document.querySelectorAll(".ks-name")].some((el) => el.textContent === action);
  }, {}, selector, action);
  assert.deepEqual(await rows(card), [disclosure]);
  await pressControl(selector);
  await waitForPart(action);
  assert.deepEqual(await rows(card), openRows);
}

const briefSteps = ["Project Type (Checkbox Group)", "Name (Field)", "Email (Field)", "Company (Field)", "Message (Field)"];
async function checkStep(index) {
  await page.waitForFunction((name, step) => {
    const doc = document.querySelector("iframe").contentDocument;
    return document.querySelector('.ks-name[aria-current="step"]')?.textContent === name
      && doc.querySelector(".replica-brief__progress")?.getAttribute("aria-valuenow") === String(step)
      && doc.querySelectorAll(".replica-brief__field")[step - 1]?.classList.contains("is-active");
  }, {}, briefSteps[index], index + 1);
  assert.deepEqual(await rows("Action Group"), [index ? "Back (Button)" : "Cancel (Button)", index === 4 ? "Submit (Button)" : "Next (Button)"]);
}

async function briefData() {
  return page.$eval("iframe", (frame) => {
    const form = frame.contentDocument.querySelector(".replica-brief");
    return [
      [...form.querySelectorAll("input:checked")].map((input) => input.parentElement.textContent),
      ...[...form.querySelectorAll("input:not([type=checkbox]), textarea")].map((el) => el.value),
    ];
  });
}

async function checkMenu(phone) {
  await visit("G2", phone);
  const menuUrl = page.url();
  const requests = [];
  const record = (req) => { if (req.method() !== "GET" || req.isNavigationRequest()) requests.push(req.url()); };
  page.on("request", record);
  const services = "What We Do (Disclosure)";
  const start = "Start a Project (Button)";
  const next = ".replica-brief button[type=submit]";
  const toggle = ".replica-menu-services > button";
  const empty = [[], "", "", "", ""];
  assert.deepEqual(await page.$$eval(".ks-section", (items) => items.map((el) => el.children[1].textContent)),
    ["Global Header", "Main Menu", "Bottom Rail", "Showreel"]);
  assert.deepEqual(await rows("Primary Navigation"), ["Work (Link)", services, "About Us (Link)", "Careers (Link)", "Contact (Link)"]);
  assert.deepEqual(await rows("Action Group"), ["Our Pitchdeck (Button)", "Schedule a Call (Link)", start]);
  await expand("Open Showreel (Button)");
  assert.deepEqual(await rows("Open Showreel (Button)"), ["Preview (Video)", "This Is Us (Text)"]);
  await pressControl(toggle);
  await waitForPart("Branding (Link)");
  assert.deepEqual(await rows(services), [
    "Pixel Mark (Icon)", "What We Do (Text)", "Plus / Minus (Icon)",
    "Branding (Link)", "Websites (Link)", "E-commerce (Link)", "Marketing (Link)",
  ]);
  await expand("Branding (Link)");
  assert.deepEqual(await rows("Branding (Link)"), ["Bullet (Icon)", "Branding (Text)"]);
  const collapse = await page.$('[aria-label="Collapse ' + services + '"]');
  await collapse.evaluate(el => el.scrollIntoView({ block: "center" }));
  if (phone) await collapse.tap();
  else await collapse.click();
  await page.waitForSelector('[aria-label="Expand ' + services + '"]');
  assert.deepEqual(await rows(services), []);
  await pressPart(services);
  await waitForPart("Websites (Link)");
  await pressControl(".replica-menu-nav__actions button");
  await checkStep(0);
  assert.deepEqual(await rows("Project Brief (Multi-step Form)"), ["Progress Bar", ...briefSteps, "Action Group"]);
  assert.deepEqual(await briefData(), empty);
  await pressControl(next);
  await checkStep(1);
  assert.deepEqual(await briefData(), [["Website"], "Jane Doe", "", "", ""]);
  await pressControl(".replica-brief input[type=text]");
  await page.keyboard.down("Control");
  await page.keyboard.press("a");
  await page.keyboard.up("Control");
  await page.keyboard.type("River");
  await page.keyboard.press("ArrowLeft");
  await pressPart("Next (Button)");
  await checkStep(2);
  assert.deepEqual(await briefData(), [["Website"], "River", "jane@example.com", "", ""]);
  await pressControl(".replica-brief .replica-outline-button");
  await checkStep(1);
  for (let i = 2; i < 5; i++) {
    await pressControl(next);
    await checkStep(i);
    const visible = await page.$eval('.ks-name[aria-current="step"]', (el) => {
      const row = el.getBoundingClientRect();
      return row.top >= document.querySelector(".ks-section[aria-current]").getBoundingClientRect().bottom - 1 &&
        row.bottom <= el.closest(".ks-index").getBoundingClientRect().bottom + 1;
    });
    assert.ok(visible, "Active step remains in view");
  }
  await expand(briefSteps[4]);
  assert.deepEqual(await rows(briefSteps[4]), ["What should we know? (Text)", "Text Area"]);
  const values = await briefData();
  assert.deepEqual(values.slice(0, 3), [["Website"], "River", "jane@example.com"]);
  assert.ok(values[3].length && values[4].length);
  if (phone) await pressPart("Submit (Button)");
  else await pressControl(next);
  await waitForPart("Success Dot");
  assert.deepEqual(await rows("Action Group"), ["Close (Button)"]);
  await pressPart("Close (Button)");
  await waitForPart(start);
  await pressPart(start);
  await checkStep(0);
  assert.deepEqual(await briefData(), empty);
  await expand(briefSteps[0]);
  await expand("Branding (Checkbox)");
  assert.deepEqual(await rows("Branding (Checkbox)"), ["Branding (Text)"]);
  await pressPart("Branding (Checkbox)");
  await pressPart("Next (Button)");
  await checkStep(1);
  assert.deepEqual((await briefData())[0], ["Branding"]);
  await pressPart("Back (Button)");
  await checkStep(0);
  await pressPart("Cancel (Button)");
  await waitForPart(start);
  await pressControl(".replica-hamburger");
  await waitForPart("Menu Bar");
  await expand("Menu Bar");
  await pressPart("Menu (Button)");
  await waitForPart(start);
  page.off("request", record);
  assert.deepEqual(requests, []);
  assert.equal(page.url(), menuUrl);
  await pressPart(services);
  await waitForPart("Websites (Link)");
  await pressControl('.replica-menu a[href="/services/websites/"]');
  await ready("S1");
  const url = new URL(page.url());
  assert.equal(url.searchParams.get("example"), "websites");
  assert.equal(url.searchParams.get("size"), phone ? "phone" : null);
  await visit("H1", phone);
  await expand("Menu Bar");
  await pressPart("Menu (Button)");
  await waitForPart(start);
  await page.keyboard.press("Escape");
  await waitForPart("Lower Block");
  assert.equal(new URL(page.url()).searchParams.get("section"), "H1");
  for (const id of ["H6", "T1"]) {
    await visit(id, phone);
    if (phone && id === "T1") {
      // The narrow Contact capture replaces the project CTA with phone/email.
      await pressControl(".replica-hamburger");
      await waitForPart(start);
      await pressControl(".replica-menu-nav__actions button");
    } else await pressControl('a[href="#form"]');
    await checkStep(0);
    await pressControl(next);
    await checkStep(1);
    assert.deepEqual(await briefData(), [["Website"], "Jane Doe", "", "", ""]);
  }
  console.log("Menu, services and project brief checked on " + (phone ? "phone" : "desktop"));
}

async function checkPitchdeckPreview(action) {
  const stack = "Preview (Thumbnail Stack)";
  const slides = ["Who We Are", "What We Do", "Our Vibe"];
  assert.deepEqual(await rows(action), [stack]);
  await expand(stack);
  assert.deepEqual(await rows(stack), slides.map((title) => title + " (Image)"));
  await (await part(stack)).hover();
  await page.waitForFunction(() => {
    const doc = document.querySelector("iframe").contentDocument;
    const layers = [...doc.querySelectorAll(".js-open-pitchdeck-sticky .js-image")];
    const spot = doc.querySelector(".section-spotlight")?.getBoundingClientRect();
    const [back, middle, front] = layers.map((el) => el.getBoundingClientRect());
    return spot && back.width < front.width * .82 && middle.width < front.width * .92 &&
      spot.top < back.top && spot.bottom > front.bottom;
  });
  for (const [index, title] of slides.entries()) {
    await (await part(title + " (Image)")).hover();
    await page.waitForFunction((alt) => {
      const doc = document.querySelector("iframe").contentDocument;
      const visible = [...doc.querySelectorAll(".js-open-pitchdeck-sticky .js-image")]
        .filter((el) => doc.defaultView.getComputedStyle(el).opacity === "1");
      return visible.length === 1 && visible[0].querySelector("img").alt === alt;
    }, {}, ["image_grid", "multi_list", "splitted"][index]);
    await checkAperture("[data-spot-thumbnail]");
  }
  await page.mouse.move(2, 2);
  await cleared();
  await page.waitForFunction(() => {
    const doc = document.querySelector("iframe").contentDocument;
    return !doc.querySelector("[data-spot-thumbnail]") &&
      [...doc.querySelectorAll(".js-open-pitchdeck-sticky .js-image")].every((el) =>
        doc.defaultView.getComputedStyle(el).opacity === "1" && !el.getAnimations().length);
  });
}

async function checkIndex(phone) {
  await visit("H1", phone);
  assert.equal(await page.$('.ks-header a[href*="section=A"], .ks-play'), null);
  assert.equal(await page.$eval("iframe", (frame) => !!frame.contentDocument.querySelector(".intro-art, .intro-halftone")), false);
  const seen = new Set();
  const cards = { H3: "Pitchdeck", H5: "Awwwards Talk", B1: "Pitchdeck", B2: "Awwwards Talk", S2: "Next Service", T1: "Grid Settings" };
  const pages = await page.$$eval(".ks-header nav a", (links) => links.map((link) => new URL(link.href).searchParams.get("section")));
  for (const id of pages) {
    await page.$eval('.ks-header nav [href*="section=' + id + '"]', (a) => a.click());
    await ready(id);
    const ids = await page.$$eval(".ks-section .ks-id", (els) => els.map((el) => el.textContent));
    for (const code of ids) {
      if (code !== id) await page.$eval('.ks-section[href*="section=' + code + '"]', (a) => a.click());
      await ready(code);
      if (code === "H3") {
        await expand("Capabilities (List Group)");
        if (phone) {
          await expand("Marketing (Card)");
          assert.deepEqual(await rows("Marketing (Card)"), ["Marketing (List)", "Marketing (Link)"]);
        } else {
          await expand("Services (Callout)");
          assert.deepEqual(await rows("Services (Callout)"), ["Supporting Copy (Text)", telephone]);
        }
        await expand("Marketing (List)");
        const [label, ...lines] = await rows("Marketing (List)");
        assert.equal(label, "Marketing (Text)");
        assert.ok(lines.length > 0 && lines.every(line => line.endsWith(" (Text)")));
        assert.equal((await rows()).includes("Services (Link Group)"), !phone);
      }
      if (code === "B3" || code === "S6") {
        const panels = (await rows()).filter((name) => name.endsWith("(Stacking Panel)"));
        assert.equal(panels.length, 4);
        await expand(panels[0]);
        assert.deepEqual(await rows(panels[0]), [
          "Progress Bar", ...(code === "S6" ? ["Step (Text)"] : []),
          "Eyebrow (Text)", "Headline (Text)", "Description (Text)", ...(code === "S6" ? ["Capabilities (List)"] : []),
        ]);
        if (code === "S6") {
          await expand("Capabilities (List)");
          assert.ok((await rows("Capabilities (List)")).every(line => line.endsWith(" (Text)")));
        }
      }
      if (code === "S3") {
        await expand("Metrics (Detail List)");
        const metrics = await rows("Metrics (Detail List)");
        assert.ok(metrics.length > 0 && metrics.every(row => row.endsWith(" (Detail Row)")));
        await expand(metrics[0]);
        assert.deepEqual(await rows(metrics[0]), ["Caption (Text)", "Value (Text)"]);
        await expand("Testimonial (Card)");
        assert.deepEqual(await rows("Testimonial (Card)"), ["Speaker (Image)", "Role (Text)", "Quote (Text)"]);
      }
      if (code === "S5") {
        await expand("Award Winning (Figure)");
        assert.deepEqual(await rows("Award Winning (Figure)"), ["01 (Image)", "Award Winning (Text)"]);
      }
      if (code === "B4" || code === "P8") {
        const list = "Awards (Detail List)";
        await waitForPart(list);
        await expand(list);
        const awards = await rows(list);
        assert.equal(awards.length, 9);
        assert.ok(awards.every(row => row.endsWith("(Detail Row)")));
        const nomination = "Awwwards · Agency of the Year (Detail Row)";
        await expand(nomination);
        assert.deepEqual(await rows(nomination), ["Organization (Text)", "Award (Text)", "Count (Text)", "Nomination (Text)"]);
      }
      if (!phone && cards[code]) {
        const card = cards[code] + " (Mini Card)";
        await expand("Sticky Stack");
        await expand(card);
        const action = code === "T1" ? "Appearance (Toggle Group)" : code === "S2" ? "Next Service (Link)" : "Open " + cards[code] + " (Button)";
        const openRows = code === "T1" ? [disclosure, "Grid Size (Slider)", action] : [disclosure, action];
        assert.deepEqual(await rows(card), openRows, code);
        await expand(disclosure);
        const name = cards[code] === "Awwwards Talk" ? "Our Awwwards Talk" : cards[code];
        assert.deepEqual(await rows(disclosure), [name + " (Text)", "Plus / Minus (Text)"], code);
        await expand(action);
        if (code === "T1") {
          assert.deepEqual(await rows(action), ["Dark (Button)", "Light (Button)"]);
        } else if (cards[code] === "Pitchdeck") {
          await checkPitchdeckPreview(action);
        } else {
          assert.deepEqual(await rows(action), ["Preview (Video)"], code);
        }
        await checkDisclosure(card, action, code === "T1" ? ".js-settings-container .js-title-toggle" : ".js-sticky-item .js-title-toggle", openRows);
      }
      if (code === "G1") assert.deepEqual(await rows(), phone ? ["Menu Bar"] : ["Menu Bar", contactCard]);
      if (code === "G3") assert.deepEqual(await rows(), phone ? bottomRailLabels.slice(0, 3) : bottomRailLabels);
      if (code === "G4") assert.ok((await rows()).includes("Showreel (Video Player)"));
      if (code === "P1") assert.ok((await rows()).includes("Showreel (Backdrop)"));
      if (code === "H6") {
        await expand("Direct Contact (Callout)");
        if (!phone) {
          await expand("Global Header");
          assert.ok((await rows("Global Header")).includes(contactCard));
        }
      }
      if (code === "H6" || !phone && ["T1", "P10"].includes(code)) {
        await expand(telephone);
        assert.deepEqual(await rows(telephone), ["Lars (Image)", "Phone Number (Text)"]);
      }
      if (code === "W1" || code === "S1") {
        await expand("Hero Statement");
        assert.deepEqual(await rows("Hero Statement"), ["Eyebrow (Text)", "Headline (Text)"], code);
      }
      assert.ok(!seen.has(code), code);
      seen.add(code);
      const result = await page.evaluate(() => {
        const rows = [...document.querySelectorAll(".ks-name")];
        const panel = document.querySelector(".ks-index");
        return {
          named: rows.every((e) => !!e.textContent.trim()),
          fits: rows.every((row) => row.scrollWidth <= row.clientWidth + 1)
            && panel.scrollWidth <= panel.clientWidth + 1 && document.body.scrollWidth <= innerWidth + 1,
          width: document.querySelector("iframe").contentWindow.innerWidth,
        };
      });
      assert.deepEqual(result, { named: true, fits: true, width: phone && code !== "S2" ? 390 : 1792 }, code);
    }
    console.log("Checked", ids.join(" "));
  }
  console.log(seen.size + " sections checked on " + (phone ? "phone" : "desktop"));
}

async function checkInteractions(phone) {
  const actions = { page, visit, ready, pressPart, pressControl, expand, rows, waitForPart };
  await checkMenu(phone);
  await checkProjects(actions, phone);
  await checkAboutContact(actions, phone);
  console.log("About and Contact checked on " + (phone ? "phone" : "desktop"));
  await checkOverlays(actions, phone);
  console.log("Showreel and pitchdeck checked on " + (phone ? "phone" : "desktop"));
}

try {
  await page.setViewport({ width: 1440, height: 900 });
  await checkInteractions(false);
  await checkNavigation();
  await visit("W2");
  await page.click('[aria-label="Expand All (Project List)"]');
  await (await part("Achmea Impact Ventures (Project Row)")).hover();
  await page.waitForFunction(() => document.querySelector("iframe").contentDocument.querySelector(".ll-scroller").scrollTop > 5000);
  await page.keyboard.press("Escape");
  await cleared();
  assert.equal(await page.$eval("iframe", (el) => el.contentDocument.querySelector(".ll-scroller").scrollTop), 0);
  await visit("H4");
  await expand("Clients (Marquee)");
  assert.ok((await rows("Clients (Marquee)")).every(item => item.endsWith(" (Image)")));
  await (await part("Clients (Marquee)")).hover();
  await page.waitForFunction(() => document.querySelector("iframe").contentDocument.querySelector(".section-spotlight")?.offsetWidth > 1500);
  await visit("C2");
  await page.select(".ks-example select", "jack-and-ai");
  await page.waitForSelector('iframe[src*="example=jack-and-ai"]');
  await ready("C2");
  for (const slug of ["justdiggit-our-world", "dorstenlesser"]) {
    await page.select(".ks-example select", slug);
    await page.waitForSelector('iframe[src*="example=' + slug + '"]');
    await ready("C2");
    assert.equal((await rows()).includes("Credits (Detail List)"), slug === "justdiggit-our-world");
    if (slug === "justdiggit-our-world") {
      await expand("Credits (Detail List)");
      assert.deepEqual(await rows("Credits (Detail List)"), ["Credits (Text)", "Production (Detail Row)"]);
      await expand("Production (Detail Row)");
      assert.deepEqual(await rows("Production (Detail Row)"), ["Divider", "Role (Text)", "Name (Text)"]);
    }
    await expand("Recognition (Detail List)");
    const [label, ...awards] = await rows("Recognition (Detail List)");
    assert.equal(label, "Recognition (Text)");
    assert.ok(awards.length && awards.every((row) => row.endsWith("(Detail Row)")));
  }
  if (!process.argv.includes("--smoke")) await checkIndex(false);
  await page.setViewport({ width: 390, height: 844, hasTouch: true, isMobile: true });
  await visit("H1", true);
  assert.deepEqual(await rows("Global Header"), ["Menu Bar"]);
  assert.deepEqual(await rows("Lower Block"), lowerParts);
  assert.deepEqual(await rows("Hero Statement"), ["Eyebrow (Text)", "Headline (Text)"]);
  assert.deepEqual(await rows(), ["Global Header", "Lower Block", "Bottom Rail", "Showreel (Backdrop)"]);
  await tapPart("Global Header");
  await checkAperture(".replica-menu__topline", .5);
  await tapPart("Lower Block");
  await checkLowerBlock();
  await tapPart("Headline (Text)");
  await checkAperture("h1");
  await expand("Bottom Rail");
  assert.deepEqual(await rows("Bottom Rail"), bottomRailLabels.slice(0, 3));
  await checkPhoneParts();
  await checkInteractions(true);
  for (const [id, group, name] of [
    ["B6", "Photographs (Media Gallery)", "04 (Image)"],
    ["P3", "Capabilities (List Group)", "Marketing (Card)"],
    ["P5", "", "Everything We Got (Card)"],
  ]) {
    await visit(id, true);
    if (group) await expand(group);
    await tapPart(name);
    await page.waitForFunction(() => {
      const doc = document.querySelector("iframe").contentDocument;
      const hole = doc.querySelector(".section-spotlight")?.getBoundingClientRect();
      return hole && hole.x >= 0 && hole.width >= 250 && hole.right <= 390;
    });
    await page.keyboard.press("Escape");
    await cleared();
    await page.waitForFunction(() => {
      const doc = document.querySelector("iframe").contentDocument;
      return [...doc.querySelectorAll(".js-pitchdeck-slide div, .ll-block--mobile-gallery-images .js-swiper")]
        .every((el) => !el.scrollLeft);
    });
  }
  if (!process.argv.includes("--smoke")) await checkIndex(true);
  assert.deepEqual([...new Set(errors)], []);
  console.log("Section navigation, spotlight and visit history passed.");
} catch (error) {
  console.error(page.url(), errors.slice(0, 3));
  throw error;
} finally {
  await browser.close();
}
