import { readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const SITE_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PAGE_MANIFEST_PATH = path.join(SITE_ROOT, "public/source-pages/manifest.json");
const MEDIA_MANIFEST_PATH = path.join(SITE_ROOT, "public/source-media/manifest.json");
const OUTPUT_PATH = path.join(SITE_ROOT, "src/data/responsive-media.generated.json");
const DEFAULT_CONCURRENCY = 6;
const REQUEST_TIMEOUT_MS = 45_000;

function parseArgs(argv) {
  const values = {};
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    if (!token.startsWith("--")) continue;
    const key = token.slice(2);
    const next = argv[index + 1];
    values[key] = next && !next.startsWith("--") ? next : true;
    if (values[key] === next) index += 1;
  }
  return values;
}

function decodeHtml(value) {
  return value
    .replaceAll("&amp;", "&")
    .replaceAll("&quot;", '"')
    .replaceAll("&#039;", "'")
    .replaceAll("&apos;", "'");
}

function tagAttributes(tag) {
  const attributes = new Map();
  const pattern = /([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
  for (const match of tag.matchAll(pattern)) {
    const name = match[1].toLowerCase();
    if (name === "img") continue;
    attributes.set(name, decodeHtml(match[2] ?? match[3] ?? match[4] ?? ""));
  }
  return attributes;
}

function dimensionPair(url) {
  let pathname;
  try {
    pathname = decodeURIComponent(new URL(url, "https://lamalama.com/").pathname);
  } catch {
    return null;
  }
  const match = pathname.match(/-(\d+)x(\d+)(?=\.[a-z0-9]+$)/i);
  if (!match) return null;
  const width = Number.parseInt(match[1], 10);
  const height = Number.parseInt(match[2], 10);
  return width > 0 && height > 0 ? [width, height] : null;
}

function srcsetCandidates(srcset, fallbackDimensions) {
  const candidates = [];
  for (const entry of srcset.split(",")) {
    const match = entry.trim().match(/^(\S+)\s+(\d+(?:\.\d+)?)w$/i);
    if (!match) continue;
    const descriptorWidth = Number.parseFloat(match[2]);
    const dimensions = dimensionPair(match[1]) ?? fallbackDimensions;
    if (!dimensions || !(descriptorWidth > 0)) continue;
    candidates.push([descriptorWidth, dimensions[0], dimensions[1]]);
  }

  return [...new Map(candidates.map((candidate) => [candidate[0], candidate])).values()]
    .sort((left, right) => left[0] - right[0]);
}

function sourcePathname(value) {
  try {
    return new URL(value, "https://lamalama.com/").pathname;
  } catch {
    return "";
  }
}

async function fetchText(url) {
  const response = await fetch(url, {
    redirect: "follow",
    headers: { "user-agent": "LamaLama responsive media metadata sync" },
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });
  if (!response.ok) throw new Error(`${url} returned ${response.status}`);
  return response.text();
}

async function mapConcurrent(values, concurrency, callback) {
  const results = new Array(values.length);
  let cursor = 0;

  async function worker() {
    while (cursor < values.length) {
      const index = cursor;
      cursor += 1;
      results[index] = await callback(values[index], index);
    }
  }

  await Promise.all(
    Array.from({ length: Math.min(concurrency, values.length) }, () => worker()),
  );
  return results;
}

function extractEntries(html, publicBySourcePath) {
  const entries = [];
  for (const imageTag of html.matchAll(/<img\b[^>]*>/gi)) {
    const attributes = tagAttributes(imageTag[0]);
    const classes = attributes.get("class")?.split(/\s+/) ?? [];
    if (!classes.includes("ll-part--webgl-image")) continue;

    const source = attributes.get("src") ?? attributes.get("data-src") ?? "";
    const publicUrl = publicBySourcePath.get(sourcePathname(source));
    const srcset = attributes.get("srcset") ?? attributes.get("data-srcset") ?? "";
    if (!publicUrl || !srcset) continue;

    const attributeWidth = Number.parseInt(
      attributes.get("width") ?? attributes.get("data-width") ?? "",
      10,
    );
    const attributeHeight = Number.parseInt(
      attributes.get("height") ?? attributes.get("data-height") ?? "",
      10,
    );
    const fallbackDimensions = dimensionPair(source) ?? (
      attributeWidth > 0 && attributeHeight > 0 ? [attributeWidth, attributeHeight] : null
    );
    const candidates = srcsetCandidates(srcset, fallbackDimensions);
    if (candidates.length > 0) entries.push([publicUrl, candidates]);
  }
  return entries;
}

function sameCandidates(left, right) {
  return JSON.stringify(left) === JSON.stringify(right);
}

const args = parseArgs(process.argv.slice(2));
const requestedConcurrency = Number.parseInt(String(args.concurrency ?? DEFAULT_CONCURRENCY), 10);
const concurrency = Number.isFinite(requestedConcurrency)
  ? Math.max(1, requestedConcurrency)
  : DEFAULT_CONCURRENCY;

const pageManifest = JSON.parse(await readFile(PAGE_MANIFEST_PATH, "utf8"));
const mediaManifest = JSON.parse(await readFile(MEDIA_MANIFEST_PATH, "utf8"));
const publicBySourcePath = new Map(
  mediaManifest.files.map((file) => [sourcePathname(file.sourceUrl), file.publicUrl]),
);
const routeFilter = typeof args.route === "string" ? args.route : null;
const routes = pageManifest.routes.filter((route) => !routeFilter || route.route === routeFilter);
if (routes.length === 0) throw new Error(`No source route matched ${routeFilter}`);

process.stdout.write(`Reading responsive image metadata from ${routes.length} source routes.\n`);
let completed = 0;
const routeEntries = await mapConcurrent(routes, concurrency, async (route) => {
  const html = await fetchText(route.sourceUrl);
  completed += 1;
  if (completed % 10 === 0 || completed === routes.length) {
    process.stdout.write(`Routes ${completed}/${routes.length}\n`);
  }
  return extractEntries(html, publicBySourcePath);
});

const manifest = new Map();
const conflicts = [];
for (const entries of routeEntries) {
  for (const [publicUrl, candidates] of entries) {
    const previous = manifest.get(publicUrl);
    if (previous && !sameCandidates(previous, candidates)) {
      conflicts.push(publicUrl);
      continue;
    }
    manifest.set(publicUrl, candidates);
  }
}

if (conflicts.length > 0) {
  throw new Error(`Conflicting responsive candidates for: ${[...new Set(conflicts)].join(", ")}`);
}

const sortedEntries = [...manifest.entries()].sort(([left], [right]) => left.localeCompare(right));
const output = `${JSON.stringify({
  version: 1,
  sourceRouteCount: routes.length,
  mediaCount: sortedEntries.length,
  conflictCount: conflicts.length,
  tupleFormat: ["srcset descriptor width", "intrinsic width", "intrinsic height"],
  files: Object.fromEntries(sortedEntries),
}, null, 2)}\n`;

await writeFile(OUTPUT_PATH, output);
process.stdout.write(
  `Wrote ${path.relative(SITE_ROOT, OUTPUT_PATH)} with ${sortedEntries.length} localized media records.\n`,
);
