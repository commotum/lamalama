import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import puppeteer from "puppeteer-core";

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const catalog = JSON.parse(
  await readFile(
    path.join(projectRoot, "src", "component-browser", "catalog.generated.json"),
    "utf8",
  ),
);
const { inventory: inventoryEntries, families: sourceFamilies } = catalog;

function parseArgs(argv) {
  const values = {};
  for (let index = 0; index < argv.length; index += 1) {
    const item = argv[index];
    if (!item.startsWith("--")) continue;
    const [key, inline] = item.slice(2).split("=", 2);
    const next = argv[index + 1];
    values[key] = inline ?? (next && !next.startsWith("--") ? next : true);
    if (inline === undefined && values[key] === next) index += 1;
  }
  return values;
}

const args = parseArgs(process.argv.slice(2));
const base = String(args.base || process.env.LOCAL_BASE_URL || "http://localhost:3000/");
const chromePath = String(args.chrome || process.env.CHROME_PATH || "/usr/bin/google-chrome");
const previewTimeout = Math.max(1_000, Number(args["preview-timeout"] || 8_000));
const totalTimeout = Math.max(30_000, Number(args["total-timeout"] || 180_000));
const requestedLimit = Number(args.limit || inventoryEntries.length);
const previewLimit = Math.max(1, Math.min(inventoryEntries.length, requestedLimit));
const libraryUrl = new URL("/library/", base);
const startedAt = Date.now();
const deadline = startedAt + totalTimeout;

function remainingTimeout(maximum = previewTimeout) {
  const remaining = deadline - Date.now();
  assert.ok(remaining > 0, `component-browser QA exceeded ${totalTimeout}ms`);
  return Math.max(250, Math.min(maximum, remaining));
}

async function pollPageState(label, read, maximum = previewTimeout) {
  const expiresAt = Date.now() + remainingTimeout(maximum);
  let lastValue = null;
  let lastError = null;
  while (Date.now() < expiresAt) {
    try {
      lastValue = await read();
      if (lastValue === true || lastValue?.ready === true) return lastValue;
      lastError = null;
    } catch (error) {
      lastError = error;
    }
    await new Promise((resolve) => setTimeout(resolve, 50));
  }
  const detail = lastError instanceof Error
    ? lastError.message
    : JSON.stringify(lastValue);
  throw new Error(`${label}; last observed state: ${detail}`);
}

function idFromHref(href) {
  return new URL(href, libraryUrl).searchParams.get("id");
}

function familyFromHref(href) {
  return new URL(href, libraryUrl).searchParams.get("family");
}

const browser = await puppeteer.launch({
  executablePath: chromePath,
  headless: true,
  protocolTimeout: 30_000,
  args: [
    "--no-sandbox",
    "--disable-setuid-sandbox",
    "--disable-dev-shm-usage",
    "--autoplay-policy=no-user-gesture-required",
    "--font-render-hinting=none",
  ],
});

const page = await browser.newPage();
const interactionPage = await browser.newPage();
await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
await interactionPage.setViewport({ width: 1200, height: 800, deviceScaleFactor: 1 });
await page.emulateMediaFeatures([
  { name: "prefers-reduced-motion", value: "reduce" },
]);
await interactionPage.emulateMediaFeatures([
  { name: "prefers-reduced-motion", value: "reduce" },
]);
await page.bringToFront();
page.setDefaultTimeout(previewTimeout);
interactionPage.setDefaultTimeout(previewTimeout);
const pageErrors = [];
page.on("pageerror", (error) => pageErrors.push(error.message));
interactionPage.on("pageerror", (error) => pageErrors.push(`interactive: ${error.message}`));

async function waitForBrowserReady() {
  await page.waitForSelector(
    '.component-browser[data-browser-ready="true"]',
    { timeout: remainingTimeout() },
  );
}

async function resultRecords() {
  return page.$$eval("[data-browser-result]", (elements) =>
    elements.map((element) => ({
      current: element.getAttribute("aria-current"),
      href: element instanceof HTMLAnchorElement ? element.href : "",
      selected: element.getAttribute("data-selected"),
      text: element.textContent?.replace(/\s+/g, " ").trim() ?? "",
    })),
  );
}

async function waitForResultCount(expected) {
  await pollPageState(
    `Expected ${expected} browser results`,
    () => page.evaluate((count) => {
      const actual = document.querySelectorAll("[data-browser-result]").length;
      return {
        ready: actual === count,
        actual,
        browserReady: document.querySelector(".component-browser")?.getAttribute("data-browser-ready") ?? null,
        group: document.querySelector("[data-browser-group-filter]")?.value ?? null,
        level: document.querySelector("[data-browser-level-filter]")?.value ?? null,
        query: document.querySelector("[data-browser-search]")?.value ?? null,
        url: location.href,
      };
    }, expected),
  );
}

async function selectedRecord(expectedId) {
  const selected = (await resultRecords()).filter(
    ({ current, selected: selectedValue }) =>
      current === "true" && selectedValue === "true",
  );
  assert.equal(selected.length, 1, "the browser must expose exactly one selected result");
  if (expectedId) {
    assert.equal(idFromHref(selected[0].href), expectedId);
  }
  return selected[0];
}

async function visible(selector) {
  return page.$eval(selector, (element) => {
    const bounds = element.getBoundingClientRect();
    const style = getComputedStyle(element);
    return (
      style.display !== "none" &&
      style.visibility !== "hidden" &&
      Number.parseFloat(style.opacity || "1") > 0.01 &&
      bounds.width > 0 &&
      bounds.height > 0
    );
  }).catch(() => false);
}

async function assertOuterIsolation() {
  const state = await page.evaluate(() => ({
    bottomRail: document.documentElement.dataset.bottomRail ?? null,
    coreCount: document.querySelectorAll(
      ".replica-shell,.replica-header,.replica-loader,.replica-bottom-rail,.replica-contact-card",
    ).length,
    hash: location.hash,
    overlayOpen: document.body.classList.contains("overlay-open"),
    pathname: location.pathname,
    previewFrame: (() => {
      const frame = document.querySelector("[data-browser-preview]");
      const wrapper = document.querySelector("[data-browser-preview-frame]");
      const scrollport = frame?.closest(".component-browser__preview-scroll");
      const frameBounds = frame?.getBoundingClientRect();
      const wrapperBounds = wrapper?.getBoundingClientRect();
      return frameBounds && wrapperBounds
        ? {
            contained: Boolean(wrapper?.contains(frame) && scrollport),
            clipped: scrollport
              ? ["auto", "scroll", "hidden", "clip"].includes(
                  getComputedStyle(scrollport).overflowX,
                )
              : false,
            height: frameBounds.height,
            width: frameBounds.width,
          }
        : null;
    })(),
  }));

  assert.equal(state.pathname, "/library/");
  assert.equal(state.hash, "");
  assert.equal(state.coreCount, 0, "core website chrome leaked into the component browser");
  assert.equal(state.overlayOpen, false, "a preview mutated the outer body overlay state");
  assert.notEqual(state.bottomRail, "visible", "a preview mutated the outer bottom-rail state");
  assert.ok(state.previewFrame, "the isolated preview iframe is missing");
  assert.ok(state.previewFrame.contained, "the preview iframe escapes its browser frame");
  assert.ok(state.previewFrame.clipped, "the preview iframe has no isolated scroll boundary");
  assert.ok(state.previewFrame.width > 0 && state.previewFrame.height > 0);
}

async function waitForInventoryPreview(entry) {
  await pollPageState(
    `${entry.id} inventory preview did not become ready`,
    () => page.evaluate((expectedId) => {
      const frame = document.querySelector("[data-browser-preview]");
      const srcId = frame instanceof HTMLIFrameElement
        ? new URL(frame.src, location.href).searchParams.get("id")
        : null;
      const rootId = frame instanceof HTMLIFrameElement
        ? frame.contentDocument
          ?.querySelector('[data-component-preview][data-preview-ready="true"]')
          ?.getAttribute("data-inventory-id") ?? null
        : null;
      return {
        ready: srcId === expectedId && rootId === expectedId,
        rootId,
        srcId,
      };
    }, entry.id),
  );

  assert.equal(
    await visible('[data-browser-preview-status="error"]'),
    false,
    `${entry.id} exposed an outer preview error`,
  );
  assert.equal(
    await visible("[data-browser-empty]"),
    false,
    `${entry.id} incorrectly exposed an empty state`,
  );

  const iframe = await page.$("[data-browser-preview]");
  assert.ok(iframe, `${entry.id} preview iframe is missing`);
  const name = await page.$eval('[data-browser-result][data-selected="true"] .component-browser__result-name', el => el.textContent);
  assert.ok(name.trim(), entry.id);
  assert.equal(await iframe.evaluate(el => el.title), "Preview: " + name);
  const frame = await iframe.contentFrame();
  assert.ok(frame, `${entry.id} preview document is unavailable`);

  const preview = await frame.evaluate((expectedId) => {
    const root = document.querySelector(
      '[data-component-preview][data-preview-ready="true"]',
    );
    const bounds = root?.getBoundingClientRect();
    return {
      id: root?.getAttribute("data-inventory-id") ?? null,
      errorCount: document.querySelectorAll("[data-preview-error]").length,
      htmlLength: root?.innerHTML.trim().length ?? 0,
      rootCount: document.querySelectorAll("[data-component-preview]").length,
      width: bounds?.width ?? 0,
      height: bounds?.height ?? 0,
      expectedId,
    };
  }, entry.id);
  assert.equal(preview.id, entry.id, `${entry.id} rendered the wrong preview fixture`);
  assert.equal(preview.errorCount, 0, `${entry.id} rendered a preview error`);
  assert.equal(preview.rootCount, 1, `${entry.id} must render one individualized preview root`);
  assert.ok(preview.htmlLength > 0, `${entry.id} preview is empty`);
  assert.ok(preview.width > 0 && preview.height > 0, `${entry.id} preview has no layout box`);
  await frame.evaluate(() => {
    for (const video of document.querySelectorAll("video")) video.pause();
  });
}

async function activateInventoryEntry(entry, keyboard = false) {
  const found = await page.evaluate((expectedId) => {
    const result = [...document.querySelectorAll("[data-browser-result]")].find((element) => {
      if (!(element instanceof HTMLAnchorElement)) return false;
      return new URL(element.href, location.href).searchParams.get("id") === expectedId;
    });
    if (!(result instanceof HTMLAnchorElement)) return false;
    if (!result.id) result.id = `component-browser-qa-${expectedId}`;
    return result.id;
  }, entry.id);
  assert.ok(found, `no discoverable result link exists for ${entry.id}`);

  if (keyboard) {
    await page.focus(`#${found}`);
    await page.keyboard.press("Enter");
  } else {
    await page.evaluate((id) => document.getElementById(id)?.click(), found);
  }
  await page.waitForFunction(
    (expectedId) => {
      const selected = document.querySelector(
        '[data-browser-result][aria-current="true"][data-selected="true"]',
      );
      if (!(selected instanceof HTMLAnchorElement)) return false;
      return new URL(selected.href, location.href).searchParams.get("id") === expectedId;
    },
    { timeout: remainingTimeout() },
    entry.id,
  );
  await waitForInventoryPreview(entry);
}

async function previewFrameFor(id) {
  process.stdout.write(`Interactive preview ${id}.\n`);
  await interactionPage.bringToFront();
  const entry = inventoryEntries.find((candidate) => candidate.id === id);
  assert.ok(entry, `interactive QA references unknown inventory entry ${id}`);
  const previewUrl = new URL("/library/preview/", base);
  previewUrl.searchParams.set("view", "inventory");
  previewUrl.searchParams.set("id", id);
  const response = await interactionPage.goto(previewUrl.toString(), {
    waitUntil: "domcontentloaded",
    timeout: remainingTimeout(30_000),
  });
  assert.equal(response?.status(), 200, `${id} direct interactive preview failed to load`);
  await interactionPage.waitForSelector(
    `[data-component-preview][data-preview-ready="true"][data-inventory-id="${id}"]`,
    { timeout: remainingTimeout() },
  );
  return interactionPage;
}

async function verifyInteractiveSpecimens() {
  let frame = await previewFrameFor("page-loading-progress-counter");
  const initialProgress = await frame.$eval(".replica-loader__counter span", (element) => element.textContent);
  await frame.waitForFunction(
    (initial) => document.querySelector(".replica-loader__counter span")?.textContent !== initial,
    { timeout: remainingTimeout() },
    initialProgress,
  );

  frame = await previewFrameFor("centered-floating-navigation-menu");
  await frame.click('.replica-menu__topline-hit[aria-expanded="true"]');
  await frame.waitForSelector('.replica-menu__topline-hit[aria-expanded="false"]', {
    timeout: remainingTimeout(),
  });

  for (const [id, initial, next] of [
    ["menu-open-trigger", "false", "true"],
    ["menu-close-minimize-control", "true", "false"],
  ]) {
    frame = await previewFrameFor(id);
    const control = await frame.$(".replica-menu__topline-hit");
    assert.ok(control, `${id} state control is missing`);
    assert.equal(await control.evaluate((element) => element.getAttribute("aria-expanded")), initial);
    await control.click();
    await frame.waitForFunction(
      (expected) => document.querySelector(".replica-menu__topline-hit")?.getAttribute("aria-expanded") === expected,
      { timeout: remainingTimeout() },
      next,
    );
  }

  frame = await previewFrameFor("pitchdeck-trigger");
  await frame.click(".replica-menu-nav__pitchdeck button");
  await frame.waitForSelector(".replica-pitchdeck", { timeout: remainingTimeout() });

  frame = await previewFrameFor("pitchdeck-overlay-panel");
  await frame.click(".js-close-pitchdeck");
  await frame.waitForSelector(".replica-pitchdeck", { hidden: true, timeout: remainingTimeout() });

  frame = await previewFrameFor("pitchdeck-close-minimize-control");
  await frame.click(".js-close-pitchdeck");
  await frame.waitForSelector(".replica-pitchdeck", { hidden: true, timeout: remainingTimeout() });

  frame = await previewFrameFor("video-close-minimize-control");
  await frame.waitForSelector(".replica-video-modal video", { timeout: remainingTimeout() });
  await frame.click(".replica-overlay-close");
  await frame.waitForSelector(".replica-video-modal", { hidden: true, timeout: remainingTimeout() });

  for (const id of ["hero-brand-video-media", "team-member-portrait-video-media"]) {
    frame = await previewFrameFor(id);
    await frame.waitForFunction(
      () => {
        const target = document.querySelector("[data-component-preview-target]");
        const video = target?.matches("video") ? target : target?.querySelector("video");
        return video instanceof HTMLVideoElement &&
          video.readyState >= HTMLMediaElement.HAVE_CURRENT_DATA &&
          video.videoWidth > 0 && video.videoHeight > 0;
      },
      { timeout: remainingTimeout() },
    );
    const videoState = await frame.$eval("[data-component-preview-target] video, video[data-component-preview-target]", (video) => ({
      muted: video.muted,
      paused: video.paused,
      playsInline: video.playsInline,
      preload: video.preload,
    }));
    assert.equal(videoState.muted, true, `${id} source video is not muted`);
    assert.equal(videoState.playsInline, true, `${id} source video is not inline`);
    assert.equal(videoState.paused, false, `${id} source video is not playing`);
  }

  frame = await previewFrameFor("multi-step-project-brief-form");
  await frame.click(".replica-brief__choices input");
  await frame.click(".replica-brief__buttons .replica-solid-button");
  await frame.waitForFunction(
    () => /what's your name/i.test(document.querySelector(".replica-brief__field.is-active .replica-brief__label")?.textContent ?? ""),
    { timeout: remainingTimeout() },
  );

  frame = await previewFrameFor("cancel-action");
  await frame.click(".replica-brief__buttons .replica-outline-button");
  await frame.waitForSelector(".replica-menu-nav", { timeout: remainingTimeout() });

  await interactionPage.setViewport({ width: 390, height: 844, deviceScaleFactor: 1 });
  frame = await previewFrameFor("plus-minus-open-close-affordance");
  await frame.click(".js-mobile-toggle-button");
  await frame.waitForSelector('.js-mobile-toggle-button[aria-expanded="true"]', {
    timeout: remainingTimeout(),
  });
  assert.ok(
    await frame.$eval(".js-mobile-awards-content", (element) => element.getBoundingClientRect().height > 0),
    "plus-minus-open-close-affordance disclosure content did not open",
  );
  await interactionPage.setViewport({ width: 1200, height: 800, deviceScaleFactor: 1 });

  frame = await previewFrameFor("activate-camera-control");
  await frame.click(".js-video-room-toggle-button");
  await frame.waitForFunction(
    () => document.querySelector(".ll-section--contact")?.getAttribute("data-replica-camera-active") === "true",
    { timeout: remainingTimeout() },
  );
  await frame.waitForFunction(
    () => Number.parseFloat(getComputedStyle(document.querySelector(".js-contact-revert-container")).opacity) > .9,
    { timeout: remainingTimeout() },
  );

  frame = await previewFrameFor("back-to-contact-control");
  assert.ok(await frame.$eval(".js-contact-revert-container", (element) => Number.parseFloat(getComputedStyle(element).opacity) > .9));

  frame = await previewFrameFor("grid-settings-input-control");
  const initialThumbLeft = await frame.$eval(".js-slider-thumb > div", (element) => element.style.left);
  await frame.$eval(".js-grid-size-slider", (element) => {
    element.value = "18";
    element.dispatchEvent(new Event("input", { bubbles: true }));
  });
  assert.notEqual(await frame.$eval(".js-slider-thumb > div", (element) => element.style.left), initialThumbLeft);

  frame = await previewFrameFor("dark-light-appearance-toggle");
  const appearance = await frame.$(".js-light");
  assert.ok(appearance, "dark-light-appearance-toggle appearance toggle is missing");
  await appearance.click();
  assert.equal(await appearance.evaluate((element) => element.getAttribute("aria-pressed")), "true");
  await page.bringToFront();
}

async function clearSearch() {
  await page.focus("[data-browser-search]");
  await page.keyboard.down("Control");
  await page.keyboard.press("A");
  await page.keyboard.up("Control");
  await page.keyboard.press("Backspace");
}

async function filterInventory(field, value) {
  const selector = field === "groupLabel" ? "[data-browser-group-filter]" : "[data-browser-level-filter]";
  const expected = inventoryEntries.filter(entry => value === "all" || entry[field] === value).map(entry => entry.id);
  assert.ok(expected.length, `No records for ${field}=${value}`);
  assert.deepEqual(await page.select(selector, value), [value]);
  await waitForResultCount(expected.length);
  assert.deepEqual((await resultRecords()).map(({ href }) => idFromHref(href)), expected);
}

async function verifyUnavailableLinks() {
  const id = encodeURIComponent(inventoryEntries[0].id);
  const family = encodeURIComponent(sourceFamilies[0].component);
  const file = encodeURIComponent("/source-pages/" + sourceFamilies[0].pages[0].file);
  const paths = [
    `?id=${id}`, `?family=${family}`, `?view=source&id=${id}`,
    "preview/", `preview/?id=${id}`, `preview/?view=unknown&id=${id}`,
  ];
  for (const prefix of ["", "preview/"]) {
    paths.push(
      `${prefix}?view=inventory&id=G43`,
      `${prefix}?view=inventory&id=unknown-example`,
      `${prefix}?view=source&family=unknown-family`,
      `${prefix}?view=source&family=${family}&page=${file}`,
    );
  }
  for (const path of paths) {
    const url = new URL(path, libraryUrl);
    await page.goto(url.href, { waitUntil: "domcontentloaded", timeout: remainingTimeout(30_000) });
    await page.waitForSelector('.ds-missing a[href="/library/?view=gallery"]', { timeout: remainingTimeout() });
    assert.equal(await page.$("[data-browser-preview], [data-component-preview]"), null, url.href);
  }
}

async function verifyRouteAndInitialPreview() {
  libraryUrl.searchParams.set("view", "inventory");
  libraryUrl.searchParams.set("id", inventoryEntries[0].id);
  const response = await page.goto(libraryUrl.toString(), {
    waitUntil: "domcontentloaded",
    timeout: remainingTimeout(30_000),
  });
  assert.ok(response, "the /library response is missing");
  assert.equal(response.status(), 200);
  assert.equal(
    response.request().redirectChain().length,
    0,
    "/library must not redirect into the core website",
  );
  await waitForBrowserReady();
  await waitForResultCount(204);
  assert.equal(
    await page.$eval('[data-browser-view="inventory"]', (element) => element.getAttribute("aria-selected")),
    "true",
  );
  await selectedRecord(inventoryEntries[0].id);
  await waitForInventoryPreview(inventoryEntries[0]);
  await assertOuterIsolation();
}

async function verifySearchAndFilters() {
  const search = await page.$("[data-browser-search]");
  assert.ok(search, "the labelled component search is missing");
  assert.equal(
    await search.evaluate((element) =>
      element.getAttribute("aria-label") ||
      element.labels?.[0]?.querySelector(":scope > span")?.textContent?.trim() ||
      "",
    ),
    "Search components",
  );

  await clearSearch();
  await page.keyboard.type("page-loading-progress-counter");
  await waitForResultCount(1);
  assert.equal(idFromHref((await resultRecords())[0].href), "page-loading-progress-counter");

  await clearSearch();
  await page.keyboard.type("component-that-does-not-exist-zzzz");
  await waitForResultCount(0);
  assert.equal(await visible("[data-browser-empty]"), true, "the search has no accessible empty state");

  await clearSearch();
  await waitForResultCount(204);
  await filterInventory("groupLabel", inventoryEntries[0].groupLabel);
  await filterInventory("groupLabel", "all");
  const levels = await page.$$eval("[data-browser-level-filter] option", options => options.map(o => o.value));
  assert.deepEqual(levels.sort(), ["Components", "Elements", "Pages", "Sections", "all"]);
  const selector = "[data-browser-level-filter]";
  const elements = await page.$$eval("[data-browser-result]", rows => rows.filter(row =>
    row.querySelector(".component-browser__result-meta").textContent.endsWith("· Elements")).map(row => row.dataset.entryKey));
  assert.ok(elements.includes("capability-item"));
  assert.ok(!elements.includes("service-capability-list"));
  await page.select(selector, "Elements");
  await waitForResultCount(elements.length);
  assert.deepEqual((await resultRecords()).map(({ href }) => idFromHref(href)), elements);
  await filterInventory("level", "all");
  await filterInventory("groupLabel", "Case Study");
  const filteredSelection = await page.evaluate(() => ({
    id: new URL(location.href).searchParams.get("id"),
    selected: document.querySelector('[data-browser-result][aria-current="true"]')
      ?.getAttribute("data-entry-key"),
    resultTabStops: document.querySelectorAll('[data-browser-result]:not([tabindex="-1"])').length,
  }));
  assert.equal(inventoryEntries.find(entry => entry.id === filteredSelection.id)?.groupLabel, "Case Study");
  assert.equal(filteredSelection.selected, filteredSelection.id);
  assert.equal(filteredSelection.resultTabStops, 1, "result list must expose one sequential tab stop");
  await filterInventory("groupLabel", "all");
}

async function verifySourceView() {
  await page.focus('[data-browser-view="inventory"]');
  await page.keyboard.press("ArrowRight");
  await page.waitForFunction(
    () => document.querySelector('[data-browser-view="source"]')?.getAttribute("aria-selected") === "true",
    { timeout: remainingTimeout() },
  );
  await waitForResultCount(25);
  const results = await resultRecords();
  assert.deepEqual(
    results.map(({ href }) => familyFromHref(href)).sort(),
    sourceFamilies.map(({ component }) => component).sort(),
  );

  const first = results[0];
  await page.evaluate((href) => {
    const result = [...document.querySelectorAll("[data-browser-result]")]
      .find((element) => element instanceof HTMLAnchorElement && element.href === href);
    if (result instanceof HTMLAnchorElement) result.click();
  }, first.href);
  const expectedFamily = familyFromHref(first.href);
  await pollPageState(
    `${expectedFamily} source preview did not become ready`,
    () => page.evaluate((family) => {
      const frame = document.querySelector("[data-browser-preview]");
      const srcFamily = frame instanceof HTMLIFrameElement
        ? new URL(frame.src, location.href).searchParams.get("family")
        : null;
      const rootFamily = frame instanceof HTMLIFrameElement
        ? frame.contentDocument
          ?.querySelector('[data-component-preview][data-preview-ready="true"]')
          ?.getAttribute("data-source-family") ?? null
        : null;
      return {
        ready: srcFamily === family && rootFamily === family,
        rootFamily,
        srcFamily,
      };
    }, expectedFamily),
  );
  assert.equal(await visible('[data-browser-preview-status="error"]'), false);
  const iframe = await page.$("[data-browser-preview]");
  const frame = await iframe?.contentFrame();
  assert.ok(frame, `${expectedFamily} source preview document is unavailable`);
  const state = await frame.evaluate(() => {
    const root = document.querySelector('[data-component-preview][data-preview-ready="true"]');
    const bounds = root?.getBoundingClientRect();
    return {
      family: root?.getAttribute("data-source-family"),
      errorCount: document.querySelectorAll("[data-preview-error]").length,
      htmlLength: root?.innerHTML.trim().length ?? 0,
      width: bounds?.width ?? 0,
      height: bounds?.height ?? 0,
    };
  });
  assert.equal(state.family, expectedFamily);
  assert.equal(state.errorCount, 0);
  assert.ok(state.htmlLength > 0 && state.width > 0 && state.height > 0);

  await page.focus('[data-browser-view="source"]');
  await page.keyboard.press("ArrowLeft");
  await page.waitForFunction(
    () => document.querySelector('[data-browser-view="inventory"]')?.getAttribute("aria-selected") === "true",
    { timeout: remainingTimeout() },
  );
  await waitForResultCount(204);
}

async function verifyViewportAndThemeControls() {
  const widths = {};
  const fixedWidths = { wide: 3072, desktop: 1440, tablet: 834, mobile: 390 };
  for (const viewport of ["fit", "wide", "desktop", "tablet", "mobile"]) {
    process.stdout.write(`Viewport preset ${viewport}.\n`);
    const selector = `[data-browser-viewport="${viewport}"]`;
    assert.ok(await page.$(selector), `${viewport} viewport control is missing`);
    if (viewport === "mobile") {
      await page.focus(selector);
      await page.keyboard.press("Enter");
    } else {
      await page.evaluate((value) => {
        const control = document.querySelector(`[data-browser-viewport="${value}"]`);
        if (control instanceof HTMLButtonElement) control.click();
      }, viewport);
    }
    await pollPageState(
      `${viewport} viewport control did not activate`,
      () => page.evaluate((value) => {
        const control = document.querySelector(`[data-browser-viewport="${value}"]`);
        const frame = document.querySelector("[data-browser-preview-frame]");
        const pressed = control?.getAttribute("aria-pressed") ?? null;
        const frameViewport = frame?.getAttribute("data-viewport") ?? null;
        return {
          ready: pressed === "true" && frameViewport === value,
          frameViewport,
          pressed,
        };
      }, viewport),
    );
    if (viewport !== "fit") {
      await pollPageState(
        `${viewport} viewport did not reach its exact width`,
        () => page.evaluate((expected) => {
          const frame = document.querySelector("[data-browser-preview]");
          const stage = document.querySelector(".component-browser__preview-stage");
          const width = frame?.getBoundingClientRect().width ?? 0;
          const matchingMinWidthRules = [];
          if (stage instanceof HTMLElement) {
            const visitRules = (rules, href) => {
              for (const rule of rules) {
                if (rule instanceof CSSStyleRule &&
                    rule.style.getPropertyValue("min-width") &&
                    stage.matches(rule.selectorText)) {
                  matchingMinWidthRules.push({
                    href,
                    priority: rule.style.getPropertyPriority("min-width"),
                    selector: rule.selectorText,
                    value: rule.style.getPropertyValue("min-width"),
                  });
                }
                if ("cssRules" in rule) {
                  try {
                    visitRules(rule.cssRules, href);
                  } catch {
                    // Ignore inaccessible nested sheets while collecting diagnostics.
                  }
                }
              }
            };
            for (const sheet of document.styleSheets) {
              try {
                visitRules(sheet.cssRules, sheet.href);
              } catch {
                // Ignore inaccessible cross-origin sheets while collecting diagnostics.
              }
            }
          }
          return {
            ready: Math.abs(width - expected) < 1,
            computedStageWidth: stage ? getComputedStyle(stage).width : null,
            inlineStageWidth: stage instanceof HTMLElement ? stage.style.width : null,
            inlineStageMinWidth: stage instanceof HTMLElement ? stage.style.minWidth : null,
            maxStageWidth: stage ? getComputedStyle(stage).maxWidth : null,
            minStageWidth: stage ? getComputedStyle(stage).minWidth : null,
            matchingMinWidthRules,
            animations: stage instanceof HTMLElement
              ? stage.getAnimations().map((animation) => ({
                  currentTime: animation.currentTime,
                  playState: animation.playState,
                }))
              : [],
            stageViewport: stage
              ?.closest("[data-browser-preview-frame]")
              ?.getAttribute("data-viewport") ?? null,
            stageWidth: stage?.getBoundingClientRect().width ?? 0,
            transitionDuration: stage ? getComputedStyle(stage).transitionDuration : null,
            transitionProperty: stage ? getComputedStyle(stage).transitionProperty : null,
            width,
          };
        }, fixedWidths[viewport]),
      );
    }
    widths[viewport] = await page.$eval(
      "[data-browser-preview]",
      (element) => element.getBoundingClientRect().width,
    );
  }
  process.stdout.write(`Viewport widths: ${JSON.stringify(widths)}\n`);
  assert.ok(widths.wide > widths.desktop, "wide and desktop preview widths are not distinct");
  assert.ok(widths.desktop > widths.tablet, "desktop and tablet preview widths are not distinct");
  assert.ok(widths.mobile < widths.tablet, "mobile and tablet preview widths are not distinct");

  for (const theme of ["light", "dark"]) {
    process.stdout.write(`Preview theme ${theme}.\n`);
    const selector = `[data-browser-theme="${theme}"]`;
    assert.ok(await page.$(selector), `${theme} theme control is missing`);
    await page.evaluate((value) => {
      const control = document.querySelector(`[data-browser-theme="${value}"]`);
      if (control instanceof HTMLButtonElement) control.click();
    }, theme);
    await pollPageState(
      `${theme} preview theme did not activate`,
      () => page.evaluate((value) => {
        const control = document.querySelector(`[data-browser-theme="${value}"]`);
        const frame = document.querySelector("[data-browser-preview-frame]");
        const pressed = control?.getAttribute("aria-pressed") ?? null;
        const frameTheme = frame?.getAttribute("data-theme") ?? null;
        return {
          ready: pressed === "true" && frameTheme === value,
          frameTheme,
          pressed,
        };
      }, theme),
    );
  }
  await page.click('[data-browser-viewport="fit"]');
}

async function verifyResponsiveBrowserChrome() {
  for (const viewport of [
    { width: 390, height: 844 },
    { width: 834, height: 1112 },
  ]) {
    await page.setViewport({ ...viewport, deviceScaleFactor: 1 });
    await page.evaluate(() => window.scrollTo(0, 0));
    const layout = await page.evaluate(() => {
      const frame = document.querySelector("[data-browser-preview]")?.getBoundingClientRect();
      const stage = document.querySelector(".component-browser__preview-stage")?.getBoundingClientRect();
      return {
        bodyPosition: getComputedStyle(document.body).position,
        frameHeight: frame?.height ?? 0,
        stageHeight: stage?.height ?? 0,
        scrollHeight: document.documentElement.scrollHeight,
        viewportHeight: innerHeight,
      };
    });
    assert.equal(layout.bodyPosition, "static", `${viewport.width}px browser body remains fixed`);
    assert.ok(layout.scrollHeight > layout.viewportHeight, `${viewport.width}px browser has no page scroll range`);
    assert.ok(layout.frameHeight > 150, `${viewport.width}px Fit iframe collapsed`);
    assert.ok(
      Math.abs(layout.frameHeight - layout.stageHeight) <= 2,
      `${viewport.width}px Fit iframe does not fill its stage`,
    );
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await page.waitForFunction(() => window.scrollY > 0, { timeout: remainingTimeout() });
  }

  await page.setViewport({ width: 1024, height: 768, deviceScaleFactor: 1 });
  await page.evaluate(() => window.scrollTo(0, 0));
  const intermediate = await page.evaluate(() => {
    const workspace = document.querySelector(".component-browser__workspace")?.getBoundingClientRect();
    const inspector = document.querySelector(".component-browser__inspector")?.getBoundingClientRect();
    return {
      inspectorBottom: inspector?.bottom ?? Number.POSITIVE_INFINITY,
      viewportHeight: innerHeight,
      workspaceBottom: workspace?.bottom ?? Number.POSITIVE_INFINITY,
    };
  });
  assert.ok(intermediate.workspaceBottom <= intermediate.viewportHeight + 1);
  assert.ok(intermediate.inspectorBottom <= intermediate.viewportHeight + 1);

  await page.setViewport({ width: 1440, height: 900, deviceScaleFactor: 1 });
  await page.evaluate(() => window.scrollTo(0, 0));
}

async function verifyAllInventoryPreviews() {
  const checked = [];
  for (const [index, entry] of inventoryEntries.slice(0, previewLimit).entries()) {
    remainingTimeout();
    await activateInventoryEntry(entry, index === 1);
    checked.push(entry.id);
    if ((index + 1) % 25 === 0 || index + 1 === previewLimit) {
      process.stdout.write(`Checked ${index + 1}/${previewLimit} component previews.\n`);
    }
  }
  return checked;
}

try {
  assert.equal(inventoryEntries.length, 204, "the browser QA requires the full semantic catalog");
  assert.equal(sourceFamilies.length, 25, "the browser QA requires all source families");
  process.stdout.write("Checking unavailable links.\n");
  await verifyUnavailableLinks();
  process.stdout.write("Checking route and initial preview.\n");
  await verifyRouteAndInitialPreview();
  process.stdout.write("Checking search and filters.\n");
  await verifySearchAndFilters();
  process.stdout.write("Checking source-family view.\n");
  await verifySourceView();
  process.stdout.write("Checking viewport and theme controls.\n");
  await verifyViewportAndThemeControls();
  process.stdout.write("Checking responsive browser chrome.\n");
  await verifyResponsiveBrowserChrome();
  process.stdout.write("Checking interactive specimens.\n");
  await verifyInteractiveSpecimens();
  process.stdout.write("Checking every inventory preview.\n");
  const checked = await verifyAllInventoryPreviews();
  await assertOuterIsolation();
  assert.deepEqual(pageErrors, [], `browser errors: ${pageErrors.join(" | ")}`);
  process.stdout.write(`${JSON.stringify({
    ok: true,
    base,
    checkedInventoryPreviews: checked.length,
    elapsedMs: Date.now() - startedAt,
  }, null, 2)}\n`);
} finally {
  await interactionPage.close();
  await page.close();
  await browser.close();
}
