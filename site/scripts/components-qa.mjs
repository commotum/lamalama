// Verify the public React API against actual mounted site and preview nodes.
import assert from "node:assert/strict";
import puppeteer from "puppeteer-core";
import { reference, reactName } from "../src/component-browser/kitchen/reference.ts";

const base = new URL(process.env.LOCAL_BASE_URL || "http://127.0.0.1:3000/");
const browser = await puppeteer.launch({
  executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome",
  headless: true, args: ["--disable-dev-shm-usage"],
});
const errors = new Set();
const seen = new Set();
const page = await browser.newPage();
page.setDefaultTimeout(25000);
page.on("pageerror", e => errors.add(e.message));
await page.setViewport({ width: 1440, height: 900 });
await page.setRequestInterception(true);
page.on("request", req => {
  const url = new URL(req.url());
  if (req.method() !== "GET" || url.protocol.startsWith("http") && url.origin !== base.origin) void req.abort();
  else void req.continue();
});
async function inspect(path, required = []) {
  const response = await page.goto(new URL(path, base).href, { waitUntil: "domcontentloaded" });
  assert.equal(response.status(), 200, path);
  await page.waitForSelector(path.startsWith("/library/") ? '[data-section-ready="true"]' : 'html[data-source-ready="true"]');
  const read = () => page.$$eval("[data-ui]", nodes => [...new Set(nodes.map(n => n.dataset.ui))]);
  const mounted = await read();
  if (path.endsWith("=G2")) {
    await page.waitForSelector(".replica-menu-nav__actions button");
    await page.$eval(".replica-menu-nav__actions button", button => button.click());
    await page.waitForSelector('form[data-ui="Multi-step Form"]');
    mounted.push(...await read());
  }
  for (const name of new Set(mounted)) {
    if (!Object.hasOwn(reference, name)) errors.add(path + " unknown type " + name);
    seen.add(name);
  }
  for (const name of required) if (!mounted.includes(name)) errors.add(path + " missing " + name);
  console.log(path, mounted.length, "mounted types,", seen.size, "total");
}
try {
  await inspect("/", ["Global Header", "Menu Bar", "Hero Statement", "Bottom Rail", "Section Header", "Marquee", "Sticky Stack", "Project Row"]);
  await inspect("/work/", ["Filter Bar", "Project List", "Project Row"]);
  await inspect("/about-us/", ["Team List", "Stacking Panel", "Thumbnail Stack"]);
  await inspect("/services/websites/", ["Figure", "Card", "Stacking Panel"]);
  await inspect("/cases/moov/", ["Detail List", "Detail Row"]);
  await inspect("/contact/", ["Contact Details", "Toggle Group", "Slider"]);
  await inspect("/nl/", ["Global Header", "Bottom Rail"]);
  await inspect("/library/sections/frame/?section=G2", ["Primary Navigation", "Action Group", "Field", "Input", "Text Area", "Multi-step Form"]);
  await inspect("/library/sections/frame/?section=G4", ["Video Player", "Video", "Slider"]);
  await inspect("/library/sections/frame/?section=P0", ["Slide Navigation", "Mini Card"]);
  for (const type of Object.keys(reference)) if (!seen.has(type)) errors.add(reactName(type) + " never mounted");
  assert.deepEqual([...errors], []);
  console.log("All " + seen.size + " public types rendered with their Gallery names.");
} finally {
  await browser.close();
}
