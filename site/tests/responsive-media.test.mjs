import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const pageManifest = JSON.parse(
  await readFile(path.join(projectRoot, "public", "source-pages", "manifest.json"), "utf8"),
);
const responsiveMediaManifest = JSON.parse(
  await readFile(
    path.join(projectRoot, "src", "data", "responsive-media.generated.json"),
    "utf8",
  ),
);

const expectedSlots = new Map([
  ["(max-width: 1000px) 100vw, 10rem", [390, 160, 160]],
  ["(max-width: 1000px) 100vw, 50vw", [390, 609.5, 720]],
  ["100vw", [390, 1219, 1440]],
  ["(max-width: 1000px) 50vw, 180px", [195, 180, 180]],
  ["(max-width: 1000px) 90px, 9vw", [90, 109.71, 129.6]],
  ["90px", [90, 90, 90]],
  ["(max-width: 1000px) 50vw, 250px", [195, 250, 250]],
  ["50vw", [195, 609.5, 720]],
]);
const viewports = [390, 1219, 1440];

function attribute(tag, name) {
  const match = tag.match(
    new RegExp(`\\b${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, "i"),
  );
  return match?.[1] ?? match?.[2] ?? match?.[3] ?? null;
}

function webglImages(html) {
  return [...html.matchAll(/<img\b[^>]*>/gi)]
    .map(([tag]) => ({
      classes: attribute(tag, "class")?.split(/\s+/).filter(Boolean) ?? [],
      sizes: attribute(tag, "sizes"),
      src: attribute(tag, "src"),
    }))
    .filter(({ classes }) => classes.includes("ll-part--webgl-image"));
}

function mediaMatcher(viewportWidth) {
  return (condition) => {
    const maxWidth = condition.match(/^\(max-width:\s*(\d+(?:\.\d+)?)px\)$/i);
    if (maxWidth) return viewportWidth <= Number.parseFloat(maxWidth[1]);
    throw new Error(`Unexpected media condition in captured sizes: ${condition}`);
  };
}

test("resolves all eight captured sizes patterns at the three QA viewports", async (context) => {
  const vite = await createServer({
    appType: "custom",
    configFile: false,
    logLevel: "silent",
    root: projectRoot,
    resolve: { alias: { "@": projectRoot } },
    server: { middlewareMode: true },
  });
  context.after(() => vite.close());

  const responsiveMedia = await vite.ssrLoadModule("/src/lib/responsive-media.ts");
  assert.equal(typeof responsiveMedia.resolveResponsiveMediaSlotWidth, "function");
  assert.equal(typeof responsiveMedia.selectResponsiveMediaCandidate, "function");
  assert.equal(typeof responsiveMedia.applyResponsiveMediaAspectMetadata, "function");

  for (const [sizes, expectedWidths] of expectedSlots) {
    const actualWidths = viewports.map((viewportWidth) =>
      responsiveMedia.resolveResponsiveMediaSlotWidth(
        sizes,
        viewportWidth,
        900,
        16,
        mediaMatcher(viewportWidth),
      ),
    );
    assert.deepEqual(actualWidths, expectedWidths, sizes);
  }

  const candidates = responsiveMediaManifest.files[
    "/source-media/2026/04/Sony04-1200x800.jpg"
  ];
  assert.ok(candidates, "Sony04 responsive candidates must be generated");

  const selected = viewports.map((viewportWidth) => {
    const slotWidth = responsiveMedia.resolveResponsiveMediaSlotWidth(
      "(max-width: 1000px) 100vw, 50vw",
      viewportWidth,
      900,
      16,
      mediaMatcher(viewportWidth),
    );
    return responsiveMedia.selectResponsiveMediaCandidate(candidates, slotWidth, 1);
  });
  assert.deepEqual(selected, [
    [400, 400, 267],
    [800, 800, 533],
    [800, 800, 533],
  ]);
});

test("generated metadata exactly covers localized webgl images in all 91 fragments", async () => {
  assert.equal(pageManifest.routeCount, 91);
  assert.equal(pageManifest.routes.length, 91);
  assert.equal(responsiveMediaManifest.sourceRouteCount, 91);
  assert.equal(responsiveMediaManifest.conflictCount, 0);

  const localizedSources = new Set();
  const observedSizes = new Set();
  for (const route of pageManifest.routes) {
    const html = await readFile(path.join(projectRoot, "public", route.file), "utf8");
    for (const image of webglImages(html)) {
      if (image.sizes) observedSizes.add(image.sizes);
      if (image.src?.startsWith("/source-media/")) localizedSources.add(image.src);
    }
  }

  assert.deepEqual([...observedSizes].sort(), [...expectedSlots.keys()].sort());

  const generatedSources = Object.keys(responsiveMediaManifest.files);
  assert.equal(responsiveMediaManifest.mediaCount, generatedSources.length);
  assert.equal(localizedSources.size, generatedSources.length);
  assert.deepEqual([...localizedSources].sort(), generatedSources.sort());

  for (const [source, candidates] of Object.entries(responsiveMediaManifest.files)) {
    assert.ok(candidates.length > 0, source);
    assert.deepEqual(
      candidates.map(([descriptorWidth]) => descriptorWidth),
      candidates.map(([descriptorWidth]) => descriptorWidth).toSorted((left, right) => left - right),
      `${source} candidates must be sorted by descriptor width`,
    );
  }
});
