import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const pagesRoot = path.join(projectRoot, "public", "source-pages");
const routes = [
  { file: "home.html", items: 3, previews: 2 },
  { file: "about-us.html", items: 2, previews: 1 },
  { file: "services--branding.html", items: 1, previews: 1 },
  { file: "services--websites.html", items: 1, previews: 1 },
  { file: "services--ecommerce.html", items: 1, previews: 1 },
  { file: "services--marketing.html", items: 1, previews: 1 },
];

function occurrences(source, expression) {
  return [...source.matchAll(expression)].length;
}

test("every English sticky stack route retains its complete local media content", async () => {
  for (const route of routes) {
    const markup = await readFile(path.join(pagesRoot, route.file), "utf8");
    assert.equal(
      occurrences(markup, /\bjs-sticky-item-container\b/g),
      route.items,
      `${route.file}: sticky item count`,
    );
    assert.equal(
      occurrences(markup, /\bjs-sticky-item-showreel\b/g),
      route.previews,
      `${route.file}: sticky video count`,
    );

    const previews = [...markup.matchAll(
      /<div class="[^"]*\bjs-sticky-item-showreel\b[^"]*">([\s\S]*?)<\/video>/g,
    )];
    assert.equal(previews.length, route.previews, `${route.file}: preview markup`);
    for (const preview of previews) {
      assert.match(preview[1], /<div[^>]*\bjs-children-container\b/);
      assert.match(preview[1], /<video[\s\S]*?\bsrc="\/Showreel\.mp4"/);
    }
  }
});

test("sticky previews activate before stack transfer and retain explicit playback control", async () => {
  const source = await readFile(
    path.join(projectRoot, "src", "components", "source-page.tsx"),
    "utf8",
  );
  const styles = await readFile(path.join(projectRoot, "app", "replica-page.css"), "utf8");

  assert.match(source, /const stickyPreviewVideoObserver = new IntersectionObserver/);
  assert.match(source, /video\.poster = "\/Showreel-poster\.jpg"/);
  assert.match(source, /video\.src = "\/Showreel-sticky-preview-480\.mp4"/);
  assert.match(source, /video\.setAttribute\("fetchpriority", "high"\)/);
  assert.match(source, /video\.load\(\)/);
  assert.match(source, /rootMargin: "300px", threshold: 0/);
  assert.match(source, /stickyPreviewVideoObserver\.observe\(video\)/);
  assert.match(source, /stickyPreviewVideoObserver\.unobserve\(previewVideo\)/);
  assert.match(source, /if \(open\) playStickyPreview\(previewVideo\)/);
  assert.match(source, /else previewVideo\.pause\(\)/);
  assert.match(source, /stickyPreviewVideoObserver\.disconnect\(\)/);
  assert.match(styles, /@media \(max-width: 999px\)[\s\S]*?\.replica-source-sticky-stack\s*{\s*display: none;/);

  const preview = await stat(
    path.join(projectRoot, "public", "Showreel-sticky-preview-480.mp4"),
  );
  const poster = await stat(path.join(projectRoot, "public", "Showreel-poster.jpg"));
  assert.ok(preview.size > 0 && preview.size < 1_000_000, "optimized sticky preview size");
  assert.ok(poster.size > 0 && poster.size < 100_000, "sticky preview poster size");
});
