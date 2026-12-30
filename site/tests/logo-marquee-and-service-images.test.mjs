import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const sourcePagesRoot = path.join(projectRoot, "public", "source-pages");
const marqueePages = [
  "home.html",
  "services--branding.html",
  "services--websites.html",
  "services--ecommerce.html",
  "services--marketing.html",
];

test("logo sections retain four identical source logo groups", async () => {
  for (const file of marqueePages) {
    const markup = await readFile(path.join(sourcePagesRoot, file), "utf8");
    const block = markup.match(
      /<div class="ll-block--logo-marquee js-marquee-container[^"]*"[^>]*>([\s\S]*?)<\/div>/,
    );
    assert.ok(block, `${file}: missing logo marquee`);

    const sources = [...block[1].matchAll(/<img[\s\S]*?\bsrc="([^"]+)"/g)].map(
      (match) => match[1],
    );
    assert.equal(sources.length, 28, `${file}: expected four seven-logo groups`);
    const group = sources.slice(0, 7);
    for (let index = 1; index < 4; index += 1) {
      assert.deepEqual(
        sources.slice(index * 7, (index + 1) * 7),
        group,
        `${file}: repeated logo group ${index + 1} differs`,
      );
    }
  }
});

test("source logo motion includes the scroll-linked driver and drag cleanup", async () => {
  const source = await readFile(
    path.join(projectRoot, "src", "components", "source-page.tsx"),
    "utf8",
  );
  const styles = await readFile(
    path.join(projectRoot, "app", "replica-page.css"),
    "utf8",
  );

  assert.match(source, /lastScrollProgress:\s*-1/);
  assert.match(source, /const progress = -1 \+ normalized \* 2/);
  assert.match(source, /moveBy\(delta \* 300\)/);
  assert.match(source, /addEventListener\("scroll", scheduleScrollProgress/);
  assert.match(source, /removeEventListener\("scroll", scheduleScrollProgress/);
  assert.match(styles, /touch-action:\s*pan-y/);
});

test("every service-page image is saved locally and non-empty", async () => {
  for (const file of marqueePages.slice(1)) {
    const markup = await readFile(path.join(sourcePagesRoot, file), "utf8");
    const sources = [...markup.matchAll(/<img[\s\S]*?\bsrc="([^"]+)"/g)].map(
      (match) => match[1],
    );
    assert.ok(sources.length > 0, `${file}: no images`);

    for (const source of new Set(sources)) {
      assert.match(source, /^\/source-media\//, `${file}: remote image ${source}`);
      const asset = await stat(path.join(projectRoot, "public", source));
      assert.ok(asset.isFile() && asset.size > 0, `${file}: missing image ${source}`);
    }
  }
});
