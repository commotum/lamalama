import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { createServer } from "vite";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const sourceDirectory = path.join(projectRoot, "public", "source-pages");
const catalog = JSON.parse(
  await readFile(path.join(projectRoot, "src", "replica-kit", "catalog.generated.json"), "utf8"),
);

async function observedFamilies() {
  const files = (await readdir(sourceDirectory)).filter((file) => file.endsWith(".html")).sort();
  const counts = new Map();
  const pages = new Map();
  for (const file of files) {
    const html = await readFile(path.join(sourceDirectory, file), "utf8");
    const inFile = new Set();
    for (const match of html.matchAll(/data-component\s*=\s*(["'])([^"']+)\1/gi)) {
      counts.set(match[2], (counts.get(match[2]) ?? 0) + 1);
      inFile.add(match[2]);
    }
    for (const component of inFile) pages.set(component, (pages.get(component) ?? 0) + 1);
  }
  return { counts, files, pages };
}

test("generated catalog covers every captured data-component family and occurrence", async () => {
  const observed = await observedFamilies();
  const expectedNames = [...observed.counts.keys()].sort();
  const catalogNames = catalog.families.map(({ component }) => component).sort();
  assert.deepEqual(catalogNames, expectedNames);
  assert.equal(catalog.familyCount, expectedNames.length);
  assert.equal(catalog.sourcePageFileCount, observed.files.length);
  for (const entry of catalog.families) {
    assert.equal(entry.occurrences, observed.counts.get(entry.component), entry.component);
    assert.equal(entry.sourcePageCount, observed.pages.get(entry.component), entry.component);
  }
});

test("two independently configured exact fragments render together", async (context) => {
  const vite = await createServer({
    appType: "custom",
    configFile: false,
    logLevel: "silent",
    root: projectRoot,
    server: {
      middlewareMode: true,
      watch: { ignored: ["**/visual-qa/artifacts/**"] },
    },
  });
  context.after(() => vite.close());
  const kit = await vite.ssrLoadModule("/src/replica-kit/index.ts");
  const home = await readFile(path.join(sourceDirectory, "home.html"), "utf8");
  const [imageHtml] = kit.extractSourceComponentMarkup(home, "parts/img");
  const [buttonHtml] = kit.extractSourceComponentMarkup(home, "parts/buttons/button");
  assert.ok(imageHtml);
  assert.ok(buttonHtml);

  const output = renderToStaticMarkup(
    React.createElement(
      kit.ReplicaKitProvider,
      { config: { assets: { baseUrl: "/portable-kit/" } } },
      React.createElement(
        "div",
        null,
        React.createElement(kit.ImgPartFragment, { html: imageHtml }),
        React.createElement(kit.ButtonsButtonPartFragment, { html: buttonHtml }),
      ),
    ),
  );

  assert.equal((output.match(/data-replica-fragment-id=/g) ?? []).length, 2);
  assert.match(output, /data-source-component="parts\/img"/);
  assert.match(output, /data-source-component="parts\/buttons\/button"/);
  assert.match(output, /\/portable-kit\/source-media\//);
  assert.equal(Object.keys(kit.sourceComponentWrappers).length, catalog.familyCount);
  for (const family of catalog.families) {
    assert.equal(typeof kit.sourceComponentWrappers[family.component], "function", family.component);
  }
});
