import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const siteRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const pagesRoot = path.join(siteRoot, "public/source-pages");
const pagesManifestPath = path.join(pagesRoot, "manifest.json");
const outputPath = path.join(siteRoot, "public/source-media/video-manifest.json");

function attribute(tag, name) {
  const match = tag.match(
    new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, "i"),
  );
  return match?.[1] ?? match?.[2] ?? match?.[3] ?? "";
}

const pagesManifest = JSON.parse(await readFile(pagesManifestPath, "utf8"));
const occurrences = [];
for (const page of pagesManifest.routes) {
  const html = await readFile(path.join(siteRoot, "public", page.file), "utf8");
  let index = 0;
  for (const match of html.matchAll(/<video\b[^>]*>/gi)) {
    const sourceHls = attribute(match[0], "data-source-hls");
    const sourceMp4 = attribute(match[0], "src");
    if (sourceHls && sourceMp4) {
      occurrences.push({ route: page.route, index, sourceHls, sourceMp4 });
    }
    index += 1;
  }
}

const files = [
  ...new Map(
    occurrences.map((video) => [
      `${video.sourceHls}\n${video.sourceMp4}`,
      { sourceHls: video.sourceHls, sourceMp4: video.sourceMp4 },
    ]),
  ).values(),
];
const routes = [...new Set(occurrences.map((video) => video.route))];
await writeFile(
  outputPath,
  `${JSON.stringify(
    {
      version: 1,
      generatedAt: new Date().toISOString(),
      routeCount: routes.length,
      occurrenceCount: occurrences.length,
      uniqueVideoCount: files.length,
      files,
      occurrences,
    },
    null,
    2,
  )}\n`,
);
process.stdout.write(
  `Wrote ${path.relative(siteRoot, outputPath)} with ${files.length} source videos across ${occurrences.length} placements.\n`,
);
