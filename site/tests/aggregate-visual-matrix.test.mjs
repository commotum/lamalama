import assert from "node:assert/strict";
import test from "node:test";
import { aggregateVisualMatrix } from "../scripts/aggregate-visual-matrix.mjs";

const manifest = {
  routes: [{ name: "alpha" }, { name: "beta" }],
};
const expectedViewports = ["wide", "narrow"];
const expectedPositions = ["top", "bottom"];

function position(name, mismatchPercent = 1, structuralMismatchPercent = 0.5) {
  return {
    name,
    mismatchPercent,
    normalizedMeanAbsoluteError: mismatchPercent / 100,
    structuralMismatchPercent,
    structuralNormalizedMeanAbsoluteError: structuralMismatchPercent / 100,
  };
}

function viewport(name, overrides = {}) {
  return {
    name,
    layoutComparison: {
      exactWithinTolerance: true,
      landmarksExactWithinTolerance: true,
    },
    failedRequests: {
      criticalReferenceCount: 0,
      criticalLocalCount: 0,
    },
    positions: [position("top"), position("bottom", 3, 2)],
    ...overrides,
  };
}

function validSummary() {
  return {
    failures: [],
    layout: { criticalFailedRequests: 0 },
    results: ["alpha", "beta"].map((name) => ({
      name,
      viewports: expectedViewports.map((viewportName) => viewport(viewportName)),
    })),
  };
}

function aggregate(summary, overrides = {}) {
  return aggregateVisualMatrix({
    manifest,
    summaries: [{ source: "split-a/summary.json", data: summary }],
    expectedViewports,
    expectedPositions,
    ...overrides,
  });
}

test("aggregates a complete matrix and reports normal and structural statistics", () => {
  const report = aggregate(validSummary());

  assert.equal(report.ok, true);
  assert.equal(report.actual.uniqueCompleteCoverageCount, 4);
  assert.equal(report.actual.pixelSampleCount, 8);
  assert.equal(report.statistics.wide.top.normal.meanMismatchPercent, 1);
  assert.equal(report.statistics.narrow.bottom.normal.maxMismatchPercent, 3);
  assert.equal(report.statistics.wide.bottom.structural.meanMismatchPercent, 2);
});

test("combines route coverage from separate split summaries", () => {
  const complete = validSummary();
  const report = aggregateVisualMatrix({
    manifest,
    summaries: [
      {
        source: "split-alpha/summary.json",
        data: { ...complete, results: [complete.results[0]] },
      },
      {
        source: "split-beta/summary.json",
        data: { ...complete, results: [complete.results[1]] },
      },
    ],
    expectedViewports,
    expectedPositions,
  });

  assert.equal(report.ok, true);
  assert.equal(report.actual.uniqueCompleteCoverageCount, 4);
  assert.deepEqual(report.inputs, ["split-alpha/summary.json", "split-beta/summary.json"]);
});

test("rejects duplicate route and viewport coverage", () => {
  const summary = validSummary();
  summary.results.push({ name: "alpha", viewports: [viewport("wide")] });

  const report = aggregate(summary);

  assert.equal(report.ok, false);
  assert.equal(report.gates.duplicateCoverage, 1);
  assert.ok(report.errors.some((error) => error.code === "duplicate-coverage"));
});

test("rejects missing route and viewport coverage", () => {
  const summary = validSummary();
  summary.results.find((result) => result.name === "beta").viewports.pop();

  const report = aggregate(summary);

  assert.equal(report.ok, false);
  assert.equal(report.gates.missingCoverage, 1);
  assert.ok(report.errors.some((error) => error.code === "missing-coverage"));
});

test("rejects component and layout mismatches", () => {
  const summary = validSummary();
  summary.results[0].viewports[0].layoutComparison.exactWithinTolerance = false;

  const report = aggregate(summary);

  assert.equal(report.ok, false);
  assert.equal(report.gates.layoutMismatches, 1);
  assert.ok(report.errors.some((error) => error.code === "layout-mismatch"));
});

test("keeps a configured structural threshold diagnostic unless explicitly enforced", () => {
  const diagnostic = aggregate(validSummary(), { structuralThreshold: 1 });
  const enforced = aggregate(validSummary(), {
    structuralThreshold: 1,
    enforceStructuralThreshold: true,
  });

  assert.equal(diagnostic.ok, true);
  assert.equal(diagnostic.structuralThreshold.exceededCount, 4);
  assert.ok(diagnostic.warnings.some((warning) => warning.code === "structural-threshold-exceeded"));
  assert.equal(enforced.ok, false);
  assert.ok(enforced.errors.some((error) => error.code === "structural-threshold-exceeded"));
});

test("rejects capture and critical request failures", () => {
  const summary = validSummary();
  summary.failures.push({ route: "alpha", error: "capture exploded" });
  summary.results[0].viewports[0].failedRequests.criticalLocalCount = 1;

  const report = aggregate(summary);

  assert.equal(report.ok, false);
  assert.equal(report.gates.captureFailures, 1);
  assert.equal(report.gates.criticalRequestFailures, 1);
  assert.ok(report.errors.some((error) => error.code === "capture-failure"));
  assert.ok(report.errors.some((error) => error.code === "critical-request-failure"));
});
