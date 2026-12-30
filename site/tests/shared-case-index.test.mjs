import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const sourcePagesRoot = path.join(projectRoot, "public", "source-pages");
const caseItemPattern = () =>
  /<button\b(?=[^>]*\bjs-case-item\b)[^>]*>[\s\S]*?<\/button>/gi;

function itemsBySlug(markup) {
  return new Map(
    [...markup.matchAll(caseItemPattern())].map((match) => [
      match[0].match(/\bdata-slug\s*=\s*(["'])(.*?)\1/i)?.[2],
      match[0],
    ]),
  );
}

test("Home composes its selected case rows from the canonical Work components", async (context) => {
  const vite = await createServer({
    appType: "custom",
    configFile: false,
    logLevel: "silent",
    root: projectRoot,
    server: { middlewareMode: true },
  });
  context.after(() => vite.close());
  const { composeSharedCaseIndexMarkup } = await vite.ssrLoadModule(
    "/src/replica-kit/compose-shared-case-index.ts",
  );
  const [home, work] = await Promise.all([
    readFile(path.join(sourcePagesRoot, "home.html"), "utf8"),
    readFile(path.join(sourcePagesRoot, "work.html"), "utf8"),
  ]);

  const composed = composeSharedCaseIndexMarkup(home, work);
  const homeItems = itemsBySlug(home);
  const composedItems = itemsBySlug(composed);
  const workItems = itemsBySlug(work);

  assert.equal(composedItems.size, 7);
  assert.deepEqual([...composedItems.keys()], [...homeItems.keys()]);
  for (const [slug, item] of composedItems) {
    assert.equal(item, workItems.get(slug), slug);
    assert.doesNotMatch(item, /\/Showreel\.mp4/i, slug);
  }
  assert.doesNotMatch(composed, /\bjs-work-categories\b/i);
});
