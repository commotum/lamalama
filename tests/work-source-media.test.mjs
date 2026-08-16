import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const sourcePagesRoot = path.join(projectRoot, "public", "source-pages");

function occurrences(source, pattern) {
  return [...source.matchAll(pattern)].length;
}

test("the captured work page contains all 37 source case rows and their real videos", async () => {
  const work = await readFile(path.join(sourcePagesRoot, "work.html"), "utf8");

  assert.equal(occurrences(work, /\bclass=(?:"[^"]*\bjs-case-item\b[^"]*"|'[^']*\bjs-case-item\b[^']*')/gi), 37);
  assert.equal(occurrences(work, /\bdata-source-hls=/gi), 80);
  assert.equal(occurrences(work, /\/play_720p\.mp4/gi), 80);
  assert.equal(occurrences(work, /\bjs-work-categories\b/gi), 1);
  assert.equal(occurrences(work, /\bjs-tag-item\b/gi), 7);
  assert.doesNotMatch(work, /\/Showreel\.mp4/i);
});

test("every captured English case route retains source video URLs", async () => {
  const pageManifest = JSON.parse(
    await readFile(path.join(sourcePagesRoot, "manifest.json"), "utf8"),
  );
  const caseRoutes = pageManifest.routes.filter(({ route }) => route.startsWith("/cases/"));

  // The source exposes 37 current cases plus the legacy /cases/10-10/ alias.
  assert.equal(caseRoutes.length, 38);
  for (const entry of caseRoutes) {
    const fragment = await readFile(path.join(projectRoot, "public", entry.file), "utf8");
    assert.match(fragment, /\bdata-source-hls=/i, entry.route);
    assert.match(fragment, /\/play_720p\.mp4/i, entry.route);
    assert.doesNotMatch(fragment, /\/Showreel\.mp4/i, entry.route);
  }
});

test("the reusable source-video manifest covers every English work placement", async () => {
  const videoManifest = JSON.parse(
    await readFile(
      path.join(projectRoot, "public", "source-media", "video-manifest.json"),
      "utf8",
    ),
  );

  assert.equal(videoManifest.routeCount, 39);
  assert.equal(videoManifest.occurrenceCount, 394);
  assert.equal(videoManifest.uniqueVideoCount, 80);
  assert.equal(videoManifest.files.length, 80);
  assert.equal(videoManifest.occurrences.length, 394);

  for (const video of videoManifest.files) {
    assert.match(video.sourceHls, /^https:\/\/[^/]+\.b-cdn\.net\/.+\/playlist\.m3u8$/);
    assert.equal(
      video.sourceMp4,
      video.sourceHls.replace(/\/playlist\.m3u8$/, "/play_720p.mp4"),
    );
  }
});
