import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import pixelmatch from "pixelmatch";
import { PNG } from "pngjs";
import puppeteer from "puppeteer-core";

const VIEWPORTS = [
  {
    name: "desktop-1440x900",
    value: { width: 1440, height: 900, deviceScaleFactor: 1 },
  },
  {
    name: "mobile-390x844",
    value: {
      width: 390,
      height: 844,
      deviceScaleFactor: 1,
      isMobile: true,
      hasTouch: true,
    },
  },
];

const SLIDES = [
  "welcome",
  "who-we-are",
  "what-we-do",
  "our-vibe",
  "core-values",
  "what-we-believe",
  "the-work",
  "awards",
  "clients",
  "lets-talk",
];

const STATES = [
  { name: "menu-closed", kind: "menu-closed" },
  { name: "menu-open", kind: "menu-open" },
  { name: "services", kind: "services" },
  { name: "brief", kind: "brief" },
  { name: "reel-controls", kind: "reel" },
  ...SLIDES.map((slide, index) => ({
    name: `pitch-${String(index).padStart(2, "0")}-${slide}`,
    kind: "pitch",
    slideIndex: index,
  })),
];

function parseArgs(argv) {
  const args = {};
  for (let index = 0; index < argv.length; index += 1) {
    const item = argv[index];
    if (!item.startsWith("--")) continue;
    const [key, inline] = item.slice(2).split("=", 2);
    const next = argv[index + 1];
    args[key] = inline ?? (next && !next.startsWith("--") ? next : true);
    if (inline === undefined && args[key] === next) index += 1;
  }
  return args;
}

function targetUrl(base) {
  return new URL("/", base.endsWith("/") ? base : `${base}/`).toString();
}

const sleep = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));

async function waitForReady(page, settleMs) {
  await page.waitForFunction(
    () =>
      [...document.querySelectorAll(
        ".js-loader,.ll-loader,.page-loader,.replica-loader,.replica-loading",
      )].every((element) => {
        const style = getComputedStyle(element);
        const rect = element.getBoundingClientRect();
        return (
          style.display === "none" ||
          style.visibility === "hidden" ||
          Number.parseFloat(style.opacity || "1") <= 0.01 ||
          rect.width === 0 ||
          rect.height === 0
        );
      }),
    { timeout: 30_000 },
  );
  await page.evaluate(async () => {
    if (document.fonts?.ready) await document.fonts.ready;
    window.scrollTo(0, 0);
    document.querySelector(".js-scroller")?.scrollTo(0, 0);
  });
  await sleep(settleMs);
}

async function click(page, selector) {
  await page.waitForSelector(selector, { timeout: 10_000 });
  await page.click(selector);
}

async function openMenu(page, local) {
  await click(page, local ? ".replica-menu__topline-hit" : ".js-menu-toggle-button");
  await sleep(700);
}

async function triggerState(page, state, local) {
  if (state.kind === "menu-closed") return;
  if (state.kind === "menu-open") {
    await openMenu(page, local);
    await sleep(350);
    return;
  }
  if (state.kind === "services") {
    await openMenu(page, local);
    await click(page, local ? ".replica-menu-services > button" : ".js-dropdown-toggle");
    await sleep(900);
    return;
  }
  if (state.kind === "brief") {
    await openMenu(page, local);
    await click(
      page,
      local ? ".replica-menu-nav__actions button" : ".js-start-a-project",
    );
    await sleep(900);
    return;
  }
  if (state.kind === "reel") {
    await page.evaluate((isLocal) => {
      if (isLocal) {
        window.dispatchEvent(new CustomEvent("ll:open-overlay", { detail: "reel" }));
      } else {
        const trigger = document.querySelector(".js-toggle-showreel");
        if (!trigger) throw new Error("Production showreel trigger was not found");
        trigger.click();
      }
    }, local);
    await sleep(900);
    await page.mouse.move(180, 180);
    await sleep(120);
    return;
  }
  if (state.kind === "pitch") {
    if (local) {
      await page.evaluate(() => {
        window.dispatchEvent(new CustomEvent("ll:open-overlay", { detail: "pitchdeck" }));
      });
    } else {
      await openMenu(page, false);
      await click(page, ".js-open-pitchdeck");
    }
    await sleep(3_200);
    if (state.slideIndex > 0) {
      await page.evaluate(
        ({ index, isLocal }) => {
          const selector = isLocal
            ? ".replica-pitchdeck__thumbs button"
            : ".js-pitchdeck-thumbnail";
          const button = document.querySelectorAll(selector)[index];
          if (!button) throw new Error(`Pitchdeck thumbnail ${index} was not found`);
          button.click();
        },
        { index: state.slideIndex, isLocal: local },
      );
      await sleep(1_000);
    }
  }
}

async function freezeMedia(page) {
  await page.evaluate(async () => {
    const visible = (element) => {
      const rect = element.getBoundingClientRect();
      const style = getComputedStyle(element);
      return (
        rect.width > 0 &&
        rect.height > 0 &&
        rect.bottom > 0 &&
        rect.top < innerHeight &&
        rect.right > 0 &&
        rect.left < innerWidth &&
        style.display !== "none" &&
        style.visibility !== "hidden" &&
        Number.parseFloat(style.opacity || "1") > 0.01
      );
    };
    const images = [...document.images].filter(visible);
    await Promise.race([
      Promise.all(
        images.filter((image) => !image.complete).map(
          (image) => new Promise((resolve) => {
            image.addEventListener("load", resolve, { once: true });
            image.addEventListener("error", resolve, { once: true });
          }),
        ),
      ),
      new Promise((resolve) => setTimeout(resolve, 6_000)),
    ]);
    const videos = [...document.querySelectorAll("video")].filter(visible);
    await Promise.all(videos.map(async (video) => {
      video.pause();
      if (!Number.isFinite(video.duration) || video.duration <= 0) return;
      const target = Math.min(1, Math.max(0, video.duration - 0.05));
      if (Math.abs(video.currentTime - target) < 0.03) return;
      await Promise.race([
        new Promise((resolve) => {
          video.addEventListener("seeked", resolve, { once: true });
          video.currentTime = target;
        }),
        new Promise((resolve) => setTimeout(resolve, 4_000)),
      ]);
      video.pause();
    }));
    for (const animation of document.getAnimations()) {
      try {
        animation.pause();
      } catch {
        // Some browser-owned animations cannot be paused; media is still frozen.
      }
    }
  });
  await sleep(120);
}

async function collectState(page, state, local) {
  return page.evaluate(
    ({ stateKind, slideIndex, isLocal }) => {
      const round = (value) => Math.round(value * 10) / 10;
      const datum = (element) => {
        if (!element) return null;
        const rect = element.getBoundingClientRect();
        const style = getComputedStyle(element);
        return {
          tag: element.tagName.toLowerCase(),
          classes: [...element.classList].join(" ").slice(0, 280),
          text: (element.innerText || element.textContent || "")
            .trim().replace(/\s+/g, " ").slice(0, 280),
          rect: {
            x: round(rect.x),
            y: round(rect.y),
            width: round(rect.width),
            height: round(rect.height),
          },
          style: {
            display: style.display,
            position: style.position,
            background: style.backgroundColor,
            color: style.color,
            borderRadius: style.borderRadius,
            fontFamily: style.fontFamily,
            fontSize: style.fontSize,
            fontWeight: style.fontWeight,
            lineHeight: style.lineHeight,
            letterSpacing: style.letterSpacing,
            objectFit: style.objectFit,
          },
        };
      };
      const first = (sourceSelector, localSelector) =>
        document.querySelector(isLocal ? localSelector : sourceSelector);
      const landmarks = {};
      const add = (name, sourceSelector, localSelector) => {
        landmarks[name] = datum(first(sourceSelector, localSelector));
      };

      if (stateKind.startsWith("menu") || stateKind === "services" || stateKind === "brief") {
        add("menu", ".js-menu", ".replica-menu");
        add("menuToggle", ".js-menu-toggle-button", ".replica-hamburger");
      }
      if (stateKind === "menu-open") {
        add("pitchButton", ".js-open-pitchdeck", ".replica-menu-nav__pitchdeck button");
        add("briefButton", ".js-start-a-project", ".replica-menu-nav__actions button");
      }
      if (stateKind === "services") {
        add("serviceToggle", ".js-dropdown-toggle", ".replica-menu-services > button");
      }
      if (stateKind === "brief") {
        add("cancel", ".js-form-cancel", ".replica-brief__buttons button:first-child");
        add("next", ".js-form-next", ".replica-brief__buttons button:last-child");
      }
      if (stateKind === "reel") {
        add("overlay", ".js-video-modal-container", ".replica-video-modal");
        add("video", ".js-video-modal-container .js-video-modal-item", ".replica-video-modal__video");
        add("controls", ".js-controls", ".replica-video-controls");
        add("progress", ".js-progress-line-button", ".replica-video-controls__progress");
        add("play", ".js-play-button", ".replica-video-controls__left button");
        add("mute", ".js-mute-button", ".replica-video-controls > button:last-child");
        add("close", ".js-close-video-modal", ".replica-video-modal .replica-overlay-close");
      }

      let semantic = [];
      if (stateKind === "pitch") {
        const slideSelector = isLocal
          ? ".replica-pitchdeck .js-pitchdeck-slide"
          : ".js-pitchdeck-slide";
        const thumbSelector = isLocal
          ? ".replica-pitchdeck__thumbs button"
          : ".js-pitchdeck-thumbnail";
        const slide = document.querySelectorAll(slideSelector)[slideIndex];
        const thumb = document.querySelectorAll(thumbSelector)[slideIndex];
        landmarks.slide = datum(slide);
        landmarks.activeThumb = datum(thumb);
        const rail = thumb?.parentElement;
        if (landmarks.activeThumb && rail) {
          const thumbRect = thumb.getBoundingClientRect();
          const railRect = rail.getBoundingClientRect();
          landmarks.activeThumb.contentX = round(
            thumbRect.x - railRect.x + rail.scrollLeft,
          );
        }
        add("thumbs", ".js-pitchdeck-thumbnails", ".replica-pitchdeck__thumbs");
        add("close", ".js-close-pitchdeck", ".replica-pitchdeck > .replica-overlay-close");
        semantic = slide
          ? [...slide.querySelectorAll("h1,h2,h3,p,li,img,video,a,button")].map(datum)
          : [];
      }

      return {
        viewport: { width: innerWidth, height: innerHeight, devicePixelRatio },
        body: {
          overflow: getComputedStyle(document.body).overflow,
          background: getComputedStyle(document.body).backgroundColor,
        },
        landmarks,
        semantic,
      };
    },
    { stateKind: state.kind, slideIndex: state.slideIndex ?? 0, isLocal: local },
  );
}

function geometryComparison(reference, local, state, viewportName, tolerance) {
  const ignored = new Set();
  if (state.kind === "pitch") ignored.add("thumbs");
  if (state.kind === "pitch" && state.slideIndex === 0 && viewportName.startsWith("desktop")) {
    ignored.add("activeThumb");
  }
  const names = [...new Set([
    ...Object.keys(reference.landmarks),
    ...Object.keys(local.landmarks),
  ])];
  const landmarks = {};
  let maxDelta = 0;
  let missing = 0;
  for (const name of names) {
    const source = reference.landmarks[name];
    const replica = local.landmarks[name];
    if (!source || !replica) {
      landmarks[name] = { source, local: replica, missing: true, ignored: ignored.has(name) };
      if (!ignored.has(name)) missing += 1;
      continue;
    }
    const useLogicalThumbX =
      name === "activeThumb" &&
      state.kind === "pitch" &&
      viewportName.startsWith("mobile") &&
      Number.isFinite(source.contentX) &&
      Number.isFinite(replica.contentX);
    const delta = Object.fromEntries(
      ["x", "y", "width", "height"].map((key) => [
        key,
        Math.round((
          key === "x" && useLogicalThumbX
            ? replica.contentX - source.contentX
            : replica.rect[key] - source.rect[key]
        ) * 10) / 10,
      ]),
    );
    const landmarkMax = Math.max(...Object.values(delta).map(Math.abs));
    landmarks[name] = {
      source,
      local: replica,
      delta,
      maxDelta: landmarkMax,
      ignored: ignored.has(name),
      ...(useLogicalThumbX ? { xCoordinate: "rail-content" } : {}),
    };
    if (!ignored.has(name)) maxDelta = Math.max(maxDelta, landmarkMax);
  }
  return {
    pass: missing === 0 && maxDelta <= tolerance,
    tolerance,
    maxDelta,
    missing,
    landmarks,
  };
}

function meanAbsoluteError(reference, local) {
  let total = 0;
  for (let index = 0; index < reference.length; index += 4) {
    total += Math.abs(reference[index] - local[index]);
    total += Math.abs(reference[index + 1] - local[index + 1]);
    total += Math.abs(reference[index + 2] - local[index + 2]);
  }
  return total / ((reference.length / 4) * 3) / 255;
}

async function compareImages(referencePath, localPath, diffPath) {
  const reference = PNG.sync.read(await readFile(referencePath));
  const local = PNG.sync.read(await readFile(localPath));
  if (reference.width !== local.width || reference.height !== local.height) {
    throw new Error(`Screenshot dimensions differ: ${reference.width}x${reference.height} vs ${local.width}x${local.height}`);
  }
  const diff = new PNG({ width: reference.width, height: reference.height });
  const mismatchedPixels = pixelmatch(
    reference.data,
    local.data,
    diff.data,
    reference.width,
    reference.height,
    { threshold: 0.1, includeAA: false, alpha: 0.55 },
  );
  await writeFile(diffPath, PNG.sync.write(diff));
  return {
    width: reference.width,
    height: reference.height,
    mismatchedPixels,
    mismatchRatio: mismatchedPixels / (reference.width * reference.height),
    meanAbsoluteError: meanAbsoluteError(reference.data, local.data),
  };
}

function markdownSummary(report) {
  const rows = report.comparisons.map((item) =>
    `| ${item.state} | ${item.viewport} | ${item.geometry.pass ? "PASS" : "FAIL"} | ${item.geometry.maxDelta.toFixed(1)} | ${(item.pixel.mismatchRatio * 100).toFixed(2)}% |`,
  );
  return [
    "# Interaction visual QA report",
    "",
    `Generated: ${report.generatedAt}`,
    "",
    `Reference: \`${report.referenceBase}\`  `,
    `Local: \`${report.localBase}\`  `,
    `Geometry tolerance: ${report.geometryTolerance}px`,
    "",
    `Overall geometry gate: **${report.pass ? "PASS" : "FAIL"}**`,
    "",
    "| State | Viewport | Geometry | Max delta | Pixel mismatch |",
    "|---|---:|---:|---:|---:|",
    ...rows,
    "",
    "Pixel mismatch is diagnostic because the approved local showreel placeholder and live production media frames differ. The geometry result is the publish gate.",
    "",
  ].join("\n");
}

const args = parseArgs(process.argv.slice(2));
const referenceBase = targetUrl(String(args["reference-base"] || "https://lamalama.com/"));
const localBase = targetUrl(String(args["local-base"] || "http://localhost:3000/"));
const outputRoot = path.resolve(String(args.out || "visual-qa/artifacts/interactions"));
const chrome = String(args.chrome || process.env.CHROME_PATH || "/usr/bin/google-chrome");
const settleMs = Number(args["settle-ms"] || 700);
const geometryTolerance = Number(args["max-geometry-delta"] || 2);
const stateFilter = args.state ? new RegExp(String(args.state)) : null;
const viewportFilter = args.viewport ? new RegExp(String(args.viewport)) : null;
const states = stateFilter ? STATES.filter((state) => stateFilter.test(state.name)) : STATES;
const viewports = viewportFilter
  ? VIEWPORTS.filter((viewport) => viewportFilter.test(viewport.name))
  : VIEWPORTS;
if (states.length === 0) throw new Error("No interaction states matched --state");
if (viewports.length === 0) throw new Error("No viewports matched --viewport");

await mkdir(outputRoot, { recursive: true });
const browser = await puppeteer.launch({
  executablePath: chrome,
  headless: true,
  args: [
    "--no-sandbox",
    "--disable-setuid-sandbox",
    "--autoplay-policy=no-user-gesture-required",
    "--font-render-hinting=none",
  ],
});

const captures = [];
try {
  for (const viewport of viewports) {
    for (const state of states) {
      for (const target of [
        { name: "source", url: referenceBase, local: false },
        { name: "local", url: localBase, local: true },
      ]) {
        const directory = path.join(outputRoot, state.name, viewport.name);
        await mkdir(directory, { recursive: true });
        const page = await browser.newPage();
        const failures = [];
        page.on("requestfailed", (request) => failures.push({
          url: request.url(),
          error: request.failure()?.errorText || "request failed",
        }));
        await page.setCacheEnabled(false);
        await page.setViewport(viewport.value);
        await page.emulateMediaFeatures([
          { name: "prefers-color-scheme", value: "light" },
          { name: "prefers-reduced-motion", value: "no-preference" },
        ]);
        const response = await page.goto(target.url, {
          waitUntil: "domcontentloaded",
          timeout: 120_000,
        });
        if (!response || response.status() >= 400) {
          throw new Error(`${target.url} returned ${response?.status() ?? "no response"}`);
        }
        await waitForReady(page, settleMs);
        await triggerState(page, state, target.local);
        await freezeMedia(page);
        const data = await collectState(page, state, target.local);
        const screenshot = path.join(directory, `${target.name}.png`);
        await page.screenshot({ path: screenshot, type: "png", fullPage: false });
        captures.push({
          ...data,
          viewportMetrics: data.viewport,
          state: state.name,
          stateKind: state.kind,
          slideIndex: state.slideIndex ?? null,
          viewport: viewport.name,
          target: target.name,
          url: target.url,
          screenshot,
          requestFailures: failures.filter((failure) => !failure.url.startsWith("data:")),
        });
        process.stdout.write(`captured ${state.name} ${viewport.name} ${target.name}\n`);
        await page.close();
      }
    }
  }
} finally {
  await browser.close();
}

const comparisons = [];
for (const viewport of viewports) {
  for (const state of states) {
    const reference = captures.find((item) =>
      item.state === state.name && item.viewport === viewport.name && item.target === "source");
    const local = captures.find((item) =>
      item.state === state.name && item.viewport === viewport.name && item.target === "local");
    if (!reference || !local) throw new Error(`Missing capture pair for ${state.name} ${viewport.name}`);
    const directory = path.join(outputRoot, state.name, viewport.name);
    const pixel = await compareImages(reference.screenshot, local.screenshot, path.join(directory, "diff.png"));
    const geometry = geometryComparison(reference, local, state, viewport.name, geometryTolerance);
    comparisons.push({ state: state.name, viewport: viewport.name, geometry, pixel });
  }
}

const report = {
  generatedAt: new Date().toISOString(),
  referenceBase,
  localBase,
  geometryTolerance,
  pass: comparisons.every((item) => item.geometry.pass),
  states: states.map((state) => state.name),
  viewports: viewports.map((viewport) => viewport.name),
  comparisons,
  captures,
};
await writeFile(path.join(outputRoot, "report.json"), `${JSON.stringify(report, null, 2)}\n`);
await writeFile(path.join(outputRoot, "summary.md"), markdownSummary(report));
process.stdout.write(`report ${path.join(outputRoot, "report.json")}\n`);
process.stdout.write(`geometry gate ${report.pass ? "PASS" : "FAIL"}\n`);
if (!report.pass && args["allow-fail"] !== true && args["allow-fail"] !== "true") {
  process.exitCode = 1;
}
