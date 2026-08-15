import { access, mkdir, readFile, readdir, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const SITE_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PAGE_ROOT = path.join(SITE_ROOT, "public/source-pages");
const MEDIA_ROOT = path.join(SITE_ROOT, "public/source-media");
const MEDIA_MANIFEST = path.join(MEDIA_ROOT, "manifest.json");
const UPLOAD_PREFIX = "/wp-content/uploads/";
const SOURCE_URL_PATTERN = /https:\/\/(?:www\.)?lamalama\.com\/wp-content\/uploads\/[^\s"'<>),]+/gi;
const DEFAULT_CONCURRENCY = 8;
const MAX_ATTEMPTS = 3;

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

function withoutResponsiveSources(html) {
  return html
    .replace(/\s(?:srcset|data-srcset)="[^"]*"/gi, "")
    .replace(/\s(?:srcset|data-srcset)='[^']*'/gi, "");
}

function mediaLocation(sourceUrl) {
  const url = new URL(sourceUrl);
  const marker = url.pathname.indexOf(UPLOAD_PREFIX);
  if (marker < 0) throw new Error(`Not a WordPress upload URL: ${sourceUrl}`);

  const encodedRelative = url.pathname.slice(marker + UPLOAD_PREFIX.length);
  const segments = encodedRelative
    .split("/")
    .filter(Boolean)
    .map((segment) => decodeURIComponent(segment));

  if (segments.some((segment) => segment === "." || segment === "..")) {
    throw new Error(`Unsafe media path: ${sourceUrl}`);
  }

  const relativePath = path.join(...segments);
  const publicUrl = `/source-media/${segments.map((segment) => encodeURIComponent(segment)).join("/")}`;
  return { relativePath, publicUrl };
}

async function exists(filename) {
  try {
    await access(filename);
    return (await stat(filename)).size > 0;
  } catch {
    return false;
  }
}

async function download(sourceUrl) {
  const location = mediaLocation(sourceUrl);
  const filename = path.join(MEDIA_ROOT, location.relativePath);
  if (await exists(filename)) {
    return { sourceUrl, ...location, filename, cached: true, bytes: (await stat(filename)).size };
  }

  let lastError;
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt += 1) {
    try {
      const response = await fetch(sourceUrl, {
        redirect: "follow",
        headers: { "user-agent": "LamaLama portable media sync" },
        signal: AbortSignal.timeout(60_000),
      });
      if (!response.ok) throw new Error(`${response.status} ${response.statusText}`);

      const bytes = Buffer.from(await response.arrayBuffer());
      await mkdir(path.dirname(filename), { recursive: true });
      await writeFile(filename, bytes);
      return { sourceUrl, ...location, filename, cached: false, bytes: bytes.length };
    } catch (error) {
      lastError = error;
      if (attempt < MAX_ATTEMPTS) {
        await new Promise((resolve) => setTimeout(resolve, attempt * 500));
      }
    }
  }

  throw new Error(`${sourceUrl}: ${lastError instanceof Error ? lastError.message : String(lastError)}`);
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

const args = parseArgs(process.argv.slice(2));
const requestedConcurrency = Number.parseInt(String(args.concurrency ?? DEFAULT_CONCURRENCY), 10);
const concurrency = Number.isFinite(requestedConcurrency)
  ? Math.max(1, requestedConcurrency)
  : DEFAULT_CONCURRENCY;

const pageFiles = (await readdir(PAGE_ROOT))
  .filter((filename) => filename.endsWith(".html"))
  .sort();
const pages = [];
const sourceUrls = new Set();

for (const filename of pageFiles) {
  const fullPath = path.join(PAGE_ROOT, filename);
  const html = withoutResponsiveSources(await readFile(fullPath, "utf8"));
  for (const match of html.matchAll(SOURCE_URL_PATTERN)) sourceUrls.add(match[0]);
  pages.push({ filename, fullPath, html });
}

const sources = [...sourceUrls].sort();
const failures = [];
let completed = 0;

process.stdout.write(`Localizing ${sources.length} source media files from ${pages.length} page fragments.\n`);
await mkdir(MEDIA_ROOT, { recursive: true });

const downloads = await mapConcurrent(sources, concurrency, async (sourceUrl) => {
  try {
    const result = await download(sourceUrl);
    completed += 1;
    if (completed % 25 === 0 || completed === sources.length) {
      process.stdout.write(`Media ${completed}/${sources.length}\n`);
    }
    return result;
  } catch (error) {
    const failure = error instanceof Error ? error.message : String(error);
    failures.push(failure);
    process.stderr.write(`${failure}\n`);
    return null;
  }
});

const successful = downloads.filter(Boolean);
const replacements = new Map(successful.map((item) => [item.sourceUrl, item.publicUrl]));

for (const page of pages) {
  const localized = page.html.replace(SOURCE_URL_PATTERN, (sourceUrl) => replacements.get(sourceUrl) ?? sourceUrl);
  await writeFile(page.fullPath, localized);
}

const manifest = {
  version: 1,
  generatedAt: new Date().toISOString(),
  pageCount: pages.length,
  mediaCount: successful.length,
  failureCount: failures.length,
  totalBytes: successful.reduce((sum, item) => sum + item.bytes, 0),
  files: successful.map((item) => ({
    sourceUrl: item.sourceUrl,
    publicUrl: item.publicUrl,
    bytes: item.bytes,
  })),
  failures,
};

await writeFile(MEDIA_MANIFEST, `${JSON.stringify(manifest, null, 2)}\n`);
process.stdout.write(
  `Wrote ${path.relative(SITE_ROOT, MEDIA_MANIFEST)} with ${successful.length} media files and ${failures.length} failures.\n`,
);

if (failures.length > 0) process.exitCode = 1;
