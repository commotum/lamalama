import { mkdir, readFile, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

export const VISUAL_MATRIX_VIEWPORTS = [
  "desktop-1219x998",
  "desktop-1440x900",
  "mobile-390x844",
];

export const VISUAL_MATRIX_POSITIONS = ["top", "middle", "bottom"];

function sanitizeName(value) {
  return String(value)
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function expandManifest(manifest) {
  const routes = [...(manifest.routes || [])];
  for (const item of manifest.cases || []) {
    const slug = typeof item === "string" ? item : item.slug;
    const nlSlug = typeof item === "string" ? item : item.nlSlug || item.slug;
    routes.push({ name: `case-${slug}` });
    routes.push({ name: `nl-case-${nlSlug}` });
  }
  return routes.map((route) => ({ ...route, name: sanitizeName(route.name) }));
}

function issue(code, message, details = {}) {
  return { code, message, ...details };
}

function compareIssues(left, right) {
  return [left.code, left.route, left.viewport, left.position, left.source, left.message]
    .map((value) => String(value || ""))
    .join("\u0000")
    .localeCompare(
      [right.code, right.route, right.viewport, right.position, right.source, right.message]
        .map((value) => String(value || ""))
        .join("\u0000"),
    );
}

function mean(values) {
  if (values.length === 0) return null;
  return values.reduce((total, value) => total + value, 0) / values.length;
}

function maximum(values) {
  return values.length === 0 ? null : Math.max(...values);
}

function metricSummary(samples) {
  return {
    samples: samples.length,
    normal: {
      meanMismatchPercent: mean(samples.map((sample) => sample.mismatchPercent)),
      maxMismatchPercent: maximum(samples.map((sample) => sample.mismatchPercent)),
      meanNormalizedMeanAbsoluteError: mean(
        samples.map((sample) => sample.normalizedMeanAbsoluteError),
      ),
      maxNormalizedMeanAbsoluteError: maximum(
        samples.map((sample) => sample.normalizedMeanAbsoluteError),
      ),
    },
    structural: {
      meanMismatchPercent: mean(
        samples.map((sample) => sample.structuralMismatchPercent),
      ),
      maxMismatchPercent: maximum(
        samples.map((sample) => sample.structuralMismatchPercent),
      ),
      meanNormalizedMeanAbsoluteError: mean(
        samples.map((sample) => sample.structuralNormalizedMeanAbsoluteError),
      ),
      maxNormalizedMeanAbsoluteError: maximum(
        samples.map((sample) => sample.structuralNormalizedMeanAbsoluteError),
      ),
    },
  };
}

function failedRequestCount(failedRequests, countKey, listKey) {
  const count = failedRequests?.[countKey];
  if (Number.isFinite(count) && count >= 0) return count;
  const failures = failedRequests?.[listKey];
  return Array.isArray(failures) ? failures.length : null;
}

function coverageKey(route, viewport) {
  return `${route}\u0000${viewport}`;
}

function normalizedSummaries(summaries) {
  return summaries
    .map((entry, index) => {
      if (
        entry &&
        typeof entry === "object" &&
        Object.hasOwn(entry, "data") &&
        Object.hasOwn(entry, "source")
      ) {
        return { source: String(entry.source), data: entry.data };
      }
      return { source: `summary-${index + 1}`, data: entry };
    })
    .sort((left, right) => left.source.localeCompare(right.source));
}

/**
 * Merge independently captured visual-matrix summaries and evaluate the final QA gates.
 * Pixel differences are reported as diagnostics. Structural pixels become a hard gate only
 * when both structuralThreshold and enforceStructuralThreshold are supplied.
 */
export function aggregateVisualMatrix({
  manifest,
  summaries,
  expectedViewports = VISUAL_MATRIX_VIEWPORTS,
  expectedPositions = VISUAL_MATRIX_POSITIONS,
  structuralThreshold = null,
  enforceStructuralThreshold = false,
}) {
  if (!manifest || typeof manifest !== "object") throw new TypeError("manifest must be an object");
  if (!Array.isArray(summaries)) throw new TypeError("summaries must be an array");
  if (!Array.isArray(expectedViewports) || expectedViewports.length === 0) {
    throw new TypeError("expectedViewports must be a non-empty array");
  }
  if (!Array.isArray(expectedPositions) || expectedPositions.length === 0) {
    throw new TypeError("expectedPositions must be a non-empty array");
  }
  if (
    structuralThreshold !== null &&
    (!Number.isFinite(structuralThreshold) || structuralThreshold < 0 || structuralThreshold > 100)
  ) {
    throw new RangeError("structuralThreshold must be between 0 and 100");
  }
  if (enforceStructuralThreshold && structuralThreshold === null) {
    throw new Error("enforceStructuralThreshold requires structuralThreshold");
  }

  const errors = [];
  const warnings = [];
  const expandedRoutes = expandManifest(manifest);
  const expectedRouteNames = expandedRoutes.map((route) => route.name);
  const expectedRouteSet = new Set(expectedRouteNames);
  const expectedViewportSet = new Set(expectedViewports);
  const expectedPositionSet = new Set(expectedPositions);
  const routeNameCounts = new Map();
  const records = new Map();
  const matrixSummaries = normalizedSummaries(summaries);
  let viewportRecordCount = 0;
  let captureFailureCount = 0;
  let criticalRequestFailureCount = 0;
  let summaryCriticalRequestFailureCount = 0;
  let layoutMismatchCount = 0;
  let invalidMetricCount = 0;
  let positionCoverageErrorCount = 0;

  for (const routeName of expectedRouteNames) {
    routeNameCounts.set(routeName, (routeNameCounts.get(routeName) || 0) + 1);
  }
  for (const [routeName, count] of routeNameCounts) {
    if (count > 1) {
      errors.push(
        issue("duplicate-manifest-route", `Manifest route ${routeName} appears ${count} times`, {
          route: routeName,
          count,
        }),
      );
    }
  }

  for (const { source, data } of matrixSummaries) {
    if (!data || typeof data !== "object") {
      errors.push(issue("invalid-summary", "Summary must contain a JSON object", { source }));
      continue;
    }
    if (!Array.isArray(data.failures)) {
      errors.push(issue("invalid-summary", "Summary is missing its failures array", { source }));
    } else {
      for (const failure of data.failures) {
        captureFailureCount += 1;
        const route = failure?.route ? String(failure.route) : undefined;
        errors.push(
          issue("capture-failure", failure?.error || "Visual capture failed", {
            source,
            ...(route ? { route } : {}),
          }),
        );
      }
    }

    const aggregateCritical = data.layout?.criticalFailedRequests;
    if (Number.isFinite(aggregateCritical) && aggregateCritical > 0) {
      summaryCriticalRequestFailureCount += aggregateCritical;
    }

    if (!Array.isArray(data.results)) {
      errors.push(issue("invalid-summary", "Summary is missing its results array", { source }));
      continue;
    }
    for (const routeResult of data.results) {
      const route = typeof routeResult?.name === "string" ? routeResult.name : "";
      if (!route) {
        errors.push(issue("invalid-route-result", "Route result is missing its name", { source }));
        continue;
      }
      if (!expectedRouteSet.has(route)) {
        errors.push(
          issue("unexpected-route", `Unexpected route ${route}`, {
            source,
            route,
          }),
        );
      }
      if (!Array.isArray(routeResult.viewports)) {
        errors.push(
          issue("invalid-route-result", `Route ${route} is missing its viewports array`, {
            source,
            route,
          }),
        );
        continue;
      }
      for (const viewportResult of routeResult.viewports) {
        viewportRecordCount += 1;
        const viewport =
          typeof viewportResult?.name === "string" ? viewportResult.name : "";
        if (!viewport) {
          errors.push(
            issue("invalid-viewport-result", `Route ${route} has a viewport without a name`, {
              source,
              route,
            }),
          );
          continue;
        }
        if (!expectedViewportSet.has(viewport)) {
          errors.push(
            issue("unexpected-viewport", `Unexpected viewport ${viewport} for ${route}`, {
              source,
              route,
              viewport,
            }),
          );
        }
        const key = coverageKey(route, viewport);
        if (!records.has(key)) records.set(key, []);
        records.get(key).push({ source, route, viewport, result: viewportResult });
      }
    }
  }

  let duplicateCoverageCount = 0;
  let missingCoverageCount = 0;
  let unexpectedCoverageCount = 0;
  let completeUniqueCoverageCount = 0;
  const metricSamples = Object.fromEntries(
    expectedViewports.map((viewport) => [
      viewport,
      Object.fromEntries(expectedPositions.map((position) => [position, []])),
    ]),
  );
  const structuralViolations = [];

  for (const route of [...expectedRouteSet].sort()) {
    for (const viewport of expectedViewports) {
      const key = coverageKey(route, viewport);
      const matches = records.get(key) || [];
      if (matches.length === 0) {
        missingCoverageCount += 1;
        errors.push(
          issue("missing-coverage", `Missing ${route} at ${viewport}`, { route, viewport }),
        );
        continue;
      }
      if (matches.length > 1) {
        duplicateCoverageCount += 1;
        errors.push(
          issue(
            "duplicate-coverage",
            `${route} at ${viewport} appears ${matches.length} times`,
            { route, viewport, count: matches.length, sources: matches.map((item) => item.source) },
          ),
        );
        continue;
      }
      completeUniqueCoverageCount += 1;
      const { source, result } = matches[0];

      if (!result.layoutComparison || typeof result.layoutComparison !== "object") {
        errors.push(
          issue("invalid-layout", `Missing layout comparison for ${route} at ${viewport}`, {
            source,
            route,
            viewport,
          }),
        );
      } else if (
        result.layoutComparison.exactWithinTolerance !== true ||
        result.layoutComparison.landmarksExactWithinTolerance === false
      ) {
        layoutMismatchCount += 1;
        errors.push(
          issue("layout-mismatch", `Component/layout mismatch for ${route} at ${viewport}`, {
            source,
            route,
            viewport,
          }),
        );
      }

      if (!result.failedRequests || typeof result.failedRequests !== "object") {
        errors.push(
          issue("invalid-request-report", `Missing request report for ${route} at ${viewport}`, {
            source,
            route,
            viewport,
          }),
        );
      } else {
        const referenceCritical = failedRequestCount(
          result.failedRequests,
          "criticalReferenceCount",
          "criticalReference",
        );
        const localCritical = failedRequestCount(
          result.failedRequests,
          "criticalLocalCount",
          "criticalLocal",
        );
        if (referenceCritical === null || localCritical === null) {
          errors.push(
            issue(
              "invalid-request-report",
              `Critical request counts are missing for ${route} at ${viewport}`,
              { source, route, viewport },
            ),
          );
        } else if (referenceCritical + localCritical > 0) {
          const count = referenceCritical + localCritical;
          criticalRequestFailureCount += count;
          errors.push(
            issue(
              "critical-request-failure",
              `${count} critical request failure${count === 1 ? "" : "s"} for ${route} at ${viewport}`,
              { source, route, viewport, count },
            ),
          );
        }
      }

      if (!Array.isArray(result.positions)) {
        positionCoverageErrorCount += expectedPositions.length;
        errors.push(
          issue("invalid-positions", `Missing positions for ${route} at ${viewport}`, {
            source,
            route,
            viewport,
          }),
        );
        continue;
      }
      const positions = new Map();
      for (const positionResult of result.positions) {
        const position =
          typeof positionResult?.name === "string" ? positionResult.name : "";
        if (!expectedPositionSet.has(position)) {
          positionCoverageErrorCount += 1;
          errors.push(
            issue("unexpected-position", `Unexpected position ${position || "<missing>"}`, {
              source,
              route,
              viewport,
              position,
            }),
          );
          continue;
        }
        if (!positions.has(position)) positions.set(position, []);
        positions.get(position).push(positionResult);
      }
      for (const position of expectedPositions) {
        const matchesAtPosition = positions.get(position) || [];
        if (matchesAtPosition.length === 0) {
          positionCoverageErrorCount += 1;
          errors.push(
            issue("missing-position", `Missing ${position} position for ${route} at ${viewport}`, {
              source,
              route,
              viewport,
              position,
            }),
          );
          continue;
        }
        if (matchesAtPosition.length > 1) {
          positionCoverageErrorCount += 1;
          errors.push(
            issue(
              "duplicate-position",
              `${position} position appears ${matchesAtPosition.length} times for ${route} at ${viewport}`,
              { source, route, viewport, position, count: matchesAtPosition.length },
            ),
          );
          continue;
        }
        const sample = matchesAtPosition[0];
        const metricNames = [
          "mismatchPercent",
          "normalizedMeanAbsoluteError",
          "structuralMismatchPercent",
          "structuralNormalizedMeanAbsoluteError",
        ];
        const invalidMetrics = metricNames.filter(
          (metricName) => !Number.isFinite(sample[metricName]) || sample[metricName] < 0,
        );
        if (invalidMetrics.length > 0) {
          invalidMetricCount += 1;
          errors.push(
            issue(
              "invalid-pixel-metrics",
              `Invalid pixel metrics for ${route} at ${viewport}/${position}: ${invalidMetrics.join(", ")}`,
              { source, route, viewport, position, metrics: invalidMetrics },
            ),
          );
          continue;
        }
        metricSamples[viewport][position].push(sample);
        if (
          structuralThreshold !== null &&
          sample.structuralMismatchPercent > structuralThreshold
        ) {
          structuralViolations.push({
            source,
            route,
            viewport,
            position,
            mismatchPercent: sample.structuralMismatchPercent,
          });
        }
      }
    }
  }

  for (const [key, matches] of records) {
    const [route, viewport] = key.split("\u0000");
    if (!expectedRouteSet.has(route) || !expectedViewportSet.has(viewport)) {
      unexpectedCoverageCount += matches.length;
    }
  }

  if (
    summaryCriticalRequestFailureCount > 0 &&
    criticalRequestFailureCount === 0
  ) {
    errors.push(
      issue(
        "critical-request-summary",
        `${summaryCriticalRequestFailureCount} critical request failures were reported by split summaries without viewport details`,
        { count: summaryCriticalRequestFailureCount },
      ),
    );
    criticalRequestFailureCount = summaryCriticalRequestFailureCount;
  }

  structuralViolations.sort(compareIssues);
  if (structuralViolations.length > 0) {
    const message =
      `${structuralViolations.length} structural pixel sample${structuralViolations.length === 1 ? "" : "s"} ` +
      `exceeded ${structuralThreshold}%`;
    if (enforceStructuralThreshold) {
      errors.push(issue("structural-threshold-exceeded", message, { count: structuralViolations.length }));
    } else {
      warnings.push(issue("structural-threshold-exceeded", message, { count: structuralViolations.length }));
    }
  }

  const statistics = Object.fromEntries(
    expectedViewports.map((viewport) => [
      viewport,
      Object.fromEntries(
        expectedPositions.map((position) => [
          position,
          metricSummary(metricSamples[viewport][position]),
        ]),
      ),
    ]),
  );
  errors.sort(compareIssues);
  warnings.sort(compareIssues);

  return {
    version: 1,
    ok: errors.length === 0,
    inputs: matrixSummaries.map((summary) => summary.source),
    expected: {
      routeCount: expectedRouteSet.size,
      viewportCount: expectedViewports.length,
      positionCount: expectedPositions.length,
      coverageCount: expectedRouteSet.size * expectedViewports.length,
      pixelSampleCount:
        expectedRouteSet.size * expectedViewports.length * expectedPositions.length,
    },
    actual: {
      summaryCount: matrixSummaries.length,
      viewportRecordCount,
      uniqueCompleteCoverageCount: completeUniqueCoverageCount,
      pixelSampleCount: Object.values(metricSamples).reduce(
        (viewportTotal, positions) =>
          viewportTotal +
          Object.values(positions).reduce(
            (positionTotal, samples) => positionTotal + samples.length,
            0,
          ),
        0,
      ),
    },
    gates: {
      captureFailures: captureFailureCount,
      criticalRequestFailures: criticalRequestFailureCount,
      layoutMismatches: layoutMismatchCount,
      duplicateCoverage: duplicateCoverageCount,
      missingCoverage: missingCoverageCount,
      unexpectedCoverage: unexpectedCoverageCount,
      positionCoverageErrors: positionCoverageErrorCount,
      invalidPixelMetrics: invalidMetricCount,
    },
    structuralThreshold: {
      value: structuralThreshold,
      enforced: enforceStructuralThreshold,
      exceededCount: structuralViolations.length,
      violations: structuralViolations,
    },
    statistics,
    errors,
    warnings,
  };
}

function cliHelp() {
  return `Usage: npm run qa:visual:aggregate -- [options] <summary-or-directory> [...]

Merge split visual-matrix summaries and verify the complete canonical matrix.

Options:
  --manifest <path>                Route manifest (default: visual-qa/routes.json)
  --out <path>                     Write the aggregate JSON report to this path
  --structural-threshold <percent> Report structural samples above this percentage
  --enforce-structural             Make structural threshold violations fail the run
  --help                           Show this help

Directories are resolved to <directory>/summary.json. Component/layout equality,
capture success, critical requests, and exact route/viewport coverage are always hard gates.
Pixel mismatch measurements are diagnostic unless --enforce-structural is supplied.
`;
}

function parseCliArgs(argv) {
  const options = { inputs: [], enforceStructuralThreshold: false };
  const valueOptions = new Map([
    ["--manifest", "manifest"],
    ["--out", "out"],
    ["--structural-threshold", "structuralThreshold"],
    ["--summary", "input"],
  ]);
  for (let index = 0; index < argv.length; index += 1) {
    const item = argv[index];
    if (item === "--help" || item === "-h") {
      options.help = true;
      continue;
    }
    if (item === "--enforce-structural") {
      options.enforceStructuralThreshold = true;
      continue;
    }
    const equalsIndex = item.indexOf("=");
    const flag = equalsIndex === -1 ? item : item.slice(0, equalsIndex);
    if (valueOptions.has(flag)) {
      const inlineValue = equalsIndex === -1 ? null : item.slice(equalsIndex + 1);
      const value = inlineValue ?? argv[index + 1];
      if (!value || (inlineValue === null && value.startsWith("--"))) {
        throw new Error(`${flag} requires a value`);
      }
      if (inlineValue === null) index += 1;
      if (valueOptions.get(flag) === "input") options.inputs.push(value);
      else options[valueOptions.get(flag)] = value;
      continue;
    }
    if (item.startsWith("--")) throw new Error(`Unknown option: ${item}`);
    options.inputs.push(item);
  }
  return options;
}

async function loadSummaryInput(input) {
  const resolved = path.resolve(input);
  const inputStat = await stat(resolved);
  const summaryPath = inputStat.isDirectory() ? path.join(resolved, "summary.json") : resolved;
  const data = JSON.parse(await readFile(summaryPath, "utf8"));
  return { source: path.relative(process.cwd(), summaryPath) || path.basename(summaryPath), data };
}

function formatPercent(value) {
  return value === null ? "n/a" : `${value.toFixed(4)}%`;
}

function printReport(report) {
  process.stdout.write(
    `Final visual matrix: ${report.ok ? "PASS" : "FAIL"}\n` +
      `Coverage: ${report.actual.uniqueCompleteCoverageCount}/${report.expected.coverageCount} ` +
      `route/viewport pairs; ${report.actual.pixelSampleCount}/${report.expected.pixelSampleCount} pixel samples\n`,
  );
  for (const [viewport, positions] of Object.entries(report.statistics)) {
    for (const [position, metrics] of Object.entries(positions)) {
      process.stdout.write(
        `${viewport}/${position}: normal mean ${formatPercent(metrics.normal.meanMismatchPercent)}, ` +
          `max ${formatPercent(metrics.normal.maxMismatchPercent)}; structural mean ` +
          `${formatPercent(metrics.structural.meanMismatchPercent)}, max ` +
          `${formatPercent(metrics.structural.maxMismatchPercent)}\n`,
      );
    }
  }
  for (const warning of report.warnings) {
    process.stdout.write(`WARNING [${warning.code}] ${warning.message}\n`);
  }
  const visibleErrors = report.errors.slice(0, 30);
  for (const error of visibleErrors) {
    process.stderr.write(`ERROR [${error.code}] ${error.message}\n`);
  }
  if (report.errors.length > visibleErrors.length) {
    process.stderr.write(`${report.errors.length - visibleErrors.length} additional errors omitted\n`);
  }
}

async function main() {
  const options = parseCliArgs(process.argv.slice(2));
  if (options.help) {
    process.stdout.write(cliHelp());
    return;
  }
  if (options.inputs.length === 0) {
    throw new Error("Provide at least one split summary path or directory");
  }
  const manifestPath = path.resolve(options.manifest || "visual-qa/routes.json");
  const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
  const summaries = [];
  for (const input of options.inputs) summaries.push(await loadSummaryInput(input));
  const threshold =
    options.structuralThreshold === undefined ? null : Number(options.structuralThreshold);
  const report = aggregateVisualMatrix({
    manifest,
    summaries,
    structuralThreshold: threshold,
    enforceStructuralThreshold: options.enforceStructuralThreshold,
  });
  report.manifest = path.relative(process.cwd(), manifestPath);
  if (options.out) {
    const outputPath = path.resolve(options.out);
    await mkdir(path.dirname(outputPath), { recursive: true });
    await writeFile(outputPath, `${JSON.stringify(report, null, 2)}\n`);
    process.stdout.write(`Aggregate report: ${path.relative(process.cwd(), outputPath)}\n`);
  }
  printReport(report);
  if (!report.ok) process.exitCode = 1;
}

const isMain = process.argv[1] && fileURLToPath(import.meta.url) === path.resolve(process.argv[1]);
if (isMain) {
  main().catch((error) => {
    process.stderr.write(`${error instanceof Error ? error.stack : String(error)}\n`);
    process.exitCode = 1;
  });
}
