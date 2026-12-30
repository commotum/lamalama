import assert from "node:assert/strict";
import { PNG } from "pngjs";
import puppeteer from "puppeteer-core";

const base = new URL(process.env.LOCAL_BASE_URL || "http://127.0.0.1:3000");
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome",
  headless: true, args: ["--disable-dev-shm-usage"],
});
const page = await browser.newPage();
const errors = [];
page.on("pageerror", error => errors.push(error.message));
await page.setRequestInterception(true);
page.on("request", request => {
  const url = new URL(request.url());
  if (request.method() !== "GET" || url.protocol.startsWith("http") && url.origin !== base.origin) void request.abort();
  else void request.continue();
});

async function visit(path, width, height) {
  await page.setViewport({ width, height });
  const response = await page.goto(new URL(path, base).href, { waitUntil: "domcontentloaded" });
  assert.equal(response.status(), 200);
}

// Check the final rendered lines, not just the heading's box. A single word
// on line four still fits inside the box and passes an overflow test.
async function check(frame, label, width, height) {
  await frame.waitForSelector('.ll-section--hero_extended h1[data-replica-text-split="ready"]');
  await frame.evaluate(() => document.fonts.ready);
  if (width >= 1000) {
    await frame.waitForSelector('.replica-source-sticky-stack .js-toggle-showreel', { visible: true });
  }
  const state = await frame.evaluate(() => {
    const hero = document.querySelector(".ll-section--hero_extended");
    const copy = hero.querySelector("p").getBoundingClientRect();
    const title = hero.querySelector("h1");
    const lines = [...title.querySelectorAll(".replica-text-reveal-line")].map(line => line.textContent.trim());
    const stack = document.querySelector(".replica-source-sticky-stack .js-sticky-item")?.getBoundingClientRect();
    return {
      width: innerWidth, height: innerHeight, lines,
      gap: stack?.height ? copy.top - stack.bottom : null,
      fits: hero.scrollWidth <= innerWidth + 1 && title.scrollWidth <= title.clientWidth + 1,
    };
  });
  const description = label + " " + JSON.stringify(state);
  if (width) assert.deepEqual([state.width, state.height], [width, height], description);
  assert.ok(state.fits && state.lines.at(-1)?.includes(" "), description);
  if (state.width >= 1000) {
    assert.equal(state.lines.length, 3, description);
    assert.ok(state.gap >= 12, description);
  } else {
    assert.equal(state.gap, null, description);
  }
  console.log(label, state.width, state.height, state.lines.length, "lines, gap", state.gap);
}

// Visible bounds measured on the original menu, in CSS pixels relative
// to its top left. The clickable square grows between grid-size steps.
async function checkLogo() {
  await visit("/", 1440, 900);
  await page.waitForSelector(".replica-pixel-logo svg path");
  for (const [width, density, linkSize, left, top, size] of [
    [1440, 1, 36, 15, 13, 24],
    [1728, 2, 43.19, 16.82, 14.42, 24.10],
    [1920, 1, 47.98, 18.11, 15.45, 24.50],
    [2560, 1, 63.98, 26.14, 22.59, 40.62],
    [390, 2, 36, 15, 13, 24],
  ]) {
    await page.setViewport({ width, height: 900, deviceScaleFactor: density });
    await page.waitForFunction(expected => {
      const home = document.querySelector(".replica-pixel-logo");
      if (!home?.querySelector("svg path")) return false;
      const link = home.getBoundingClientRect();
      const bar = home.closest(".replica-menu__topline").getBoundingClientRect();
      const mark = home.querySelector("svg path").getBoundingClientRect();
      const actual = [link.width, link.height, mark.left - bar.left, mark.top - bar.top, mark.width, mark.height];
      return actual.every((value, i) => Math.abs(value - expected[i]) < .1);
    }, { timeout: 5000 }, [linkSize, linkSize, left, top, size, size]);
    console.log("Menu logo", width, density + "x", size, "CSS pixels");
  }
}

// A white film makes each column's opacity measurable, independent of playback.
// A seam, a hard edge or a dot pattern breaks the smooth progression.
async function checkContour(expected, entering = false) {
  const { width, height, data } = PNG.sync.read(await page.screenshot());
  const contour = [];
  for (let x = Math.round(width * .1); x < width * .8; x += Math.ceil(width / 32)) {
    let previous = 255;
    let middle;
    for (let y = Math.floor(height * .25); y < height * .82; y++) {
      const red = data[(y * width + x) * 4];
      const value = entering ? 255 + 26 - red : red; // white 255, charcoal 26
      assert.ok(value <= previous + 2 && value >= previous - 10, "Uneven fade at " + [x, y, value, previous]);
      if (middle === undefined && value < 141) middle = y;
      previous = value;
    }
    assert.ok(middle && previous <= 28);
    contour.push(middle);
  }
  contour.sort((a, b) => a - b);
  const median = contour[Math.floor(contour.length / 2)];
  assert.ok(Math.abs(median - expected) < 20, JSON.stringify({ median, expected }));
  assert.ok(contour.at(-1) - contour[0] > 15, "Missing wave");
  return median;
}

async function checkLandingScroll(frame, offset) {
  await frame.waitForSelector(".replica-bottom-rail.is-visible");
  const sample = top => frame.evaluate(async top => {
    const scroller = document.querySelector(".ll-scroller");
    scroller.scrollTo({ top, behavior: "instant" });
    await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    const y = selector => document.querySelector(selector)?.getBoundingClientRect().top;
    const film = selector => {
      const video = document.querySelector(selector + " .js-backdrop-video-item > video");
      if (!video) return null;
      const rect = video.getBoundingClientRect();
      return { top: rect.top, height: rect.height, paused: video.paused };
    };
    const services = document.querySelector(".ll-section--services").getBoundingClientRect();
    const rail = document.querySelector(".replica-bottom-rail");
    return {
      landing: film(".ll-section--hero_extended"), services: film(".ll-section--services"),
      serviceTop: services.top, serviceBottom: services.bottom,
      fixed: [y(".replica-menu__topline"), y(".replica-source-sticky-stack .js-sticky-item")],
      flow: [y(".ll-section--hero_extended h1"), y(".ll-section--hero_extended p"), y(".ll-section--case_highlighted h2")],
      railTop: rail.getBoundingClientRect().top, rail: rail.classList.contains("is-visible"),
      workTop: y(".ll-section--case_highlighted"),
    };
  }, top);
  const start = await sample(0);
  const height = start.landing.height;
  assert.equal(height, await frame.evaluate(() => innerHeight));
  assert.equal(start.workTop, height);
  // Only the English capture includes a film behind Services.
  if (new URL(frame.url()).pathname === "/nl/") assert.equal(start.services, null);
  else assert.ok(start.services.paused);
  assert.ok((await sample(Math.floor(height * .09))).rail);
  const early = await sample(Math.ceil(height * .1));
  assert.equal(early.railTop, start.railTop);
  assert.equal(early.workTop, height - Math.ceil(height * .1));
  await frame.waitForSelector(".replica-bottom-rail:not(.is-visible)");
  const middle = await sample(offset);
  assert.deepEqual(middle.landing, { top: 0, height, paused: false });
  assert.deepEqual(middle.fixed, start.fixed);
  assert.deepEqual(middle.flow, start.flow.map(y => y - offset));
  assert.equal(middle.workTop, height - offset);
  await frame.waitForFunction(() => getComputedStyle(document.querySelector(".replica-bottom-rail")).opacity === "0");
  assert.ok((await sample(height)).landing.paused);
  const reverse = await sample(offset);
  assert.deepEqual(reverse.landing, middle.landing);
  assert.deepEqual(reverse.fixed, start.fixed);

  if (frame === page.mainFrame()) {
    await page.waitForSelector(".replica-loader", { hidden: true });
    const probe = await page.addStyleTag({ content: `
      #page [data-scroll-backdrop] { background: white !important }
      #page :is([data-scroll-backdrop] video, h1, h2, p, .ll-section--case_highlighted, .ll-section--logos),
      #page .ll-section--services .ll-container > :not(.js-backdrop-video-item) { opacity: 0 !important }
    ` });
    const landing = await checkContour(height === 900 ? 492 : 512);
    const midpoints = { landing };
    if (start.services) {
      await page.$eval(".ll-section--services .js-backdrop-video-item > video", video => {
        if (!video.src.endsWith("/services-mono.mp4") || getComputedStyle(video).filter !== "none") {
          throw new Error("Services must use the monochrome video without a runtime filter");
        }
      });
      const entry = await sample(Math.round(start.serviceTop - height / 2));
      assert.deepEqual(entry.services, { top: 0, height, paused: false });
      midpoints.enter = await checkContour(height * .48, true);
      const departure = await sample(Math.round(start.serviceBottom - height / 2));
      assert.deepEqual(departure.services, entry.services);
      midpoints.exit = await checkContour(height * .55);
      assert.ok((await sample(Math.ceil(start.serviceBottom))).services.paused);
      await sample(offset);
      assert.equal(await checkContour(landing), landing);
    }
    await probe.evaluate(node => node.remove());
    console.log("Wave midpoints at", height, "px height", midpoints);
  }
  await sample(0);
  await frame.waitForSelector(".replica-bottom-rail.is-visible");
}

try {
  // This panel used to become a 1000 × 491 frame, with 81px of overlap.
  await visit("/library/?component=home-page", 1728, 850);
  const selector = ".ds-stage iframe";
  const viewport = 'select[aria-label="Viewport"]';
  await page.waitForSelector(viewport);
  for (const [preset, width, height] of [
    ["Responsive"], ["Mobile", 390, 844], ["Tablet", 834, 1112], ["Laptop", 1080, 675],
    ["Desktop", 1440, 900], ["Wide", 3072, 1920], ["Fluid"], ["Responsive"],
  ]) {
    await page.select(viewport, preset);
    await page.waitForFunction((selector, preset, width, height) => {
      const node = document.querySelector(selector);
      const canvas = node?.closest(".ds-canvas");
      const frame = node?.contentWindow;
      if (!frame || canvas?.dataset.viewport !== preset ||
        !frame.document.querySelector('[data-preview-ready="true"] .ll-section--hero_extended')) return false;
      if (preset === "Responsive") return frame.innerWidth >= 1440 && frame.innerHeight >= frame.innerWidth / 2;
      if (preset === "Fluid") {
        return Math.abs(frame.innerWidth - canvas.clientWidth) <= 1 && Math.abs(frame.innerHeight - canvas.clientHeight) <= 1;
      }
      return frame.innerWidth === width && frame.innerHeight === height;
    }, {}, selector, preset, width, height);
    const frame = await (await page.$(selector)).contentFrame();
    await check(frame, preset, width, height);
    if (preset === "Desktop") await checkLandingScroll(frame, 480);
  }

  for (const [path, width, height] of [
    ["/library/sections/frame/?section=H1", 1792, 1063],
    ["/library/sections/frame/?section=H1", 390, 844],
    ["/library/preview/?view=inventory&id=page-home&mode=context", 352, 611],
    ["/", 999, 640], ["/", 1000, 491], ["/nl/", 1000, 480], ["/nl/", 1200, 425],
  ]) {
    await visit(path, width, height);
    await check(page.mainFrame(), path, width, height);
  }
  for (const [path, width, height, offset] of [
    ["/", 1440, 900, 480], ["/", 390, 844, 420], ["/nl/", 1440, 900, 480],
  ]) {
    await visit(path, width, height);
    await page.waitForSelector('.ll-section--hero_extended h1[data-replica-text-split="ready"]');
    await checkLandingScroll(page.mainFrame(), offset);
  }
  await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
  await visit("/", 390, 844);
  await page.waitForSelector(".replica-bottom-rail.is-visible");
  assert.equal(await page.$eval(".ll-section--hero_extended video", video =>
    getComputedStyle(video.parentElement).position), "absolute");
  assert.equal(await page.$("[data-scroll-backdrop]"), null);
  await page.emulateMediaFeatures([]);
  await checkLogo();
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
