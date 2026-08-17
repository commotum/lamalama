import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { createServer } from "vite";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

test("pitchdeck ships the ten captured source slides and intact final controls", async (context) => {
  const vite = await createServer({
    appType: "custom",
    configFile: false,
    logLevel: "silent",
    root: projectRoot,
    server: { middlewareMode: true },
  });
  context.after(() => vite.close());
  const { pitchdeckSlidesMarkup } = await vite.ssrLoadModule(
    "/src/data/pitchdeck-slides.ts",
  );

  assert.equal(pitchdeckSlidesMarkup.length, 10);
  for (const slide of pitchdeckSlidesMarkup) {
    assert.match(slide, /\bjs-pitchdeck-slide\b/);
    assert.match(slide, /\breplica-source-deck-slide\b/);
  }
  const finalSlide = pitchdeckSlidesMarkup.at(-1);
  assert.equal((finalSlide.match(/\bjs-hover-inner\b/g) ?? []).length, 2);
  assert.equal((finalSlide.match(/\bjs-arrow-hover\b/g) ?? []).length, 2);
  assert.equal((finalSlide.match(/\bjs-animation-target\b/g) ?? []).length, 6);
  assert.equal((finalSlide.match(/data-force-enter/g) ?? []).length, 2);
  assert.match(finalSlide, /data-component="blocks\/contact_card"/);
  assert.match(finalSlide, /src="\/Showreel\.mp4"/);
});

test("pitchdeck controller retains the production timing and breakpoint contract", async () => {
  const shell = await readFile(
    path.join(projectRoot, "src", "components", "site-shell.tsx"),
    "utf8",
  );
  const buttons = await readFile(
    path.join(projectRoot, "src", "replica-kit", "enhance-source-buttons.ts"),
    "utf8",
  );
  const css = await readFile(path.join(projectRoot, "app", "replica-global.css"), "utf8");

  assert.match(shell, /window\.innerWidth > 1000/);
  assert.match(shell, /window\.innerWidth >= 1000/);
  assert.match(shell, /openingDuration = hashOpening \? 1250 : 850/);
  assert.match(shell, /closing \? 650 : openingDuration/);
  assert.match(shell, /duration: window\.innerWidth > 1000 && thumbnailsOpen \? 750 : 500/);
  assert.match(shell, /\}, 400\);/);
  assert.match(shell, /\}, 2500\);/);
  assert.match(shell, /manualEntry: true/);
  assert.match(shell, /pendingThumbnailFlip/);
  assert.match(shell, /composite: desktopFlip \? "add" : "replace"/);
  assert.match(shell, /pitchdeckSlidesInnerHtml/);
  assert.match(buttons, /enterWithin/);
  assert.match(buttons, /manualEntry/);
  assert.match(css, /@media \(width: 1000px\)/);
  assert.match(css, /width: 11\.5rem/);
  assert.match(css, /is-flipping-thumbnails/);
  assert.match(css, /is-flipping-thumbnails[\s\S]*transition: none/);
  assert.match(css, /transition: transform 500ms cubic-bezier\(\.16, 1, \.3, 1\)/);
  assert.doesNotMatch(css, /is-opening\.thumbs-open .*animation/s);
});
