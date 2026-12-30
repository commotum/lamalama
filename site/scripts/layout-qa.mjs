// Check the rendered lines after a visit and after crossing the desktop breakpoint.
// Run with --all to repeat the case-page checks for every archived project.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import puppeteer from "puppeteer-core";

const base = new URL(process.env.LOCAL_BASE_URL || "http://127.0.0.1:3000");
const manifest = JSON.parse(await readFile(new URL("../public/source-pages/manifest.json", import.meta.url), "utf8"));
const routes = manifest.routes.map(item => item.route).filter(path =>
  process.argv.includes("--all") || !path.includes("/cases/") ||
  /\/cases\/(youngcapital-next|noodfonds|storyboard|neurons-lab|10-out-of-10)\/$/.test(path));
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome",
  headless: true, args: ["--disable-dev-shm-usage"],
});
const errors = [];
let checked = 0;

function inspect() {
  const rect = node => node.getBoundingClientRect();
  const visible = node => node && rect(node).width && rect(node).height;
  const issues = [];
  const menu = document.querySelector(".replica-menu__topline");
  const stack = document.querySelector(".replica-source-sticky-stack .js-sticky-item");
  const intersects = (a, b) => Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 &&
    Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1;
  for (const title of document.querySelectorAll("#page :is(h1, h2, .ll-heading-1, .ll-heading-2), #page .ll-section--hero_extended p")) {
    if (!visible(title) || title.closest('[aria-hidden="true"], .swiper-wrapper, .js-description')) continue;
    const name = title.textContent.trim().slice(0, 52);
    const words = [...title.querySelectorAll(".replica-text-reveal-word")];
    const boxes = words.length ? words.map(rect) : [rect(title)];
    if (boxes.some(box => box.left < -1 || box.right > innerWidth + 1)) issues.push("offscreen " + name);
    if (title.scrollWidth > title.clientWidth + 2 && title.clientWidth) issues.push("overflow " + name);
    if (title.matches("h1, .ll-section--hero_extended p")) {
      for (const fixed of [menu, stack]) {
        if (visible(fixed) && boxes.some(box => intersects(box, rect(fixed)))) issues.push("covered " + name);
      }
    }
    // These titles have room to keep a pair together. Don't forbid a single
    // word on the last line of a project name or a deliberate hard break.
    if (title.matches(".ll-section--hero_basic h1, .ll-section--team h2, .ll-section--hero_extended h1")) {
      const lines = title.querySelectorAll(".replica-text-reveal-line");
      // The Work index deliberately puts WORKS on its own at desktop width.
      if (title.matches(".ll-section--hero_basic h1") && document.querySelector(".ll-section--case_overview") &&
          innerWidth >= 1000 && lines.length === 2 && /^work that just$/i.test(lines[0].textContent.trim()) &&
          /^works$/i.test(lines[1].textContent.trim())) continue;
      if (lines.length > 1 && !lines[lines.length - 1].textContent.trim().includes(" ")) {
        issues.push("lone last word " + name);
      }
    }
  }
  return issues;
}

try {
  const page = await browser.newPage();
  await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
  page.on("pageerror", error => errors.push(page.url() + " " + error.message));
  await page.setRequestInterception(true);
  page.on("request", request => {
    const url = new URL(request.url());
    // Text layout uses the real local fonts. No remote media or external navigation.
    if (request.method() !== "GET" || (url.protocol.startsWith("http") && url.origin !== base.origin) ||
        ["media", "image"].includes(request.resourceType())) void request.abort();
    else void request.continue();
  });
  await page.goto(new URL("/library/?view=gallery", base).href, { waitUntil: "domcontentloaded" });
  await page.waitForSelector(".ds-gallery .ds-tile .ds-card");
  for (const width of [390, 1440]) {
    await page.setViewport({ width, height: 844 });
    await page.evaluate(() => document.fonts.ready);
    const covered = await page.$$eval(".ds-gallery .ds-tile", tiles => tiles.filter(tile => {
      const preview = tile.querySelector(".ds-cover").getBoundingClientRect();
      const caption = tile.querySelector(".ds-card").getBoundingClientRect();
      return caption.top < preview.bottom || caption.right > tile.getBoundingClientRect().right + 1;
    }).map(tile => tile.querySelector(".ds-card-name").textContent));
    assert.deepEqual(covered, [], "Gallery caption overlaps the preview or overflows its tile at " + width + "px");
  }
  for (const path of routes) {
    const sizes = [[320, 568], [390, 844], [1000, 491], [1440, 900]];
    if (path.endsWith("/contact/")) sizes.push([1080, 425]);
    if (!path.includes("/cases/")) sizes.splice(2, 0, [834, 1112], [999, 640]);
    for (const [width, height] of sizes) {
      // A new set of word boxes is the signal that the debounced resize
      // finished. A timer can still see mobile lines in a desktop layout.
      const line = width === 320 ? null : await page.$("#page .replica-text-reveal-line");
      await page.setViewport({ width, height });
      if (width === 320) {
        const response = await page.goto(new URL(path, base).href, { waitUntil: "domcontentloaded" });
        assert.equal(response.status(), 200, path);
        await page.waitForSelector('html[data-source-ready="true"] #page h1');
        await page.evaluate(() => document.fonts.ready);
      } else if (line) {
        await page.waitForFunction(node => !node.isConnected, {}, line);
        await line.dispose();
      }
      await page.evaluate(() => new Promise(resolve =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
      const issues = await page.evaluate(inspect);
      for (const issue of issues) {
        const message = path + " " + width + " " + issue;
        console.error(message);
        errors.push(message);
      }
      checked++;
    }
    console.log(path, checked, "checks,", errors.length, "issues");
  }
  assert.deepEqual(errors, []);
  console.log("Checked", routes.length, "routes and", checked, "layouts.");
} finally {
  await browser.close();
}
