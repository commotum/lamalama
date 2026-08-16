import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

const SITE_ORIGIN = "https://lamalama.com";
const SITEMAP_INDEX_URL = `${SITE_ORIGIN}/sitemap_index.xml`;
const SITE_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const OUTPUT_ROOT = path.join(SITE_ROOT, "public/source-pages");
const MANIFEST_PATH = path.join(OUTPUT_ROOT, "manifest.json");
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

function normalizeRoute(route) {
  const url = new URL(route, `${SITE_ORIGIN}/`);
  return url.pathname.startsWith("/") ? url.pathname : `/${url.pathname}`;
}

function routeKey(route) {
  const normalized = normalizeRoute(route).replace(/^\/+|\/+$/g, "");
  return normalized ? normalized.replaceAll("/", "--") : "home";
}

function decodeXml(value) {
  return value
    .replaceAll("&amp;", "&")
    .replaceAll("&lt;", "<")
    .replaceAll("&gt;", ">")
    .replaceAll("&quot;", '"')
    .replaceAll("&apos;", "'");
}

function xmlLocations(xml) {
  return [...xml.matchAll(/<loc>\s*([\s\S]*?)\s*<\/loc>/gi)].map((match) =>
    decodeXml(match[1].trim()),
  );
}

function isRuntimeHidingDeclaration(declaration) {
  const colon = declaration.indexOf(":");
  if (colon < 0) return false;

  const property = declaration.slice(0, colon).trim().toLowerCase();
  const value = declaration.slice(colon + 1).trim().toLowerCase();

  if (property === "opacity") {
    const numericValue = Number.parseFloat(value);
    return Number.isFinite(numericValue) && numericValue <= 0;
  }

  if (property === "clip-path" || property === "-webkit-clip-path") {
    return value !== "none";
  }

  if (property !== "transform") return false;

  // GSAP's captured reveal state moves copy down by 80–100%, or collapses
  // decorative rules/media to a zero scale. Preserve non-hiding transforms,
  // such as the logo marquee's translateX position.
  return (
    /translate(?:3d|x|y)?\([^)]*(?:80|100)%/i.test(value) ||
    /scale(?:3d|x|y)?\(\s*0(?:\D|$)/i.test(value) ||
    /scale\(\s*[^,]+,\s*0(?:\D|$)/i.test(value)
  );
}

function cleanInlineStyle(style) {
  return style
    .split(";")
    .map((declaration) => declaration.trim())
    .filter(Boolean)
    .filter((declaration) => !isRuntimeHidingDeclaration(declaration))
    .join(";");
}

function rewriteInternalHref(value) {
  if (value === "/work-duplicate/") {
    return "/nl/werk/";
  }

  if (
    value.startsWith("#") ||
    (value.startsWith("/") && !value.startsWith("//")) ||
    !/^(?:https?:)?\/\//i.test(value)
  ) {
    return value;
  }

  let parsed;
  try {
    parsed = new URL(value, `${SITE_ORIGIN}/`);
  } catch {
    return value;
  }

  if (!["lamalama.com", "www.lamalama.com"].includes(parsed.hostname.toLowerCase())) {
    return value;
  }

  return `${parsed.pathname}${parsed.search}${parsed.hash}` || "/";
}

function normalizeVideoAttributes(attributes) {
  return attributes
    .replace(
      /\s(?:src|data-src|data-mobile_src|data-mobile-src|data-src-mobile)=(?:"[^"]*"|'[^']*'|[^\s>]+)/gi,
      "",
    )
    .replace(
      /\s(?:autoplay|loop|muted|playsinline|preload)(?:=(?:"[^"]*"|'[^']*'|[^\s>]+))?/gi,
      "",
    )
    .trimEnd();
}

function videoAttribute(attributes, name) {
  const match = attributes.match(
    new RegExp(`\\s${name}=(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, "i"),
  );
  return match?.[1] ?? match?.[2] ?? match?.[3] ?? "";
}

function browserVideoSource(value) {
  if (!value) return "";
  try {
    const url = new URL(value, `${SITE_ORIGIN}/`);
    if (/\/playlist\.m3u8$/i.test(url.pathname)) {
      url.pathname = url.pathname.replace(/\/playlist\.m3u8$/i, "/play_720p.mp4");
    }
    return url.toString();
  } catch {
    return value;
  }
}

export function normalizeMain(html) {
  const startMatch = /<main\b[^>]*>/i.exec(html);
  if (!startMatch) throw new Error("Could not locate the source <main> element");

  const start = startMatch.index;
  const endToken = "</main>";
  const end = html.toLowerCase().indexOf(endToken, start);
  if (end < 0) throw new Error("Could not locate the closing source </main> element");

  let main = html.slice(start, end + endToken.length);

  main = main.replace(/\sstyle="([^"]*)"/gi, (_match, style) => {
    const cleaned = cleanInlineStyle(style);
    return cleaned ? ` style="${cleaned}"` : "";
  });
  main = main.replace(/\sstyle='([^']*)'/gi, (_match, style) => {
    const cleaned = cleanInlineStyle(style);
    return cleaned ? ` style='${cleaned}'` : "";
  });

  main = main.replace(/\bhref=("([^"]*)"|'([^']*)')/gi, (_match, quoted, double, single) => {
    const quote = quoted[0];
    const value = double ?? single ?? "";
    return `href=${quote}${rewriteInternalHref(value)}${quote}`;
  });

  main = main.replace(/<video\b([^>]*)>/gi, (_match, attributes) => {
    const normalized = normalizeVideoAttributes(attributes);
    const source =
      videoAttribute(attributes, "src") ||
      videoAttribute(attributes, "data-src") ||
      videoAttribute(attributes, "data-mobile_src") ||
      videoAttribute(attributes, "data-mobile-src") ||
      videoAttribute(attributes, "data-src-mobile");
    const browserSource = browserVideoSource(source);
    const sourceAttributes = browserSource
      ? ` data-source-hls="${source}" src="${browserSource}"`
      : ` src="/Showreel.mp4"`;
    return `<video${normalized}${sourceAttributes} preload="metadata" loop muted playsinline>`;
  });

  return main;
}

async function fetchText(url) {
  const response = await fetch(url, {
    headers: { "user-agent": "LamaLama visual reconstruction sync" },
    redirect: "follow",
    signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
  });

  if (!response.ok) throw new Error(`${url} returned ${response.status}`);
  return { text: await response.text(), finalUrl: response.url };
}

async function discoverRoutes(indexUrl) {
  const { text: indexXml } = await fetchText(indexUrl);
  const sitemapUrls = xmlLocations(indexXml).filter((url) => {
    const pathname = new URL(url, indexUrl).pathname;
    return /\/(?:page|case|service)-sitemap(?:\d+)?\.xml$/i.test(pathname);
  });

  if (sitemapUrls.length === 0) {
    throw new Error(`No page, case, or service sitemaps were found in ${indexUrl}`);
  }

  const routeSources = new Map();
  for (const sitemapUrl of sitemapUrls) {
    const { text: sitemapXml } = await fetchText(sitemapUrl);
    const kindMatch = new URL(sitemapUrl).pathname.match(/\/(page|case|service)-sitemap/i);
    const kind = kindMatch?.[1] ?? "page";

    for (const location of xmlLocations(sitemapXml)) {
      const sourceUrl = new URL(location, SITE_ORIGIN);
      if (!["lamalama.com", "www.lamalama.com"].includes(sourceUrl.hostname.toLowerCase())) {
        continue;
      }

      const route = normalizeRoute(sourceUrl.pathname);
      if (!routeSources.has(route)) {
        routeSources.set(route, { route, sourceUrl: sourceUrl.toString(), kind });
      }
    }
  }

  const routes = [...routeSources.values()].sort((left, right) => {
    if (left.route === "/") return -1;
    if (right.route === "/") return 1;
    return left.route.localeCompare(right.route);
  });

  return { sitemapUrls, routes };
}

async function syncRoute(routeRecord) {
  const { text: html, finalUrl } = await fetchText(routeRecord.sourceUrl);
  const main = normalizeMain(html);
  const key = routeKey(routeRecord.route);
  const filename = `${key}.html`;

  await writeFile(path.join(OUTPUT_ROOT, filename), main);

  return {
    ...routeRecord,
    key,
    file: `/source-pages/${filename}`,
    bytes: Buffer.byteLength(main),
    finalUrl,
  };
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

async function syncOne(route) {
  const normalizedRoute = normalizeRoute(route);
  const result = await syncRoute({
    route: normalizedRoute,
    sourceUrl: new URL(normalizedRoute, `${SITE_ORIGIN}/`).toString(),
    kind: "manual",
  });
  process.stdout.write(
    `${result.route} -> ${result.file.replace(/^\//, "")} (${result.bytes} bytes)\n`,
  );
}

async function syncAll(indexUrl, concurrency) {
  const { sitemapUrls, routes } = await discoverRoutes(indexUrl);
  const failures = [];

  process.stdout.write(
    `Discovered ${routes.length} routes across ${sitemapUrls.length} sitemaps.\n`,
  );

  const results = await mapConcurrent(routes, concurrency, async (routeRecord) => {
    try {
      const result = await syncRoute(routeRecord);
      process.stdout.write(
        `${result.route} -> ${result.file.replace(/^\//, "")} (${result.bytes} bytes)\n`,
      );
      return result;
    } catch (error) {
      const failure = {
        ...routeRecord,
        error: error instanceof Error ? error.message : String(error),
      };
      failures.push(failure);
      process.stderr.write(`${routeRecord.route} FAILED: ${failure.error}\n`);
      return null;
    }
  });

  const successfulRoutes = results.filter(Boolean);
  const manifest = {
    version: 1,
    sourceOrigin: SITE_ORIGIN,
    sitemapIndex: indexUrl,
    sitemaps: sitemapUrls,
    generatedAt: new Date().toISOString(),
    routeCount: successfulRoutes.length,
    failureCount: failures.length,
    byRoute: Object.fromEntries(successfulRoutes.map((result) => [result.route, result.file])),
    routes: successfulRoutes,
    failures,
  };

  await writeFile(MANIFEST_PATH, `${JSON.stringify(manifest, null, 2)}\n`);
  process.stdout.write(
    `Wrote ${path.relative(SITE_ROOT, MANIFEST_PATH)} with ${successfulRoutes.length} routes and ${failures.length} failures.\n`,
  );

  if (failures.length > 0) process.exitCode = 1;
}

if (path.resolve(process.argv[1] ?? "") === fileURLToPath(import.meta.url)) {
  const args = parseArgs(process.argv.slice(2));
  const concurrencyValue = Number.parseInt(String(args.concurrency ?? DEFAULT_CONCURRENCY), 10);
  const concurrency = Number.isFinite(concurrencyValue)
    ? Math.max(1, concurrencyValue)
    : DEFAULT_CONCURRENCY;

  await mkdir(OUTPUT_ROOT, { recursive: true });

  if (args.route) {
    await syncOne(String(args.route));
  } else {
    await syncAll(String(args["sitemap-index"] ?? SITEMAP_INDEX_URL), concurrency);
  }
}
