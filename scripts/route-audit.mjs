import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import process from "node:process";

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

function absoluteUrl(base, route) {
  return new URL(route.replace(/^\//, ""), base.endsWith("/") ? base : `${base}/`).toString();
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
const base = String(args.base || process.env.LOCAL_BASE_URL || "http://localhost:3000/");
const manifestPath = path.resolve(
  String(args.manifest || "public/source-pages/manifest.json"),
);
const concurrency = Math.max(1, Number(args.concurrency || 8));
const manifest = JSON.parse(await readFile(manifestPath, "utf8"));

let routes = manifest.routes || [];
if (routes.some((entry) => !entry.route || !entry.file)) {
  const sourceManifestPath = path.resolve(
    String(args["source-manifest"] || "public/source-pages/manifest.json"),
  );
  const sourceManifest = JSON.parse(await readFile(sourceManifestPath, "utf8"));
  const sourceByRoute = new Map(
    sourceManifest.routes.map((entry) => [entry.route, entry]),
  );
  routes = routes.map((entry) => {
    const route = entry.local || entry.route;
    const source = sourceByRoute.get(route);
    if (!route || !source?.file) {
      throw new Error(`No source fragment mapping found for ${route || entry.name || "route"}`);
    }
    return { ...entry, route, file: source.file };
  });
}

const results = await mapConcurrent(routes, concurrency, async (entry) => {
  const pageUrl = absoluteUrl(base, entry.route);
  const fragmentUrl = absoluteUrl(base, entry.file);
  try {
    const [page, fragment] = await Promise.all([
      fetch(pageUrl, { redirect: "follow", signal: AbortSignal.timeout(30_000) }),
      fetch(fragmentUrl, { redirect: "follow", signal: AbortSignal.timeout(30_000) }),
    ]);
    const fragmentHtml = await fragment.text();
    const passed =
      page.ok &&
      fragment.ok &&
      /^<main\b/i.test(fragmentHtml.trim()) &&
      fragmentHtml.includes('id="page"');
    return {
      route: entry.route,
      page: { requested: pageUrl, final: page.url, status: page.status },
      fragment: {
        requested: fragmentUrl,
        final: fragment.url,
        status: fragment.status,
        bytes: Buffer.byteLength(fragmentHtml),
      },
      passed,
    };
  } catch (error) {
    return {
      route: entry.route,
      page: { requested: pageUrl },
      fragment: { requested: fragmentUrl },
      passed: false,
      error: error instanceof Error ? error.message : String(error),
    };
  }
});

const failures = results.filter((result) => !result.passed);
const report = {
  generatedAt: new Date().toISOString(),
  base,
  manifest: path.relative(process.cwd(), manifestPath),
  routeCount: results.length,
  passed: results.length - failures.length,
  failed: failures.length,
  results,
};

if (args.out && args.out !== true) {
  const outputPath = path.resolve(String(args.out));
  await mkdir(path.dirname(outputPath), { recursive: true });
  await writeFile(outputPath, `${JSON.stringify(report, null, 2)}\n`);
  process.stdout.write(
    `Route audit complete: ${report.passed} passed, ${report.failed} failed.\n` +
      `Report: ${path.relative(process.cwd(), outputPath)}\n`,
  );
} else {
  process.stdout.write(`${JSON.stringify(report, null, 2)}\n`);
}
if (failures.length > 0) process.exitCode = 1;
