// The same functions that populate the live Sections index also describe
// the library. Run against a production build after changing parts or layouts.
import { build } from "esbuild";
import { readFile, writeFile } from "node:fs/promises";
import puppeteer from "puppeteer-core";

const base = new URL("/library/sections/frame/", process.env.LOCAL_BASE_URL || "http://127.0.0.1:3000");
const client = await build({
  stdin: {
    contents: `
      export { sections, selection } from "./sections/catalog";
      export { collectParts, partName } from "./sections/parts";
      export { prepareInstance } from "./kitchen/instance";
    `,
    resolveDir: process.cwd() + "/src/component-browser",
  },
  write: false, bundle: true, format: "iife", globalName: "inspection",
});
const script = client.outputFiles[0].text;
const { sections, selection } = await import("data:text/javascript;base64," + Buffer.from(script + "\nexport const { sections, selection } = inspection;").toString("base64"));
const launch = () => puppeteer.launch({
  executablePath: process.env.CHROME_PATH || "/usr/bin/google-chrome", headless: true, args: ["--disable-dev-shm-usage", "--disable-background-timer-throttling", "--disable-renderer-backgrounding"],
});
const samples = [];
for (const phone of [false, true]) {
  for (const section of sections) {
    if (phone && section.key === "next-service") continue;
    samples.push({ section: section.id, ...(phone && { phone }) });
  }
  for (const [section, state] of [
    ["G2", "services"], ["G2", "brief"], ["G2", "message"], ["G2", "confirmation"],
    ["H2", "project"], ["W2", "project"], ["S8", "project"], ["C3", "project"], ["T1", "camera"], ["G4", "paused"],
  ]) {
    if (phone && state === "project") continue;
    samples.push({ section, state, ...(phone && { phone }) });
  }
  for (const section of sections) {
    if (phone && section.key === "next-service") continue;
    const { chapter, example } = selection(section.id);
    for (const { slug } of chapter.examples ?? []) {
      if (slug !== example?.slug) samples.push({ section: section.id, example: slug, ...(phone && { phone }) });
    }
  }
}
async function makePage(browser) {
  const page = await browser.newPage();
  page.setDefaultTimeout(30000);
  await page.setRequestInterception(true);
  page.on("request", (req) => {
    const url = new URL(req.url());
    if (req.method() !== "GET" || url.protocol.startsWith("http") && url.origin !== base.origin) void req.abort();
    else void req.continue();
  });
  return page;
}

async function read(page, sample) {
  const { section, state, phone, example } = sample;
  await page.setViewport(phone ? { width: 390, height: 844, hasTouch: true, isMobile: true } : { width: 1792, height: 1063 });
  const url = new URL(base);
  url.search = new URLSearchParams({ section, ...(example && { example }) });
  await page.goto(url.href, { waitUntil: "domcontentloaded" });
  await page.waitForSelector('[data-section-ready="true"]');
  await page.addScriptTag({ content: script });
  await page.evaluate(async ({ section, state }) => {
    const api = window.inspection;
    const ref = api.sections.find((item) => item.id === section);
    await document.fonts.ready;
    if (state) await api.prepareInstance(document, ref, state);
  }, { section, state });
  await new Promise((resolve) => setTimeout(resolve, state ? 700 : 350));
  return page.evaluate((section) => {
    const api = window.inspection;
    const ref = api.sections.find((item) => item.id === section);
    const tree = api.collectParts(document, ref);
    function serialize(item) {
      const node = [api.partName(item), item.children.map(serialize)];
      if (item.local) node.push("local");
      return node;
    }
    return tree.map(serialize);
  }, section);
}

// A background tab suspends the replica's animation frames. Each worker
// owns a foreground tab, but all results keep the original sample order.
const check = process.argv.includes("--check");
// A normal sync also covers every individual service and case. The check
// visits each section and state at both breakpoints without changing files.
const pending = check ? samples.filter(s => !s.example) : samples.slice();
await Promise.all(Array.from({ length: 4 }, async () => {
  const browser = await launch();
  try {
    const page = await makePage(browser);
    while (pending.length) {
      const sample = pending.shift();
      sample.parts = await read(page, sample).catch(error => { throw Error(JSON.stringify(sample), { cause: error }); });
      if (!sample.parts.length) throw Error("Empty section " + JSON.stringify(sample));
      console.log(sample.section, sample.phone ? "phone" : "desktop", sample.state || sample.example || "");
    }
  } finally {
    await browser.close();
  }
}));
const file = "src/component-browser/kitchen/parts.generated.json";
if (check) {
  const stored = JSON.parse(await readFile(file, "utf8"));
  const different = samples.filter((s, i) => !s.example && JSON.stringify(s) !== JSON.stringify(stored[i]));
  if (different.length) {
    throw Error("Section changes require a fresh sync: " + different.map(s =>
      [s.section, s.phone ? "phone" : "desktop", s.state].filter(Boolean).join("/")).join(", "));
  }
  console.log("All section layouts and alternate states agree with the Gallery.");
} else {
  await writeFile(file, "[\n" + samples.map(s => JSON.stringify(s)).join(",\n") + "\n]\n");
}
