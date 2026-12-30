import assert from "node:assert/strict";
import process from "node:process";
import puppeteer from "puppeteer-core";
import { PNG } from "pngjs";

const baseArg = process.argv.find((value) => value.startsWith("--base="));
const base = baseArg?.slice("--base=".length) ?? "http://localhost:3000";
const sleep = (milliseconds) => new Promise((resolve) => setTimeout(resolve, milliseconds));

function assertRect(actual, expected, message = "geometry") {
  assert.ok(actual, `${message}: element is missing`);
  for (const key of ["x", "y", "width", "height"]) {
    assert.ok(
      Math.abs(actual[key] - expected[key]) <= 0.3,
      `${message}: ${key} expected ${expected[key]}, received ${actual[key]}`,
    );
  }
}

const browser = await puppeteer.launch({
  executablePath: "/usr/bin/google-chrome",
  headless: true,
  args: [
    "--no-sandbox",
    "--autoplay-policy=no-user-gesture-required",
    "--font-render-hinting=none",
  ],
});

const results = [];

async function openPage(viewport, hash = true) {
  const page = await browser.newPage();
  await page.setViewport(viewport);
  await page.emulateMediaFeatures([
    { name: "prefers-reduced-motion", value: "no-preference" },
  ]);
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto(`${base}/${hash ? "#pitchdeck" : ""}`, {
    waitUntil: "domcontentloaded",
    timeout: 30_000,
  });
  await sleep(2_200);
  await page.evaluate(async () => {
    if (document.fonts?.ready) await document.fonts.ready;
  });
  assert.deepEqual(errors, [], `browser errors: ${errors.join(" | ")}`);
  return page;
}

async function renderFor(page, milliseconds) {
  await page.evaluate((duration) => new Promise((resolve) => {
    const started = performance.now();
    const tick = () => {
      if (performance.now() - started >= duration) resolve();
      else requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }), milliseconds);
}

async function deckState(page) {
  return page.evaluate(() => {
    const rectFor = (element) => {
      const bounds = element?.getBoundingClientRect();
      return bounds
        ? {
            x: Math.round(bounds.x * 10) / 10,
            y: Math.round(bounds.y * 10) / 10,
            width: Math.round(bounds.width * 10) / 10,
            height: Math.round(bounds.height * 10) / 10,
          }
        : null;
    };
    const rect = (selector) => rectFor(document.querySelector(selector));
    const active = [...document.querySelectorAll(".js-pitchdeck-thumbnail")]
      .findIndex((element) => element.classList.contains("is-active"));
    const slides = document.querySelectorAll(".js-pitchdeck-slide");
    const overlay = document.querySelector(".js-pitchdeck-container");
    return {
      active,
      hash: location.hash,
      overlay: rect(".js-pitchdeck-container"),
      overlayOpacity: overlay ? Number.parseFloat(getComputedStyle(overlay).opacity) : null,
      rail: rect(".js-pitchdeck-thumbnails"),
      railClosed: document.querySelector(".js-pitchdeck-thumbnails")?.classList.contains("--closed"),
      slide: rectFor(slides[active]),
      wrapper: rect(".js-pitchdeck-wrapper"),
    };
  });
}

async function mobileFlipRects(page) {
  return page.evaluate(() => {
    const rect = (selector) => {
      const bounds = document.querySelector(selector)?.getBoundingClientRect();
      return bounds
        ? { x: bounds.x, y: bounds.y, width: bounds.width, height: bounds.height }
        : null;
    };
    return {
      button: rect(".js-pitchdeck-thumbnail"),
      rail: rect(".js-pitchdeck-thumbnails"),
      wrapper: rect(".js-pitchdeck-wrapper"),
    };
  });
}

async function setMobileFlipPlayback(page, mode) {
  return page.evaluate((nextMode) => {
    const elements = [
      document.querySelector(".js-pitchdeck-wrapper"),
      document.querySelector(".js-pitchdeck-thumbnails"),
      ...document.querySelectorAll(".js-pitchdeck-thumbnail"),
    ];
    const animations = elements.flatMap((element) =>
      element
        ? element.getAnimations().filter((animation) => animation.effect?.getTiming().duration === 500)
        : [],
    );
    for (const animation of animations) {
      if (nextMode === "start") {
        animation.pause();
        animation.currentTime = 0;
      } else {
        animation.play();
      }
    }
    return animations.length;
  }, mode);
}

async function clickThumbnail(page, index) {
  await page.evaluate((next) => {
    const button = document.querySelectorAll(".js-pitchdeck-thumbnail")[next];
    if (!(button instanceof HTMLButtonElement)) throw new Error(`missing thumbnail ${next}`);
    button.click();
  }, index);
  await renderFor(page, 40);
  await page.waitForFunction(
    () => !document.querySelector(".js-pitchdeck-container")?.classList.contains("is-flipping-thumbnails"),
    { polling: "raf", timeout: 3_000 },
  );
  await renderFor(page, 450);
}

async function waitForInitialRailClose(page) {
  await page.waitForFunction(
    () => document.querySelector(".js-pitchdeck-thumbnails")?.classList.contains("--closed"),
    { timeout: 10_000 },
  );
  await page.waitForFunction(
    () => !document.querySelector(".js-pitchdeck-container")?.classList.contains("is-flipping-thumbnails"),
    { polling: "raf", timeout: 3_000 },
  );
}

// A computed blur can still sample an empty layer while the dialog fades.
// Check actual rendered pixels between the top of the viewport and the slide.
async function verifyBackdrop(page) {
  const stripes = await page.addStyleTag({ content: `
    .replica-shell::before {
      content: "";
      position: fixed;
      inset: 0;
      z-index: 29;
      background:
        linear-gradient(90deg, transparent 50%, white 50%),
        repeating-linear-gradient(90deg, black 0 12px, white 12px 24px);
    }` });
  try {
    await renderFor(page, 100);
    const { data } = PNG.sync.read(await page.screenshot({
      clip: { x: 120, y: 6, width: 1200, height: 1 },
    }));
    const red = data.filter((_, i) => i % 4 === 0);
    // Sample well away from the midpoint so the blur cannot mix the two regions.
    const striped = red.slice(0, 240);
    const white = red.slice(-240);
    assert.ok(Math.min(...striped) >= 5 && Math.max(...striped) <= 10,
      "pitch deck should blur alternating black and white stripes");
    assert.ok(Math.min(...white) >= 13 && Math.max(...white) <= 17,
      "even a white video frame should contribute only 6% behind the deck");
  } finally {
    await stripes.evaluate(element => element.remove());
  }
}

async function verifyDesktop() {
  const page = await openPage({ width: 1440, height: 900, deviceScaleFactor: 1 });
  await waitForInitialRailClose(page);
  let state = await deckState(page);
  assert.equal(state.hash, "#pitchdeck");
  await verifyBackdrop(page);
  assert.equal(state.active, 0);
  assert.equal(state.railClosed, true);
  assertRect(state.wrapper, { x: 16, y: 16, width: 1408, height: 868 });
  assertRect(state.slide, state.wrapper);
  assertRect(state.rail, { x: -168, y: 16, width: 184, height: 868 });

  await page.evaluate(() => {
    const track = document.querySelector(".js-pitchdeck-slides");
    track?.dispatchEvent(new WheelEvent("wheel", {
      bubbles: true,
      cancelable: true,
      deltaY: 299,
    }));
  });
  await sleep(40);
  assert.equal((await deckState(page)).active, 0, "299px is below the desktop tolerance");
  await page.evaluate(() => {
    document.querySelector(".js-pitchdeck-slides")?.dispatchEvent(
      new WheelEvent("wheel", { bubbles: true, cancelable: true, deltaY: 2 }),
    );
  });
  await sleep(430);
  assert.equal((await deckState(page)).active, 1, "accumulated wheel input advances a slide");

  await page.hover(".js-open-thumbnails");
  await page.waitForFunction(
    () => document.querySelector(".js-pitchdeck-container")?.classList.contains("thumbs-open"),
  );
  const openingMotion = await page.evaluate(() => {
    const wrapper = document.querySelector(".js-pitchdeck-wrapper");
    const rail = document.querySelector(".js-pitchdeck-thumbnails");
    const describe = (element) => element?.getAnimations().map((animation) => ({
      duration: animation.effect?.getTiming().duration,
      type: animation.constructor.name,
      composites: animation.effect?.getKeyframes().map((frame) => frame.composite),
    }));
    return {
      active: document.querySelector(".js-pitchdeck-container")?.classList.contains("is-flipping-thumbnails"),
      rail: describe(rail),
      railTransition: rail ? getComputedStyle(rail).transitionDuration : null,
      wrapper: describe(wrapper),
      wrapperTransition: wrapper ? getComputedStyle(wrapper).transitionDuration : null,
    };
  });
  assert.equal(openingMotion.active, true);
  assert.equal(openingMotion.wrapperTransition, "0s");
  assert.equal(openingMotion.railTransition, "0s");
  assert.ok(openingMotion.wrapper?.some((animation) => animation.duration === 750 && animation.type === "Animation"));
  assert.ok(openingMotion.rail?.some((animation) => animation.duration === 750 && animation.type === "Animation"));
  assert.ok(openingMotion.wrapper?.some((animation) => animation.composites?.every((value) => value === "add")));
  await page.waitForFunction(
    () => !document.querySelector(".js-pitchdeck-container")?.classList.contains("is-flipping-thumbnails"),
    { polling: "raf", timeout: 3_000 },
  );
  state = await deckState(page);
  assert.equal(state.railClosed, false);
  assertRect(state.wrapper, { x: 200, y: 16, width: 1224, height: 868 });
  assertRect(state.rail, { x: 16, y: 16, width: 184, height: 868 });
  await page.mouse.move(900, 400);
  await page.waitForFunction(
    () => document.querySelector(".js-pitchdeck-thumbnails")?.classList.contains("--closed"),
  );
  const closingMotion = await page.evaluate(() => {
    const wrapper = document.querySelector(".js-pitchdeck-wrapper");
    const rail = document.querySelector(".js-pitchdeck-thumbnails");
    return {
      rail: rail?.getAnimations().map((animation) => ({
        duration: animation.effect?.getTiming().duration,
        type: animation.constructor.name,
      })),
      wrapper: wrapper?.getAnimations().map((animation) => ({
        duration: animation.effect?.getTiming().duration,
        type: animation.constructor.name,
      })),
    };
  });
  assert.ok(closingMotion.wrapper?.some((animation) => animation.duration === 500 && animation.type === "Animation"));
  assert.ok(closingMotion.rail?.some((animation) => animation.duration === 500 && animation.type === "Animation"));
  await page.waitForFunction(() => {
    const wrapper = document.querySelector(".js-pitchdeck-wrapper")?.getBoundingClientRect();
    const rail = document.querySelector(".js-pitchdeck-thumbnails")?.getBoundingClientRect();
    return Boolean(
      wrapper && rail &&
      wrapper.width > 1224.3 && wrapper.width < 1407.7 &&
      rail.x > -167.7 && rail.x < 15.7
    );
  }, { polling: "raf", timeout: 1_500 });
  const closingRailState = await deckState(page);
  assert.ok(
    closingRailState.wrapper.width > 1224 && closingRailState.wrapper.width < 1408,
    `wrapper must animate through an intermediate width (${JSON.stringify(closingRailState)})`,
  );
  assert.ok(
    closingRailState.rail.x > -168 && closingRailState.rail.x < 16,
    `rail must animate through an intermediate position (${JSON.stringify(closingRailState)})`,
  );
  const closingThumbnailContentsRemainVisible = await page.evaluate(() =>
    [...document.querySelectorAll(".js-pitchdeck-thumbnail")].every((thumbnail) => {
      const image = thumbnail.querySelector("img");
      const label = thumbnail.querySelector("span");
      return Boolean(
        image && label &&
        getComputedStyle(image).display !== "none" &&
        getComputedStyle(label).display !== "none"
      );
    }),
  );
  assert.equal(
    closingThumbnailContentsRemainVisible,
    true,
    "desktop thumbnail cards remain intact while the rail exits",
  );
  await page.waitForFunction(
    () => !document.querySelector(".js-pitchdeck-container")?.classList.contains("is-flipping-thumbnails"),
    { polling: "raf", timeout: 3_000 },
  );
  assert.equal((await deckState(page)).railClosed, true, "rail mouseleave collapses it");

  await page.evaluate(() => {
    document.querySelector(".js-open-thumbnails")?.dispatchEvent(
      new MouseEvent("click", { bubbles: true }),
    );
  });
  await page.waitForFunction(
    () => document.querySelector(".js-pitchdeck-container")?.classList.contains("thumbs-open"),
  );
  await renderFor(page, 120);
  const beforeRailReversal = await deckState(page);
  await page.evaluate(() => {
    document.querySelector(".js-pitchdeck-wrapper")?.dispatchEvent(
      new MouseEvent("click", { bubbles: true }),
    );
  });
  await page.waitForFunction(
    () => document.querySelector(".js-pitchdeck-container")?.classList.contains("thumbs-closed") &&
      document.querySelector(".js-pitchdeck-container")?.classList.contains("is-flipping-thumbnails"),
  );
  await page.evaluate(() => {
    const targets = [
      document.querySelector(".js-pitchdeck-wrapper"),
      document.querySelector(".js-pitchdeck-thumbnails"),
    ];
    for (const animation of targets.flatMap((target) => target?.getAnimations() ?? [])) {
      if (animation.effect?.getTiming().duration !== 500) continue;
      animation.pause();
      animation.currentTime = 0;
    }
  });
  const afterRailReversal = await deckState(page);
  assertRect(afterRailReversal.wrapper, beforeRailReversal.wrapper, "interrupted wrapper continuity");
  assertRect(afterRailReversal.rail, beforeRailReversal.rail, "interrupted rail continuity");
  await page.evaluate(() => {
    const targets = [
      document.querySelector(".js-pitchdeck-wrapper"),
      document.querySelector(".js-pitchdeck-thumbnails"),
    ];
    for (const animation of targets.flatMap((target) => target?.getAnimations() ?? [])) animation.play();
  });
  await page.waitForFunction(
    () => !document.querySelector(".js-pitchdeck-container")?.classList.contains("is-flipping-thumbnails"),
    { polling: "raf", timeout: 3_000 },
  );

  await page.keyboard.press("ArrowRight");
  await sleep(20);
  await page.keyboard.press("ArrowRight");
  await sleep(430);
  assert.equal((await deckState(page)).active, 3, "keyboard can retarget during motion");

  await clickThumbnail(page, 9);
  state = await deckState(page);
  assert.equal(state.railClosed, false, "the final slide forces the rail open");
  assertRect(state.slide, { x: 200, y: 16, width: 1224, height: 868 });
  const finalContract = await page.evaluate(() => {
    const slide = document.querySelectorAll(".js-pitchdeck-slide")[9];
    const thumbnails = [...document.querySelectorAll(".js-pitchdeck-thumbnail")];
    return {
      animationTargets: slide?.querySelectorAll(".js-animation-target").length,
      arrowHovers: slide?.querySelectorAll(".js-arrow-hover").length,
      contactCards: slide?.querySelectorAll(".js-contact-card").length,
      hoverInners: slide?.querySelectorAll(".js-hover-inner").length,
      nativeThumbnailButtons: thumbnails.every(
        (button) => button instanceof HTMLButtonElement && button.tabIndex === 0 && !button.hasAttribute("role"),
      ),
    };
  });
  assert.deepEqual(finalContract, {
    animationTargets: 6,
    arrowHovers: 2,
    contactCards: 1,
    hoverInners: 2,
    nativeThumbnailButtons: true,
  });
  await page.hover('.js-pitchdeck-slide:nth-of-type(10) a[href="#form"]');
  await sleep(500);
  const hoverState = await page.evaluate(() => {
    const button = document.querySelector('.js-pitchdeck-slide:nth-of-type(10) a[href="#form"]');
    const arrow = button?.querySelector(".js-arrow");
    const arrowHover = button?.querySelector(".js-arrow-hover");
    return {
      enhanced: button?.getAttribute("data-replica-button-enhanced"),
      hovered: button?.getAttribute("data-replica-button-hover"),
      arrowScale: arrow ? Number.parseFloat(getComputedStyle(arrow).scale) : null,
      hoverScale: arrowHover ? Number.parseFloat(getComputedStyle(arrowHover).scale) : null,
    };
  });
  assert.equal(hoverState.enhanced, "true");
  assert.equal(hoverState.hovered, "true");
  assert.ok((hoverState.arrowScale ?? 1) < 0.05);
  assert.ok((hoverState.hoverScale ?? 0) > 0.95);

  await page.evaluate(() => {
    const link = document.querySelector(".js-pitchdeck-slide:nth-of-type(10) .js-contact-card");
    if (!(link instanceof HTMLAnchorElement)) throw new Error("missing final-slide contact card");
    link.addEventListener("click", (event) => event.preventDefault(), { once: true });
    link.dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true }));
  });
  assert.equal(
    (await deckState(page)).railClosed,
    true,
    "clicking slide content collapses the desktop rail",
  );
  await renderFor(page, 530);

  await page.click(".js-close-pitchdeck");
  await page.waitForFunction(
    () => document.querySelector(".js-pitchdeck-container")?.classList.contains("is-closing"),
  );
  await page.$eval(
    ".js-pitchdeck-container",
    (element) => Promise.all(element.getAnimations().map((animation) => animation.ready)),
  );
  await sleep(120);
  const interruptedClose = await page.$eval(
    ".js-pitchdeck-container",
    (element) => ({
      opacity: Number.parseFloat(getComputedStyle(element).opacity),
      animations: element.getAnimations().map((animation) => ({
        currentTime: animation.currentTime,
        duration: animation.effect?.getTiming().duration,
        keyframes: animation.effect?.getKeyframes().map((frame) => frame.opacity),
        playState: animation.playState,
      })),
    }),
  );
  await page.evaluate(() => {
    window.dispatchEvent(new CustomEvent("ll:open-overlay", { detail: "pitchdeck" }));
  });
  await page.waitForFunction(
    () => document.querySelector(".js-pitchdeck-container")?.classList.contains("is-opening"),
  );
  await page.$eval(
    ".js-pitchdeck-container",
    (element) => Promise.all(element.getAnimations().map((animation) => animation.ready)),
  );
  await sleep(160);
  const interruptedReopen = await page.$eval(
    ".js-pitchdeck-container",
    (element) => ({
      hash: location.hash,
      opening: element.classList.contains("is-opening"),
      opacity: Number.parseFloat(getComputedStyle(element).opacity),
      openingDuration: element.getAnimations()[0]?.effect?.getTiming().duration,
    }),
  );
  assert.equal(interruptedReopen.hash, "#pitchdeck");
  assert.equal(interruptedReopen.opening, true);
  assert.equal(interruptedReopen.openingDuration, 850);
  assert.ok(
    interruptedReopen.opacity > interruptedClose.opacity,
    `interrupted close did not reverse (${JSON.stringify(interruptedClose)} -> ${JSON.stringify(interruptedReopen)})`,
  );
  await sleep(750);
  assert.ok(
    (await page.$eval(
      ".js-pitchdeck-container",
      (element) => Number.parseFloat(getComputedStyle(element).opacity),
    )) > 0.999,
    "interrupted close must settle fully visible",
  );

  await page.click(".js-close-pitchdeck");
  await page.waitForFunction(
    () => document.querySelector(".js-pitchdeck-container")?.classList.contains("is-closing"),
  );
  await page.$eval(".js-pitchdeck-container", (element) => getComputedStyle(element).opacity);
  await page.evaluate(() => new Promise((resolve) => {
    const started = performance.now();
    const tick = () => {
      if (performance.now() - started >= 120) resolve();
      else requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }));
  const closingState = await page.$eval(
    ".js-pitchdeck-container",
    (element) => ({
      classes: element.className,
      opacity: Number.parseFloat(getComputedStyle(element).opacity),
      animationName: getComputedStyle(element).animationName,
      animationDuration: getComputedStyle(element).animationDuration,
      animations: element.getAnimations().map((animation) => ({
        currentTime: animation.currentTime,
        duration: animation.effect?.getTiming().duration,
        keyframes: animation.effect?.getKeyframes().map((frame) => frame.opacity),
        playState: animation.playState,
      })),
      hash: location.hash,
    }),
  );
  const configuredCloseFade = closingState.animations.some(
    (animation) =>
      animation.duration === 650 &&
      Number(animation.keyframes?.at(0)) > 0.99 &&
      Number(animation.keyframes?.at(-1)) === 0,
  );
  assert.ok(
    (closingState.opacity > 0 && closingState.opacity < 1) || configuredCloseFade,
    `close fade is missing (${JSON.stringify(closingState)})`,
  );
  await sleep(570);
  assert.equal(await page.$(".js-pitchdeck-container"), null);
  assert.equal(await page.evaluate(() => location.hash), "");
  await page.evaluate(() => {
    window.dispatchEvent(new CustomEvent("ll:open-overlay", { detail: "pitchdeck" }));
  });
  await sleep(900);
  state = await deckState(page);
  assert.equal(state.active, 9, "the active slide persists across close/reopen");
  assert.equal(state.railClosed, false);
  results.push({ viewport: "1440x900", state });

  await page.setViewport({ width: 390, height: 844, deviceScaleFactor: 1 });
  await renderFor(page, 850);
  state = await deckState(page);
  assert.equal(state.active, 9);
  assertRect(state.slide, state.wrapper, "active slide after switching to phone layout");
  await page.close();
}

async function pointer(page, type, x, y) {
  return page.evaluate(({ eventType, clientX, clientY }) => {
    const event = new PointerEvent(eventType, {
        bubbles: true,
        cancelable: true,
        clientX,
        clientY,
        pointerId: 1,
        pointerType: "touch",
      });
    document.querySelector(".js-pitchdeck-slides")?.dispatchEvent(event);
    return event.defaultPrevented;
  }, { eventType: type, clientX: x, clientY: y });
}

async function verifyMobile() {
  const page = await openPage({
    width: 390,
    height: 844,
    deviceScaleFactor: 1,
    isMobile: true,
    hasTouch: true,
  });
  await waitForInitialRailClose(page);
  let state = await deckState(page);
  assert.equal(state.railClosed, true);
  assertRect(state.wrapper, { x: 8, y: 8, width: 374, height: 804 });
  assertRect(state.rail, { x: 0, y: 820, width: 390, height: 24 });

  await pointer(page, "pointerdown", 300, 400);
  await pointer(page, "pointerup", 300, 400);
  await sleep(430);
  assert.equal((await deckState(page)).active, 1, "right-half mobile tap advances");

  await pointer(page, "pointerdown", 300, 400);
  await pointer(page, "pointerup", 210, 400);
  await sleep(430);
  assert.equal((await deckState(page)).active, 2, "left swipe advances");

  assert.equal(await pointer(page, "pointerdown", 300, 400), true);
  assert.equal(await pointer(page, "pointerup", 280, 400), true);
  await sleep(430);
  assert.equal((await deckState(page)).active, 3, "same-half finger jitter resolves as a tap");

  await pointer(page, "pointerdown", 300, 400);
  await pointer(page, "pointerup", 295, 345);
  await sleep(40);
  assert.equal((await deckState(page)).active, 3, "dominant vertical gesture is suppressed");

  const beforeOpeningFlip = await mobileFlipRects(page);
  await page.click(".js-toggle-thumbnails");
  assert.ok((await setMobileFlipPlayback(page, "start")) >= 3);
  const openingStart = await mobileFlipRects(page);
  assertRect(openingStart.wrapper, beforeOpeningFlip.wrapper, "opening FLIP wrapper start");
  assertRect(openingStart.rail, beforeOpeningFlip.rail, "opening FLIP rail start");
  assertRect(openingStart.button, beforeOpeningFlip.button, "opening FLIP button start");
  await setMobileFlipPlayback(page, "play");
  await renderFor(page, 250);
  const openingFlip = await page.evaluate(() => {
    const wrapper = document.querySelector(".js-pitchdeck-wrapper");
    const button = document.querySelector(".js-pitchdeck-thumbnail");
    const wrapperRect = wrapper?.getBoundingClientRect();
    const buttonRect = button?.getBoundingClientRect();
    return {
      active: document.querySelector(".js-pitchdeck-container")?.classList.contains("is-flipping-thumbnails"),
      buttonHeight: buttonRect?.height,
      duration: wrapper?.getAnimations()[0]?.effect?.getTiming().duration,
      wrapperHeight: wrapperRect?.height,
    };
  });
  assert.equal(openingFlip.active, true);
  assert.equal(openingFlip.duration, 500);
  assert.ok((openingFlip.wrapperHeight ?? 0) > 772 && (openingFlip.wrapperHeight ?? 900) < 804);
  assert.ok((openingFlip.buttonHeight ?? 0) > 2 && (openingFlip.buttonHeight ?? 60) < 48);
  await renderFor(page, 300);
  state = await deckState(page);
  assert.equal(state.railClosed, false);
  assertRect(state.wrapper, { x: 8, y: 8, width: 374, height: 772 });
  assertRect(state.rail, { x: 0, y: 788, width: 390, height: 56 });
  const beforeClosingFlip = await mobileFlipRects(page);
  await page.click(".js-toggle-thumbnails");
  assert.ok((await setMobileFlipPlayback(page, "start")) >= 3);
  const closingStart = await mobileFlipRects(page);
  assertRect(closingStart.wrapper, beforeClosingFlip.wrapper, "closing FLIP wrapper start");
  assertRect(closingStart.rail, beforeClosingFlip.rail, "closing FLIP rail start");
  assertRect(closingStart.button, beforeClosingFlip.button, "closing FLIP button start");
  await setMobileFlipPlayback(page, "play");
  await renderFor(page, 550);
  assert.equal((await deckState(page)).railClosed, true);

  await clickThumbnail(page, 9);
  state = await deckState(page);
  assert.equal(state.railClosed, false);
  assertRect(state.slide, { x: 8, y: 8, width: 374, height: 772 });
  results.push({ viewport: "390x844", state });
  await page.close();
}

async function verifyScale(viewport, expected, expectedRail) {
  const page = await openPage(viewport);
  await waitForInitialRailClose(page);
  const state = await deckState(page);
  assertRect(state.wrapper, expected);
  assertRect(state.rail, expectedRail);
  results.push({ viewport: `${viewport.width}x${viewport.height}`, state });
  await page.close();
}

async function verifyExactBreakpoint() {
  const page = await openPage({ width: 1000, height: 800, deviceScaleFactor: 1 });
  await waitForInitialRailClose(page);
  let state = await deckState(page);
  assert.equal(state.railClosed, true);
  assertRect(state.wrapper, { x: 16, y: 16, width: 968, height: 768 });
  assertRect(state.rail, { x: 16, y: 16, width: 184, height: 768 });
  await page.evaluate(() => {
    document.querySelector(".js-pitchdeck-slides")?.dispatchEvent(
      new WheelEvent("wheel", { bubbles: true, cancelable: true, deltaX: 299 }),
    );
  });
  await sleep(40);
  assert.equal((await deckState(page)).active, 0);
  await page.evaluate(() => {
    document.querySelector(".js-pitchdeck-slides")?.dispatchEvent(
      new WheelEvent("wheel", { bubbles: true, cancelable: true, deltaX: 2 }),
    );
  });
  await renderFor(page, 450);
  state = await deckState(page);
  assert.equal(state.active, 1);
  assertRect(state.slide, { x: 16, y: 16, width: 968, height: 768 });
  results.push({ viewport: "1000x800", state });
  await page.close();
}

try {
  await verifyDesktop();
  await verifyMobile();
  await verifyExactBreakpoint();
  await verifyScale(
    { width: 1536, height: 960, deviceScaleFactor: 1 },
    { x: 16, y: 16, width: 1504, height: 928 },
    { x: -168, y: 16, width: 184, height: 928 },
  );
  await verifyScale(
    { width: 3072, height: 1920, deviceScaleFactor: 1 },
    { x: 34.1, y: 34.1, width: 3003.7, height: 1851.7 },
    { x: -358.4, y: 34.1, width: 392.5, height: 1851.7 },
  );
  console.log(JSON.stringify({ ok: true, results }, null, 2));
} finally {
  await browser.close();
}
