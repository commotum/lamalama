import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import pixelmatch from "pixelmatch";
import { PNG } from "pngjs";
import puppeteer from "puppeteer-core";

const VIEWPORTS = [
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

function parseArgs(argv) {
  const values = {};

  for (let index = 0; index < argv.length; index += 1) {
    const item = argv[index];
    if (!item.startsWith("--")) continue;

    const [rawKey, inlineValue] = item.slice(2).split("=", 2);
    const next = argv[index + 1];
    const value = inlineValue ?? (next && !next.startsWith("--") ? next : true);
    values[rawKey] = value;
    if (inlineValue === undefined && value === next) index += 1;
  }

  return values;
}

function sanitizeName(value) {
  return String(value || "home")
    .trim()
    .replace(/^\/+|\/+$/g, "")
    .replace(/[^a-zA-Z0-9_-]+/g, "-") || "home";
}

function targetUrl(base, route) {
  const normalizedBase = base.endsWith("/") ? base : `${base}/`;
  return new URL(route.replace(/^\//, ""), normalizedBase).toString();
}

async function waitForPageReady(page, settleMs) {
  await page.waitForFunction(
    () => {
      const loaders = document.querySelectorAll(".js-loader, .ll-loader, .page-loader");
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

  await page.evaluate(async () => {
    if (document.fonts?.ready) await document.fonts.ready;
  });

  await page.evaluate(async () => {
    const step = Math.max(240, Math.floor(window.innerHeight * 0.8));
    const customScroller = document.querySelector(".js-scroller");
    const scrollRoot =
      customScroller && customScroller.scrollHeight > customScroller.clientHeight + 1
        ? customScroller
        : document.scrollingElement || document.documentElement;
    const scrollTo = (position) => {
      if (scrollRoot === document.scrollingElement || scrollRoot === document.documentElement) {
        window.scrollTo(0, position);
      } else {
        scrollRoot.scrollTo(0, position);
      }
    };
    let bottom = scrollRoot.scrollHeight;

    for (let position = 0; position < bottom; position += step) {
      scrollTo(position);
      await new Promise((resolve) => setTimeout(resolve, 90));
      bottom = Math.max(bottom, scrollRoot.scrollHeight);
    }

    scrollTo(bottom);
    await new Promise((resolve) => setTimeout(resolve, 400));
  });

  await page.evaluate(async () => {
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

    const videos = [...document.querySelectorAll("video")];
    await Promise.all(
      videos.map(async (video) => {
        video.pause();
        if (!Number.isFinite(video.duration) || video.duration <= 0) return;
        const targetTime = Math.min(1, Math.max(0, video.duration - 0.05));
        if (Math.abs(video.currentTime - targetTime) < 0.04) return;

        await Promise.race([
          new Promise((resolve) => {
            video.addEventListener("seeked", resolve, { once: true });
            video.currentTime = targetTime;
          }),
          new Promise((resolve) => setTimeout(resolve, 5_000)),
        ]);
      }),
    );

    const customScroller = document.querySelector(".js-scroller");
    if (customScroller && customScroller.scrollHeight > customScroller.clientHeight + 1) {
      customScroller.scrollTo(0, 0);
    } else {
      window.scrollTo(0, 0);
    }
  });

  await new Promise((resolve) => setTimeout(resolve, settleMs));
}

async function captureAreaInTiles(page, area, outputPath) {
  const width = Math.ceil(area.width);
  const height = Math.ceil(area.height);
  const canvas = new PNG({ width, height });
  const tileHeightLimit = 6000;

  for (let top = 0; top < height; top += tileHeightLimit) {
    const tileHeight = Math.min(tileHeightLimit, height - top);
    const screenshot = await page.screenshot({
      captureBeyondViewport: true,
      clip: {
        x: area.x,
        y: area.y + top,
        width,
        height: tileHeight,
      },
    });
    const tile = PNG.sync.read(Buffer.from(screenshot));
    PNG.bitblt(tile, canvas, 0, 0, tile.width, tile.height, 0, top);
  }

  await writeFile(outputPath, PNG.sync.write(canvas));
  return { width, height, tileCount: Math.ceil(height / tileHeightLimit) };
}

async function capture(browser, { url, viewport, outputPath, settleMs }) {
  const page = await browser.newPage();
  const failures = [];

  page.on("requestfailed", (request) => {
    failures.push({
      url: request.url(),
      error: request.failure()?.errorText || "request failed",
    });
  });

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

  await waitForPageReady(page, settleMs);
  const pageState = await page.evaluate(() => {
    const smoothContent = document.querySelector(".js-scroll-content");
    const smoothScroller = document.querySelector(".js-scroller");
    const usesCustomScroller = Boolean(
      smoothContent &&
        smoothScroller &&
        smoothScroller.scrollHeight > smoothScroller.clientHeight + 1,
    );
    return {
      title: document.title,
      scrollHeight: usesCustomScroller
        ? smoothContent.scrollHeight
        : Math.max(document.documentElement.scrollHeight, document.body.scrollHeight),
      viewport: { width: window.innerWidth, height: window.innerHeight },
      captureTarget: usesCustomScroller ? ".js-scroll-content" : "document",
      customScroller: usesCustomScroller
        ? {
            clientHeight: smoothScroller.clientHeight,
            scrollHeight: smoothScroller.scrollHeight,
          }
        : null,
      visibleLoaderCount: [...document.querySelectorAll(".js-loader, .ll-loader, .page-loader")]
        .filter((element) => {
          const style = getComputedStyle(element);
          const bounds = element.getBoundingClientRect();
          return (
            style.display !== "none" &&
            style.visibility !== "hidden" &&
            Number.parseFloat(style.opacity || "1") > 0.01 &&
            bounds.width > 0 &&
            bounds.height > 0
          );
        }).length,
    };
  });

  let capturedArea;
  if (pageState.captureTarget === ".js-scroll-content") {
    const content = await page.$(".js-scroll-content");
    if (!content) throw new Error(`${url} lost its smooth-scroll content before capture`);
    const bounds = await content.boundingBox();
    if (!bounds) throw new Error(`${url} smooth-scroll content has no capture bounds`);
    capturedArea = await captureAreaInTiles(page, bounds, outputPath);
  } else {
    capturedArea = await captureAreaInTiles(
      page,
      {
        x: 0,
        y: 0,
        width: viewport.width,
        height: pageState.scrollHeight,
      },
      outputPath,
    );
  }

  await page.close();
  return {
    ...pageState,
    capturedArea,
    failedRequestCount: failures.length,
    failures,
  };
}

function createCanvas(width, height) {
  const image = new PNG({ width, height });
  for (let index = 0; index < image.data.length; index += 4) {
    image.data[index] = 255;
    image.data[index + 1] = 255;
    image.data[index + 2] = 255;
    image.data[index + 3] = 255;
  }
  return image;
}

function copyInto(source, destination) {
  PNG.bitblt(
    source,
    destination,
    0,
    0,
    source.width,
    source.height,
    0,
    0,
  );
}

function calculateMeanAbsoluteError(reference, local, width, height) {
  let absoluteError = 0;
  const channelSamples = width * height * 3;

  for (let index = 0; index < width * height * 4; index += 4) {
    absoluteError += Math.abs(reference[index] - local[index]);
    absoluteError += Math.abs(reference[index + 1] - local[index + 1]);
    absoluteError += Math.abs(reference[index + 2] - local[index + 2]);
  }

  return absoluteError / channelSamples / 255;
}

async function compareImages(referencePath, localPath, diffPath) {
  const referenceOriginal = PNG.sync.read(await readFile(referencePath));
  const localOriginal = PNG.sync.read(await readFile(localPath));
  const width = Math.max(referenceOriginal.width, localOriginal.width);
  const height = Math.max(referenceOriginal.height, localOriginal.height);
  const overlapWidth = Math.min(referenceOriginal.width, localOriginal.width);
  const overlapHeight = Math.min(referenceOriginal.height, localOriginal.height);
  const reference = createCanvas(width, height);
  const local = createCanvas(width, height);
  const diff = createCanvas(width, height);

  copyInto(referenceOriginal, reference);
  copyInto(localOriginal, local);

  const mismatchPixels = pixelmatch(
    reference.data,
    local.data,
    diff.data,
    width,
    height,
    { threshold: 0.1, includeAA: false, alpha: 0.55 },
  );

  const overlapReference = createCanvas(overlapWidth, overlapHeight);
  const overlapLocal = createCanvas(overlapWidth, overlapHeight);
  const overlapDiff = createCanvas(overlapWidth, overlapHeight);
  PNG.bitblt(referenceOriginal, overlapReference, 0, 0, overlapWidth, overlapHeight, 0, 0);
  PNG.bitblt(localOriginal, overlapLocal, 0, 0, overlapWidth, overlapHeight, 0, 0);
  const overlapMismatchPixels = pixelmatch(
    overlapReference.data,
    overlapLocal.data,
    overlapDiff.data,
    overlapWidth,
    overlapHeight,
    { threshold: 0.1, includeAA: false },
  );

  await writeFile(diffPath, PNG.sync.write(diff));

  return {
    comparisonCanvas: { width, height },
    referenceImage: { width: referenceOriginal.width, height: referenceOriginal.height },
    localImage: { width: localOriginal.width, height: localOriginal.height },
    heightDeltaPixels: localOriginal.height - referenceOriginal.height,
    mismatchPixels,
    mismatchRatio: mismatchPixels / (width * height),
    mismatchPercent: (mismatchPixels / (width * height)) * 100,
    overlap: {
      width: overlapWidth,
      height: overlapHeight,
      mismatchPixels: overlapMismatchPixels,
      mismatchRatio: overlapMismatchPixels / (overlapWidth * overlapHeight),
      mismatchPercent: (overlapMismatchPixels / (overlapWidth * overlapHeight)) * 100,
      normalizedMeanAbsoluteError: calculateMeanAbsoluteError(
        overlapReference.data,
        overlapLocal.data,
        overlapWidth,
        overlapHeight,
      ),
    },
    pixelmatch: { threshold: 0.1, includeAntiAliasedPixels: false },
  };
}

const args = parseArgs(process.argv.slice(2));
const route = String(args.route || "/");
const name = sanitizeName(args.name || route);
const referenceBaseUrl = String(
  args["reference-base"] || process.env.REFERENCE_BASE_URL || "https://lamalama.com/",
);
const localBaseUrl = String(
  args["local-base"] || process.env.LOCAL_BASE_URL || "http://localhost:3000/",
);
const settleMs = Number(args["settle-ms"] || process.env.VISUAL_QA_SETTLE_MS || 1500);
const outputRoot = path.resolve(
  String(args.out || path.join("visual-qa", "artifacts", name)),
);
const chromePath = String(
  args.chrome || process.env.CHROME_PATH || "/usr/bin/google-chrome",
);

const browser = await puppeteer.launch({
  executablePath: chromePath,
  headless: true,
  args: [
    "--no-sandbox",
    "--disable-setuid-sandbox",
    "--disable-dev-shm-usage",
    "--hide-scrollbars",
  ],
});

const startedAt = new Date().toISOString();
const results = [];

try {
  for (const config of VIEWPORTS) {
    const outputDirectory = path.join(outputRoot, config.name);
    const referencePath = path.join(outputDirectory, "reference.png");
    const localPath = path.join(outputDirectory, "local.png");
    const diffPath = path.join(outputDirectory, "diff.png");
    const metricsPath = path.join(outputDirectory, "metrics.json");
    await mkdir(outputDirectory, { recursive: true });

    const referenceUrl = targetUrl(referenceBaseUrl, route);
    const localUrl = targetUrl(localBaseUrl, route);
    process.stdout.write(`Capturing ${config.name} reference: ${referenceUrl}\n`);
    const referenceState = await capture(browser, {
      url: referenceUrl,
      viewport: config.viewport,
      outputPath: referencePath,
      settleMs,
    });

    process.stdout.write(`Capturing ${config.name} local: ${localUrl}\n`);
    const localState = await capture(browser, {
      url: localUrl,
      viewport: config.viewport,
      outputPath: localPath,
      settleMs,
    });

    const comparison = await compareImages(referencePath, localPath, diffPath);
    const metrics = {
      route,
      viewport: config,
      urls: { reference: referenceUrl, local: localUrl },
      capture: { reference: referenceState, local: localState },
      comparison,
      artifacts: {
        reference: path.relative(process.cwd(), referencePath),
        local: path.relative(process.cwd(), localPath),
        diff: path.relative(process.cwd(), diffPath),
      },
    };

    await writeFile(metricsPath, `${JSON.stringify(metrics, null, 2)}\n`);
    results.push(metrics);
    process.stdout.write(
      `${config.name}: ${comparison.mismatchPercent.toFixed(3)}% overall mismatch, ` +
        `${comparison.overlap.mismatchPercent.toFixed(3)}% overlap mismatch\n`,
    );
  }
} finally {
  await browser.close();
}

const summary = {
  generatedAt: new Date().toISOString(),
  startedAt,
  route,
  name,
  settleMs,
  chromePath,
  viewports: results.map((result) => ({
    name: result.viewport.name,
    referenceImage: result.comparison.referenceImage,
    localImage: result.comparison.localImage,
    heightDeltaPixels: result.comparison.heightDeltaPixels,
    mismatchPercent: result.comparison.mismatchPercent,
    overlapMismatchPercent: result.comparison.overlap.mismatchPercent,
    overlapNormalizedMeanAbsoluteError:
      result.comparison.overlap.normalizedMeanAbsoluteError,
    metrics: path.join(result.viewport.name, "metrics.json"),
  })),
};

await writeFile(
  path.join(outputRoot, "summary.json"),
  `${JSON.stringify(summary, null, 2)}\n`,
);

process.stdout.write(`Visual QA artifacts: ${path.relative(process.cwd(), outputRoot)}\n`);
