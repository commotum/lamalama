import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import pixelmatch from "pixelmatch";
import { PNG } from "pngjs";
import puppeteer from "puppeteer-core";

const VIEWPORTS = [
  {
    name: "desktop-1219x998",
    viewport: { width: 1219, height: 998, deviceScaleFactor: 1 },
  },
  {
    name: "desktop-1440x900",
    viewport: { width: 1440, height: 900, deviceScaleFactor: 1 },
  },
  {
    name: "mobile-390x844",
    viewport: {
      width: 390,
      height: 844,
      deviceScaleFactor: 1,
      isMobile: true,
      hasTouch: true,
    },
  },
];

const POSITIONS = [
  { name: "top", ratio: 0 },
  { name: "middle", ratio: 0.5 },
  { name: "bottom", ratio: 1 },
];

function parseArgs(argv) {
  const values = {};
  for (let index = 0; index < argv.length; index += 1) {
    const item = argv[index];
    if (!item.startsWith("--")) continue;
    const [key, inlineValue] = item.slice(2).split("=", 2);
    const next = argv[index + 1];
    values[key] = inlineValue ?? (next && !next.startsWith("--") ? next : true);
    if (inlineValue === undefined && values[key] === next) index += 1;
  }
  return values;
}

function sanitizeName(value) {
  return String(value)
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function targetUrl(base, route) {
  const normalizedBase = base.endsWith("/") ? base : `${base}/`;
  return new URL(route.replace(/^\//, ""), normalizedBase).toString();
}

function expandManifest(manifest) {
  const routes = [...(manifest.routes || [])];
  for (const item of manifest.cases || []) {
    const slug = typeof item === "string" ? item : item.slug;
    const nlSlug = typeof item === "string" ? item : item.nlSlug || item.slug;
    routes.push({
      name: `case-${slug}`,
      reference: `/cases/${slug}/`,
      local: `/cases/${slug}/`,
    });
    routes.push({
      name: `nl-case-${nlSlug}`,
      reference: `/nl/cases/${nlSlug}/`,
      local: `/nl/cases/${nlSlug}/`,
    });
  }
  return routes.map((route) => ({ ...route, name: sanitizeName(route.name) }));
}

async function waitForLoader(page) {
  await page.waitForFunction(
    () => {
      const loaders = document.querySelectorAll(
        ".js-loader, .ll-loader, .page-loader, .replica-loader, .replica-loading",
      );
      return [...loaders].every((loader) => {
        const style = getComputedStyle(loader);
        const bounds = loader.getBoundingClientRect();
        return (
          style.display === "none" ||
          style.visibility === "hidden" ||
          Number.parseFloat(style.opacity || "1") <= 0.01 ||
          bounds.width === 0 ||
          bounds.height === 0
        );
      });
    },
    { timeout: 30_000 },
  );
}

async function freezeVideos(page, targetTime = 1) {
  await page.evaluate(async (requestedTime) => {
    const videos = [...document.querySelectorAll("video")];
    await Promise.all(
      videos.map(async (video) => {
        video.pause();
        if (!Number.isFinite(video.duration) || video.duration <= 0) return;
        const target = Math.min(requestedTime, Math.max(0, video.duration - 0.05));
        if (Math.abs(video.currentTime - target) < 0.02) return;
        await Promise.race([
          new Promise((resolve) => {
            video.addEventListener("seeked", resolve, { once: true });
            video.currentTime = target;
          }),
          new Promise((resolve) => setTimeout(resolve, 5_000)),
        ]);
        video.pause();
      }),
    );
    await new Promise((resolve) => setTimeout(resolve, 160));
    for (const video of videos) video.pause();
  }, targetTime);
}

async function traversePage(page) {
  await page.evaluate(async () => {
    if (document.fonts?.ready) await document.fonts.ready;
    const customScroller = document.querySelector(".js-scroller");
    const root =
      customScroller && customScroller.scrollHeight > customScroller.clientHeight + 1
        ? customScroller
        : document.scrollingElement || document.documentElement;
    const scrollTo = (top) => {
      if (root === document.scrollingElement || root === document.documentElement) {
        window.scrollTo({ top, left: 0, behavior: "instant" });
      } else {
        root.scrollTo({ top, left: 0, behavior: "instant" });
      }
    };
    const step = Math.max(240, Math.floor(innerHeight * 0.8));
    let bottom = root.scrollHeight;
    for (let top = 0; top < bottom; top += step) {
      scrollTo(top);
      await new Promise((resolve) => setTimeout(resolve, 80));
      bottom = Math.max(bottom, root.scrollHeight);
    }
    scrollTo(bottom);
    await new Promise((resolve) => setTimeout(resolve, 400));

    const pendingImages = [...document.images]
      .filter((image) => !image.complete)
      .map(
        (image) =>
          new Promise((resolve) => {
            image.addEventListener("load", resolve, { once: true });
            image.addEventListener("error", resolve, { once: true });
          }),
      );
    await Promise.race([
      Promise.all(pendingImages),
      new Promise((resolve) => setTimeout(resolve, 15_000)),
    ]);

    await Promise.all(
      [...document.querySelectorAll("video")].map(async (video) => {
        video.pause();
        if (!Number.isFinite(video.duration) || video.duration <= 0) return;
        const target = Math.min(1, Math.max(0, video.duration - 0.05));
        await Promise.race([
          new Promise((resolve) => {
            video.addEventListener("seeked", resolve, { once: true });
            video.currentTime = target;
          }),
          new Promise((resolve) => setTimeout(resolve, 5_000)),
        ]);
      }),
    );

    for (const animation of document.getAnimations()) {
      try {
        const iterations = animation.effect?.getTiming().iterations;
        if (iterations === Infinity) {
          animation.currentTime = 0;
          animation.pause();
        } else {
          animation.finish();
        }
      } catch {
        animation.pause();
      }
    }
    scrollTo(0);

    // Returning to the top can start a fresh reveal transition after the
    // earlier animation freeze. Let those one-shot transitions finish before
    // measuring component geometry; otherwise source and local can be sampled
    // at different points in an otherwise identical reveal.
    await new Promise((resolve) => setTimeout(resolve, 1_800));
    for (const animation of document.getAnimations()) {
      try {
        const iterations = animation.effect?.getTiming().iterations;
        if (iterations === Infinity) {
          animation.currentTime = 0;
          animation.pause();
        } else {
          animation.finish();
        }
      } catch {
        animation.pause();
      }
    }
    await new Promise((resolve) => setTimeout(resolve, 50));
  });
}

async function getLayoutState(page) {
  return page.evaluate(() => {
    const customScroller = document.querySelector(".js-scroller");
    const usesCustomScroller = Boolean(
      customScroller && customScroller.scrollHeight > customScroller.clientHeight + 1,
    );
    const root = usesCustomScroller
      ? customScroller
      : document.scrollingElement || document.documentElement;
    const rootBounds = usesCustomScroller
      ? root.getBoundingClientRect()
      : { top: 0, left: 0 };
    const scrollTop = usesCustomScroller ? root.scrollTop : window.scrollY;
    const nodes = [...document.querySelectorAll("#page .ll-section, #page footer")];
    const sections = nodes.map((node, index) => {
      const bounds = node.getBoundingClientRect();
      const sectionClass = [...node.classList].find((name) => name.startsWith("ll-section--"));
      const component = node.getAttribute("data-component");
      return {
        index,
        key: sectionClass || component || node.tagName.toLowerCase(),
        tag: node.tagName.toLowerCase(),
        top: bounds.top - rootBounds.top + scrollTop,
        left: bounds.left - rootBounds.left,
        width: bounds.width,
        height: bounds.height,
      };
    });

    const landmarkSelector = [
      "#page [data-component]",
      "#page .js-case-item",
      "#page .js-member-item",
    ].join(", ");
    const landmarkNodes = [...document.querySelectorAll(landmarkSelector)].filter((node) => {
      if (!(node instanceof HTMLElement)) return false;
      if (node.closest(".js-sticky-item-container")) return false;
      const bounds = node.getBoundingClientRect();
      const style = getComputedStyle(node);
      return style.display !== "none" && bounds.width > 0 && bounds.height > 0;
    });
    const landmarkCounts = new Map();
    const landmarks = landmarkNodes.map((node) => {
      const bounds = node.getBoundingClientRect();
      const component = node.getAttribute("data-component");
      const specialClass = node.classList.contains("js-case-item")
        ? "js-case-item"
        : node.classList.contains("js-member-item")
          ? "js-member-item"
          : null;
      const family = component || specialClass || node.tagName.toLowerCase();
      const occurrence = landmarkCounts.get(family) || 0;
      landmarkCounts.set(family, occurrence + 1);
      return {
        key: `${family}:${occurrence}`,
        family,
        movingHorizontally: Boolean(node.closest(".js-marquee-container")),
        top: bounds.top - rootBounds.top + scrollTop,
        left: bounds.left - rootBounds.left,
        width: bounds.width,
        height: bounds.height,
      };
    });

    return {
      mode: usesCustomScroller ? "internal:.js-scroller" : "document",
      scrollHeight: root.scrollHeight,
      clientHeight: usesCustomScroller ? root.clientHeight : window.innerHeight,
      sections,
      landmarks,
    };
  });
}

async function getScrollState(page) {
  return page.evaluate(() => {
    const customScroller = document.querySelector(".js-scroller");
    const usesCustomScroller = Boolean(
      customScroller && customScroller.scrollHeight > customScroller.clientHeight + 1,
    );
    const root = usesCustomScroller
      ? customScroller
      : document.scrollingElement || document.documentElement;
    const current = usesCustomScroller ? root.scrollTop : window.scrollY;
    return {
      mode: usesCustomScroller ? "internal:.js-scroller" : "document",
      scrollHeight: root.scrollHeight,
      clientHeight: usesCustomScroller ? root.clientHeight : window.innerHeight,
      maxScroll: Math.max(0, root.scrollHeight - (usesCustomScroller ? root.clientHeight : window.innerHeight)),
      current,
    };
  });
}

async function setScrollRatio(page, ratio, settleMs) {
  await page.evaluate((targetRatio) => {
    const customScroller = document.querySelector(".js-scroller");
    const usesCustomScroller = Boolean(
      customScroller && customScroller.scrollHeight > customScroller.clientHeight + 1,
    );
    const root = usesCustomScroller
      ? customScroller
      : document.scrollingElement || document.documentElement;
    const clientHeight = usesCustomScroller ? root.clientHeight : window.innerHeight;
    const top = Math.round(Math.max(0, root.scrollHeight - clientHeight) * targetRatio);
    if (usesCustomScroller) {
      root.scrollTo({ top, left: 0, behavior: "instant" });
    } else {
      window.scrollTo({ top, left: 0, behavior: "instant" });
    }
  }, ratio);
  await new Promise((resolve) => setTimeout(resolve, settleMs));
  return getScrollState(page);
}

async function capturePositions(browser, { url, viewport, outputRoot, fileName, settleMs }) {
  const page = await browser.newPage();
  const failures = [];
  page.on("requestfailed", (request) => {
    if (failures.length >= 200) return;
    failures.push({
      url: request.url(),
      error: request.failure()?.errorText || "request failed",
      kind: "network",
    });
  });
  page.on("response", (response) => {
    if (failures.length >= 200 || response.status() < 400) return;
    failures.push({
      url: response.url(),
      error: `HTTP ${response.status()}`,
      kind: "http",
    });
  });

  try {
    await page.setCacheEnabled(false);
    await page.setViewport(viewport);
    await page.emulateMediaFeatures([
      { name: "prefers-color-scheme", value: "light" },
      { name: "prefers-reduced-motion", value: "no-preference" },
    ]);
    const response = await page.goto(url, {
      waitUntil: "domcontentloaded",
      timeout: 120_000,
    });
    if (!response || response.status() >= 400) {
      throw new Error(`${url} returned ${response?.status() ?? "no response"}`);
    }
    await waitForLoader(page);
    await traversePage(page);
    const layout = await getLayoutState(page);
    await page.addStyleTag({
      content: `
        html.visual-qa-structure-mode video,
        html.visual-qa-structure-mode canvas,
        html.visual-qa-structure-mode .ll-part--webgl-image,
        html.visual-qa-structure-mode .ll-part--webgl-video,
        html.visual-qa-structure-mode .js-webgl-image,
        html.visual-qa-structure-mode .js-webgl-video {
          visibility: hidden !important;
        }
        html.visual-qa-structure-mode .js-backdrop-video-item,
        html.visual-qa-structure-mode .js-member-backdrop-item {
          background: #202426 !important;
        }
        html.visual-qa-structure-mode .js-marquee-container {
          animation: none !important;
          transform: none !important;
        }
      `,
    });

    const captures = {};
    for (const position of POSITIONS) {
      const state = await setScrollRatio(page, position.ratio, settleMs);
      await freezeVideos(page);
      const outputPath = path.join(outputRoot, position.name, fileName);
      const structurePath = path.join(
        outputRoot,
        position.name,
        fileName.replace(/\.png$/i, "-structure.png"),
      );
      await mkdir(path.dirname(outputPath), { recursive: true });
      await page.screenshot({ path: outputPath, fullPage: false });
      await page.evaluate(() => {
        document.documentElement.classList.add("visual-qa-structure-mode");
      });
      await page.screenshot({ path: structurePath, fullPage: false });
      await page.evaluate(() => {
        document.documentElement.classList.remove("visual-qa-structure-mode");
      });
      captures[position.name] = {
        path: outputPath,
        structurePath,
        requestedRatio: position.ratio,
        ...state,
      };
    }

    return {
      title: await page.title(),
      viewport,
      failures,
      failedRequestCount: failures.length,
      layout,
      captures,
    };
  } finally {
    await page.close();
  }
}

function compareLayout(reference, local, tolerance = 1) {
  const pairCount = Math.min(reference.sections.length, local.sections.length);
  const sections = [];
  let maxAbsoluteTopDelta = 0;
  let maxAbsoluteHeightDelta = 0;
  let maxAbsoluteWidthDelta = 0;
  let keysMatch = reference.sections.length === local.sections.length;

  for (let index = 0; index < pairCount; index += 1) {
    const referenceSection = reference.sections[index];
    const localSection = local.sections[index];
    const topDelta = localSection.top - referenceSection.top;
    const heightDelta = localSection.height - referenceSection.height;
    const widthDelta = localSection.width - referenceSection.width;
    const keyMatches = referenceSection.key === localSection.key;
    keysMatch = keysMatch && keyMatches;
    maxAbsoluteTopDelta = Math.max(maxAbsoluteTopDelta, Math.abs(topDelta));
    maxAbsoluteHeightDelta = Math.max(maxAbsoluteHeightDelta, Math.abs(heightDelta));
    maxAbsoluteWidthDelta = Math.max(maxAbsoluteWidthDelta, Math.abs(widthDelta));
    sections.push({
      index,
      keyMatches,
      reference: referenceSection,
      local: localSection,
      deltas: { top: topDelta, height: heightDelta, width: widthDelta },
    });
  }

  const totalHeightDelta = local.scrollHeight - reference.scrollHeight;
  const clientHeightDelta = local.clientHeight - reference.clientHeight;
  const sectionCountDelta = local.sections.length - reference.sections.length;
  const landmarkPairCount = Math.min(reference.landmarks.length, local.landmarks.length);
  const landmarkCountDelta = local.landmarks.length - reference.landmarks.length;
  const landmarks = [];
  let landmarkKeysMatch = reference.landmarks.length === local.landmarks.length;
  let maxAbsoluteLandmarkTopDelta = 0;
  let maxAbsoluteLandmarkLeftDelta = 0;
  let maxAbsoluteLandmarkHeightDelta = 0;
  let maxAbsoluteLandmarkWidthDelta = 0;
  for (let index = 0; index < landmarkPairCount; index += 1) {
    const referenceLandmark = reference.landmarks[index];
    const localLandmark = local.landmarks[index];
    const keyMatches = referenceLandmark.key === localLandmark.key;
    const topDelta = localLandmark.top - referenceLandmark.top;
    const leftDelta = localLandmark.left - referenceLandmark.left;
    const heightDelta = localLandmark.height - referenceLandmark.height;
    const widthDelta = localLandmark.width - referenceLandmark.width;
    landmarkKeysMatch = landmarkKeysMatch && keyMatches;
    maxAbsoluteLandmarkTopDelta = Math.max(maxAbsoluteLandmarkTopDelta, Math.abs(topDelta));
    const compareLeft =
      !referenceLandmark.movingHorizontally && !localLandmark.movingHorizontally;
    if (compareLeft) {
      maxAbsoluteLandmarkLeftDelta = Math.max(maxAbsoluteLandmarkLeftDelta, Math.abs(leftDelta));
    }
    maxAbsoluteLandmarkHeightDelta = Math.max(maxAbsoluteLandmarkHeightDelta, Math.abs(heightDelta));
    maxAbsoluteLandmarkWidthDelta = Math.max(maxAbsoluteLandmarkWidthDelta, Math.abs(widthDelta));
    landmarks.push({
      index,
      keyMatches,
      reference: referenceLandmark,
      local: localLandmark,
      deltas: {
        top: topDelta,
        left: leftDelta,
        leftCompared: compareLeft,
        height: heightDelta,
        width: widthDelta,
      },
    });
  }
  const landmarksExactWithinTolerance =
    landmarkCountDelta === 0 &&
    landmarkKeysMatch &&
    maxAbsoluteLandmarkTopDelta <= tolerance &&
    maxAbsoluteLandmarkLeftDelta <= tolerance &&
    maxAbsoluteLandmarkHeightDelta <= tolerance &&
    maxAbsoluteLandmarkWidthDelta <= tolerance;
  return {
    tolerance,
    referenceMode: reference.mode,
    localMode: local.mode,
    totalHeightDelta,
    clientHeightDelta,
    sectionCountDelta,
    keysMatch,
    maxAbsoluteTopDelta,
    maxAbsoluteHeightDelta,
    maxAbsoluteWidthDelta,
    landmarkCountDelta,
    landmarkKeysMatch,
    maxAbsoluteLandmarkTopDelta,
    maxAbsoluteLandmarkLeftDelta,
    maxAbsoluteLandmarkHeightDelta,
    maxAbsoluteLandmarkWidthDelta,
    landmarksExactWithinTolerance,
    exactWithinTolerance:
      reference.mode === local.mode &&
      sectionCountDelta === 0 &&
      keysMatch &&
      Math.abs(totalHeightDelta) <= tolerance &&
      Math.abs(clientHeightDelta) <= tolerance &&
      maxAbsoluteTopDelta <= tolerance &&
      maxAbsoluteHeightDelta <= tolerance &&
      maxAbsoluteWidthDelta <= tolerance &&
      landmarksExactWithinTolerance,
    sections,
    landmarks,
  };
}

function criticalRequestFailures(failures, pageUrl) {
  const pageOrigin = new URL(pageUrl).origin;
  return failures.filter((failure) => {
    if (failure.error === "net::ERR_ABORTED") return false;
    try {
      return new URL(failure.url).origin === pageOrigin;
    } catch {
      return true;
    }
  });
}

function normalizedMeanAbsoluteError(reference, local) {
  let error = 0;
  for (let index = 0; index < reference.length; index += 4) {
    error += Math.abs(reference[index] - local[index]);
    error += Math.abs(reference[index + 1] - local[index + 1]);
    error += Math.abs(reference[index + 2] - local[index + 2]);
  }
  return error / ((reference.length / 4) * 3) / 255;
}

async function compare(referencePath, localPath, diffPath) {
  const reference = PNG.sync.read(await readFile(referencePath));
  const local = PNG.sync.read(await readFile(localPath));
  if (reference.width !== local.width || reference.height !== local.height) {
    throw new Error(
      `Viewport capture dimensions differ: ${reference.width}x${reference.height} and ${local.width}x${local.height}`,
    );
  }
  const diff = new PNG({ width: reference.width, height: reference.height });
  const mismatchPixels = pixelmatch(
    reference.data,
    local.data,
    diff.data,
    reference.width,
    reference.height,
    { threshold: 0.1, includeAA: false, alpha: 0.55 },
  );
  await writeFile(diffPath, PNG.sync.write(diff));
  const pixels = reference.width * reference.height;
  return {
    width: reference.width,
    height: reference.height,
    mismatchPixels,
    mismatchRatio: mismatchPixels / pixels,
    mismatchPercent: (mismatchPixels / pixels) * 100,
    normalizedMeanAbsoluteError: normalizedMeanAbsoluteError(reference.data, local.data),
    pixelmatch: { threshold: 0.1, includeAntiAliasedPixels: false },
  };
}

function selectedByList(name, value) {
  if (!value || value === true) return true;
  return String(value).split(",").map((item) => item.trim()).includes(name);
}

const args = parseArgs(process.argv.slice(2));
const manifestPath = path.resolve(String(args.manifest || "visual-qa/routes.json"));
const manifest = JSON.parse(await readFile(manifestPath, "utf8"));
let routes = expandManifest(manifest);
if (args.route && args.route !== true) {
  routes = routes.filter((route) => route.name === args.route);
}
if (args.match && args.match !== true) {
  const matcher = new RegExp(String(args.match));
  routes = routes.filter((route) => matcher.test(route.name));
}
if (args.offset && args.offset !== true) {
  routes = routes.slice(Number(args.offset));
}
if (args.limit && args.limit !== true) {
  routes = routes.slice(0, Number(args.limit));
}
if (routes.length === 0) throw new Error("The route filters selected no manifest entries");

const viewports = VIEWPORTS.filter((item) => selectedByList(item.name, args.viewport));
if (viewports.length === 0) throw new Error("The viewport filter selected no configured viewports");
const referenceBase = String(
  args["reference-base"] || process.env.REFERENCE_BASE_URL || "https://lamalama.com/",
);
const localBase = String(
  args["local-base"] || process.env.LOCAL_BASE_URL || "http://localhost:3000/",
);
const outputRoot = path.resolve(String(args.out || "visual-qa/artifacts/matrix"));
const settleMs = Number(args["settle-ms"] || process.env.VISUAL_QA_SETTLE_MS || 700);
const chromePath = String(args.chrome || process.env.CHROME_PATH || "/usr/bin/google-chrome");
const browser = await puppeteer.launch({
  executablePath: chromePath,
  headless: true,
  args: ["--no-sandbox", "--disable-setuid-sandbox", "--disable-dev-shm-usage", "--hide-scrollbars"],
});
const batch = {
  generatedAt: new Date().toISOString(),
  manifest: path.relative(process.cwd(), manifestPath),
  referenceBase,
  localBase,
  routeCount: routes.length,
  viewportCount: viewports.length,
  results: [],
  failures: [],
  layout: {
    exactWithinTolerance: 0,
    mismatched: 0,
    maxAbsoluteTotalHeightDelta: 0,
    maxAbsoluteSectionTopDelta: 0,
    maxAbsoluteSectionHeightDelta: 0,
    maxAbsoluteLandmarkTopDelta: 0,
    maxAbsoluteLandmarkHeightDelta: 0,
    failedRequests: 0,
    criticalFailedRequests: 0,
  },
};

try {
  for (const route of routes) {
    process.stdout.write(`Route ${route.name}\n`);
    const routeSummary = { name: route.name, viewports: [] };
    try {
      for (const config of viewports) {
        const viewportRoot = path.join(outputRoot, route.name, config.name);
        const referenceUrl = targetUrl(referenceBase, route.reference);
        const localUrl = targetUrl(localBase, route.local);
        process.stdout.write(`  ${config.name}: reference\n`);
        const reference = await capturePositions(browser, {
          url: referenceUrl,
          viewport: config.viewport,
          outputRoot: viewportRoot,
          fileName: "reference.png",
          settleMs,
        });
        process.stdout.write(`  ${config.name}: local\n`);
        const local = await capturePositions(browser, {
          url: localUrl,
          viewport: config.viewport,
          outputRoot: viewportRoot,
          fileName: "local.png",
          settleMs,
        });
        const layoutComparison = compareLayout(reference.layout, local.layout);
        const failedRequests = {
          reference: reference.failures,
          local: local.failures,
          referenceCount: reference.failedRequestCount,
          localCount: local.failedRequestCount,
          criticalReference: criticalRequestFailures(reference.failures, referenceUrl),
          criticalLocal: criticalRequestFailures(local.failures, localUrl),
        };
        failedRequests.criticalReferenceCount = failedRequests.criticalReference.length;
        failedRequests.criticalLocalCount = failedRequests.criticalLocal.length;
        if (layoutComparison.exactWithinTolerance) {
          batch.layout.exactWithinTolerance += 1;
        } else {
          batch.layout.mismatched += 1;
        }
        batch.layout.maxAbsoluteTotalHeightDelta = Math.max(
          batch.layout.maxAbsoluteTotalHeightDelta,
          Math.abs(layoutComparison.totalHeightDelta),
        );
        batch.layout.maxAbsoluteSectionTopDelta = Math.max(
          batch.layout.maxAbsoluteSectionTopDelta,
          layoutComparison.maxAbsoluteTopDelta,
        );
        batch.layout.maxAbsoluteSectionHeightDelta = Math.max(
          batch.layout.maxAbsoluteSectionHeightDelta,
          layoutComparison.maxAbsoluteHeightDelta,
        );
        batch.layout.maxAbsoluteLandmarkTopDelta = Math.max(
          batch.layout.maxAbsoluteLandmarkTopDelta,
          layoutComparison.maxAbsoluteLandmarkTopDelta,
        );
        batch.layout.maxAbsoluteLandmarkHeightDelta = Math.max(
          batch.layout.maxAbsoluteLandmarkHeightDelta,
          layoutComparison.maxAbsoluteLandmarkHeightDelta,
        );
        batch.layout.failedRequests +=
          failedRequests.referenceCount + failedRequests.localCount;
        batch.layout.criticalFailedRequests +=
          failedRequests.criticalReferenceCount + failedRequests.criticalLocalCount;
        const positions = [];
        for (const position of POSITIONS) {
          const positionRoot = path.join(viewportRoot, position.name);
          await mkdir(positionRoot, { recursive: true });
          const referencePath = reference.captures[position.name].path;
          const localPath = local.captures[position.name].path;
          const referenceStructurePath = reference.captures[position.name].structurePath;
          const localStructurePath = local.captures[position.name].structurePath;
          const diffPath = path.join(positionRoot, "diff.png");
          const structureDiffPath = path.join(positionRoot, "diff-structure.png");
          const comparison = await compare(referencePath, localPath, diffPath);
          const structuralComparison = await compare(
            referenceStructurePath,
            localStructurePath,
            structureDiffPath,
          );
          const metrics = {
            route,
            viewport: config,
            position,
            urls: { reference: referenceUrl, local: localUrl },
            scroll: {
              reference: reference.captures[position.name],
              local: local.captures[position.name],
            },
            layout: {
              reference: reference.layout,
              local: local.layout,
              comparison: layoutComparison,
            },
            failedRequests,
            comparison,
            structuralComparison,
            artifacts: {
              reference: path.relative(process.cwd(), referencePath),
              local: path.relative(process.cwd(), localPath),
              diff: path.relative(process.cwd(), diffPath),
              referenceStructure: path.relative(process.cwd(), referenceStructurePath),
              localStructure: path.relative(process.cwd(), localStructurePath),
              structureDiff: path.relative(process.cwd(), structureDiffPath),
            },
          };
          await writeFile(
            path.join(positionRoot, "metrics.json"),
            `${JSON.stringify(metrics, null, 2)}\n`,
          );
          positions.push({
            name: position.name,
            mismatchPercent: comparison.mismatchPercent,
            normalizedMeanAbsoluteError: comparison.normalizedMeanAbsoluteError,
            structuralMismatchPercent: structuralComparison.mismatchPercent,
            structuralNormalizedMeanAbsoluteError:
              structuralComparison.normalizedMeanAbsoluteError,
          });
          process.stdout.write(
            `    ${position.name}: ${comparison.mismatchPercent.toFixed(3)}% mismatch, ` +
              `${structuralComparison.mismatchPercent.toFixed(3)}% structural\n`,
          );
        }
        routeSummary.viewports.push({
          name: config.name,
          layoutComparison,
          failedRequests,
          positions,
        });
        process.stdout.write(
          `    layout: ${layoutComparison.exactWithinTolerance ? "exact" : "mismatch"}` +
            ` (height ${layoutComparison.totalHeightDelta.toFixed(2)}px,` +
            ` max section top ${layoutComparison.maxAbsoluteTopDelta.toFixed(2)}px,` +
            ` max component top ${layoutComparison.maxAbsoluteLandmarkTopDelta.toFixed(2)}px)\n`,
        );
      }
      await mkdir(path.join(outputRoot, route.name), { recursive: true });
      await writeFile(
        path.join(outputRoot, route.name, "summary.json"),
        `${JSON.stringify(routeSummary, null, 2)}\n`,
      );
      batch.results.push(routeSummary);
    } catch (error) {
      const failure = { route: route.name, error: error instanceof Error ? error.stack : String(error) };
      batch.failures.push(failure);
      process.stderr.write(`  FAILED: ${failure.error}\n`);
    }
    await mkdir(outputRoot, { recursive: true });
    await writeFile(path.join(outputRoot, "summary.json"), `${JSON.stringify(batch, null, 2)}\n`);
  }
} finally {
  await browser.close();
}

process.stdout.write(
  `Visual matrix complete: ${batch.results.length} passed, ${batch.failures.length} failed.\n` +
    `Component/layout gate: ${batch.layout.exactWithinTolerance} exact, ` +
    `${batch.layout.mismatched} mismatched; ` +
    `${batch.layout.criticalFailedRequests} critical request failures.\n` +
    `Artifacts: ${path.relative(process.cwd(), outputRoot)}\n`,
);
if (
  batch.failures.length > 0 ||
  batch.layout.mismatched > 0 ||
  batch.layout.criticalFailedRequests > 0
) {
  process.exitCode = 1;
}
