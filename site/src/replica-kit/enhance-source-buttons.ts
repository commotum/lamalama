const SCRAMBLE_CHARACTERS = "#####$*@(0%1>";
const POWER4_OUT = "cubic-bezier(.165, .84, .44, 1)";
const EXPO_OUT = "cubic-bezier(.16, 1, .3, 1)";

type VisualTarget = {
  opacity?: number;
  rotate?: number;
  scale?: number;
};

type StyleSnapshot = {
  element: HTMLElement;
  cssText: string;
};

const clamp = (value: number, minimum = 0, maximum = 1) =>
  Math.min(maximum, Math.max(minimum, value));

const power2Out = (value: number) => 1 - (1 - clamp(value)) ** 3;
const power3Out = (value: number) => 1 - (1 - clamp(value)) ** 4;

const randomizeText = (value: string) =>
  [...value]
    .map((character) => {
      if (character === " ") return "_";
      if (character === "[" || character === "]") return character;
      return SCRAMBLE_CHARACTERS[Math.floor(Math.random() * SCRAMBLE_CHARACTERS.length)];
    })
    .join("");

class MonoTextReveal {
  readonly wrapper: HTMLElement;
  readonly target: HTMLElement;
  readonly original: string;

  private readonly randomized: string;
  private readonly reducedMotion: boolean;
  private readonly showDurationBase: number;
  private readonly previousOriginalDataset: string | undefined;
  private readonly wrapperHadOpacityZero: boolean;
  private frame = 0;
  private shownCharacters = 0;
  private swappedCharacters = 0;

  constructor(wrapper: HTMLElement, reducedMotion: boolean, showDurationBase = 150) {
    const target = wrapper.querySelector<HTMLElement>(".js-animation-target");
    if (!target) throw new Error("A mono text reveal requires .js-animation-target");

    this.wrapper = wrapper;
    this.target = target;
    this.reducedMotion = reducedMotion;
    this.showDurationBase = showDurationBase;
    this.wrapperHadOpacityZero = wrapper.classList.contains("opacity-0");
    this.previousOriginalDataset = target.dataset.replicaMonoOriginal;
    this.original =
      this.previousOriginalDataset ??
      target.textContent ??
      wrapper.querySelector<HTMLElement>(".js-text-container:not(.js-animation-target)")
        ?.textContent ??
      "";
    this.randomized = randomizeText(this.original);
    target.dataset.replicaMonoOriginal = this.original;
    target.textContent = "";
  }

  private cancel() {
    if (this.frame) cancelAnimationFrame(this.frame);
    this.frame = 0;
  }

  private render() {
    const visibleLength = clamp(this.shownCharacters, 0, this.original.length);
    const originalLength = clamp(this.swappedCharacters, 0, visibleLength);
    const rendered = this.randomized.slice(0, visibleLength).split("");
    for (let index = 0; index < originalLength; index += 1) {
      rendered[index] = this.original[index];
    }
    this.target.textContent = rendered.join("");
  }

  show() {
    this.cancel();
    this.wrapper.classList.remove("opacity-0");
    if (this.reducedMotion || this.original.length === 0) {
      this.shownCharacters = this.original.length;
      this.swappedCharacters = this.original.length;
      this.target.textContent = this.original;
      return;
    }

    this.shownCharacters = 0;
    this.swappedCharacters = 0;
    this.target.textContent = "";
    const duration = this.showDurationBase + this.original.length * 5;
    const startedAt = performance.now();
    const renderFrame = (now: number) => {
      const elapsed = now - startedAt;
      this.shownCharacters = Math.floor(
        this.original.length * power2Out(elapsed / duration),
      );
      this.swappedCharacters = Math.floor(
        this.original.length * power2Out((elapsed - 200) / duration),
      );
      if (elapsed >= duration) this.shownCharacters = this.original.length;
      if (elapsed >= 200 + duration) this.swappedCharacters = this.original.length;
      this.render();

      if (elapsed < 200 + duration) {
        this.frame = requestAnimationFrame(renderFrame);
      } else {
        this.frame = 0;
        this.target.textContent = this.original;
      }
    };
    this.frame = requestAnimationFrame(renderFrame);
  }

  hide() {
    this.cancel();
    if (this.reducedMotion || this.shownCharacters === 0) {
      this.shownCharacters = 0;
      this.swappedCharacters = 0;
      this.target.textContent = "";
      return;
    }

    const startingShown = this.shownCharacters;
    const startingSwapped = this.swappedCharacters;
    // The live MonoTextReveal accepts a custom base only for reveal; hiding
    // always uses the shared 150ms base (including the faster contact card).
    const duration = 150 + startingShown * 5;
    const startedAt = performance.now();
    const renderFrame = (now: number) => {
      const elapsed = now - startedAt;
      this.swappedCharacters = Math.ceil(
        startingSwapped * (1 - power3Out(elapsed / duration)),
      );
      this.shownCharacters = Math.ceil(
        startingShown * (1 - power3Out((elapsed - 100) / duration)),
      );
      if (elapsed >= duration) this.swappedCharacters = 0;
      if (elapsed >= 100 + duration) this.shownCharacters = 0;
      this.render();

      if (elapsed < 100 + duration) {
        this.frame = requestAnimationFrame(renderFrame);
      } else {
        this.frame = 0;
        this.target.textContent = "";
      }
    };
    this.frame = requestAnimationFrame(renderFrame);
  }

  restore() {
    this.cancel();
    this.target.textContent = this.original;
    if (this.previousOriginalDataset === undefined) {
      delete this.target.dataset.replicaMonoOriginal;
    } else {
      this.target.dataset.replicaMonoOriginal = this.previousOriginalDataset;
    }
    if (this.wrapperHadOpacityZero) this.wrapper.classList.add("opacity-0");
    else this.wrapper.classList.remove("opacity-0");
  }
}

function createVisualAnimator(reducedMotion: boolean) {
  const animations = new Map<HTMLElement, Animation>();

  const animate = (
    element: HTMLElement | null,
    target: VisualTarget,
    duration: number,
    delay = 0,
    easing = POWER4_OUT,
  ) => {
    if (!element) return;
    const previous = animations.get(element);
    const computed = getComputedStyle(element);
    const currentOpacity = Number.parseFloat(computed.opacity) || 0;
    const computedScale = computed.scale;
    const currentScale =
      computedScale && computedScale !== "none"
        ? Number.parseFloat(computedScale)
        : Number.parseFloat(element.style.scale) || 1;
    const computedRotate = computed.rotate;
    const currentRotate =
      computedRotate && computedRotate !== "none"
        ? Number.parseFloat(computedRotate)
        : Number.parseFloat(element.style.rotate) || 0;
    element.style.opacity = String(currentOpacity);
    element.style.rotate = `${currentRotate}deg`;
    element.style.scale = String(currentScale);
    previous?.cancel();

    const finalOpacity = target.opacity ?? currentOpacity;
    const finalRotate = target.rotate ?? currentRotate;
    const finalScale = target.scale ?? currentScale;
    if (reducedMotion || duration === 0) {
      element.style.opacity = String(finalOpacity);
      element.style.rotate = `${finalRotate}deg`;
      element.style.scale = String(finalScale);
      return;
    }

    const motion = element.animate(
      [
        {
          opacity: currentOpacity,
          rotate: `${currentRotate}deg`,
          scale: String(currentScale),
        },
        {
          opacity: finalOpacity,
          rotate: `${finalRotate}deg`,
          scale: String(finalScale),
        },
      ],
      { duration, delay, easing, fill: "both" },
    );
    animations.set(element, motion);
    motion.addEventListener(
      "finish",
      () => {
        if (animations.get(element) !== motion) return;
        element.style.opacity = String(finalOpacity);
        element.style.rotate = `${finalRotate}deg`;
        element.style.scale = String(finalScale);
        animations.delete(element);
        motion.cancel();
      },
      { once: true },
    );
  };

  return {
    animate,
    destroy() {
      for (const motion of animations.values()) motion.cancel();
      animations.clear();
    },
  };
}

type SourceButtonController = {
  element: HTMLElement;
  enter: (force?: boolean) => void;
  destroy: () => void;
};

function createButtonController(
  element: HTMLElement,
  reducedMotion: boolean,
  animateVisual: ReturnType<typeof createVisualAnimator>["animate"],
): SourceButtonController | null {
  const primaryWrapper = element.querySelector<HTMLElement>(".js-text");
  const hoverWrapper = element.querySelector<HTMLElement>(".js-text-hover");
  const primaryReveal = primaryWrapper?.querySelector(".js-animation-target")
    ? new MonoTextReveal(primaryWrapper, reducedMotion)
    : null;
  const hoverReveal = hoverWrapper?.querySelector(".js-animation-target")
    ? new MonoTextReveal(hoverWrapper, reducedMotion)
    : null;
  if (!primaryReveal && !hoverReveal) return null;

  const backdrop = element.querySelector<HTMLElement>(".js-backdrop");
  const backdropHover = element.querySelector<HTMLElement>(".js-backdrop-hover");
  const arrow = element.querySelector<HTMLElement>(".js-arrow");
  const arrowHover = element.querySelector<HTMLElement>(".js-arrow-hover");
  const passedChildren = element.querySelector<HTMLElement>(
    ".js-inner .js-passed-children",
  );
  const passedChildrenHover = element.querySelector<HTMLElement>(
    ".js-hover-inner .js-passed-children",
  );
  const inverted = element.dataset.inverted === "true";
  const styleSnapshots: StyleSnapshot[] = [
    backdrop,
    backdropHover,
    arrow,
    arrowHover,
    passedChildren,
    passedChildrenHover,
  ]
    .filter((candidate): candidate is HTMLElement => Boolean(candidate))
    .map((candidate) => ({ element: candidate, cssText: candidate.style.cssText }));
  const previousAriaLabel = element.getAttribute("aria-label");
  const primaryAriaHidden = primaryWrapper?.getAttribute("aria-hidden") ?? null;
  const hoverAriaHidden = hoverWrapper?.getAttribute("aria-hidden") ?? null;

  if (!previousAriaLabel && primaryReveal?.original.trim()) {
    element.setAttribute("aria-label", primaryReveal.original.trim());
  }
  primaryWrapper?.setAttribute("aria-hidden", "true");
  hoverWrapper?.setAttribute("aria-hidden", "true");
  element.dataset.replicaButtonEnhanced = "true";
  if (backdrop) {
    backdrop.style.opacity = inverted ? "0" : "1";
    backdrop.style.scale = "1";
  }
  if (backdropHover) backdropHover.style.opacity = inverted ? "1" : "0";
  if (arrow) arrow.style.scale = "1";
  if (arrowHover) {
    // Captured Tailwind markup also applies `transform: scale(0)` through the
    // `scale-0` class. Neutralize that legacy transform so the individual CSS
    // scale animated below can actually reveal the inverted arrow layer.
    arrowHover.style.transform = "none";
    arrowHover.style.scale = "0";
  }
  if (passedChildren) passedChildren.style.opacity = "1";
  if (passedChildrenHover) passedChildrenHover.style.opacity = "0";

  let pointerInside = false;
  let focused = false;
  let active = false;
  let entered = false;

  const setActive = (nextActive: boolean) => {
    if (active === nextActive) return;
    active = nextActive;
    element.dataset.replicaButtonHover = String(active);
    if (active) {
      animateVisual(backdrop, { opacity: inverted ? 1 : 0, scale: 0.98 }, 250);
      animateVisual(backdropHover, { opacity: inverted ? 0 : 1 }, 350);
      animateVisual(arrowHover, { scale: 1 }, 450);
      animateVisual(arrow, { scale: 0 }, 450);
      if (passedChildrenHover) passedChildrenHover.style.opacity = "1";
      if (passedChildren) passedChildren.style.opacity = "0";
      if (hoverReveal) {
        hoverReveal.show();
        primaryReveal?.hide();
      }
      return;
    }

    animateVisual(backdrop, { opacity: inverted ? 0 : 1, scale: 1 }, 450, 200);
    animateVisual(backdropHover, { opacity: inverted ? 1 : 0 }, 450, 200);
    animateVisual(arrowHover, { scale: 0 }, 450);
    animateVisual(arrow, { scale: 1 }, 450);
    if (passedChildrenHover) passedChildrenHover.style.opacity = "0";
    if (passedChildren) passedChildren.style.opacity = "1";
    hoverReveal?.hide();
    primaryReveal?.show();
  };

  const updateActive = () => setActive(pointerInside || focused);
  const mouseEnter = () => {
    pointerInside = true;
    updateActive();
  };
  const mouseLeave = () => {
    pointerInside = false;
    updateActive();
  };
  const focus = () => {
    focused = true;
    updateActive();
  };
  const blur = () => {
    focused = false;
    updateActive();
  };
  // The production device helper suppresses mouse handlers only on touch
  // devices. Match that behavior instead of relying on Chromium's `hover`
  // media query, which reports `none` in otherwise mouse-driven headless runs.
  const hoverCapable = navigator.maxTouchPoints === 0;
  if (hoverCapable) {
    element.addEventListener("mouseenter", mouseEnter);
    element.addEventListener("mouseleave", mouseLeave);
  }
  element.addEventListener("focus", focus);
  element.addEventListener("blur", blur);

  return {
    element,
    enter(force = false) {
      if (entered && !force) return;
      entered = true;
      primaryReveal?.show();
    },
    destroy() {
      if (hoverCapable) {
        element.removeEventListener("mouseenter", mouseEnter);
        element.removeEventListener("mouseleave", mouseLeave);
      }
      element.removeEventListener("focus", focus);
      element.removeEventListener("blur", blur);
      primaryReveal?.restore();
      hoverReveal?.restore();
      for (const snapshot of styleSnapshots) snapshot.element.style.cssText = snapshot.cssText;
      delete element.dataset.replicaButtonEnhanced;
      delete element.dataset.replicaButtonHover;
      if (previousAriaLabel === null) element.removeAttribute("aria-label");
      else element.setAttribute("aria-label", previousAriaLabel);
      if (primaryWrapper) {
        if (primaryAriaHidden === null) primaryWrapper.removeAttribute("aria-hidden");
        else primaryWrapper.setAttribute("aria-hidden", primaryAriaHidden);
      }
      if (hoverWrapper) {
        if (hoverAriaHidden === null) hoverWrapper.removeAttribute("aria-hidden");
        else hoverWrapper.setAttribute("aria-hidden", hoverAriaHidden);
      }
    },
  };
}

function createIconButtonController(
  element: HTMLElement,
  animateVisual: ReturnType<typeof createVisualAnimator>["animate"],
): Cleanup {
  const icon = element.querySelector<HTMLElement>(".js-icon");
  const iconHover = element.querySelector<HTMLElement>(".js-icon-hover");
  const backdrop = element.querySelector<HTMLElement>(".js-backdrop");
  const backdropHover = element.querySelector<HTMLElement>(".js-backdrop-hover");
  const controlled = [icon, iconHover, backdrop, backdropHover]
    .filter((candidate): candidate is HTMLElement => Boolean(candidate))
    .map((candidate) => ({ element: candidate, cssText: candidate.style.cssText }));
  if (!icon || !iconHover || !backdrop || !backdropHover) return () => undefined;

  element.dataset.replicaIconButtonEnhanced = "true";
  icon.style.opacity = "1";
  iconHover.style.opacity = "0";
  backdrop.style.opacity = ".2";
  backdropHover.style.opacity = "0";
  let active = false;
  const setActive = (nextActive: boolean) => {
    if (active === nextActive) return;
    active = nextActive;
    animateVisual(icon, { opacity: active ? 0 : 1 }, 250, 0, EXPO_OUT);
    animateVisual(iconHover, { opacity: active ? 1 : 0 }, 250, 0, EXPO_OUT);
    animateVisual(backdrop, { opacity: active ? 0 : 0.2 }, 250, 0, EXPO_OUT);
    animateVisual(backdropHover, { opacity: active ? 1 : 0 }, 250, 0, EXPO_OUT);
  };
  const mouseEnter = () => setActive(true);
  const mouseLeave = () => setActive(false);
  const hoverCapable = navigator.maxTouchPoints === 0;
  if (hoverCapable && !element.hasAttribute("data-prevent-hover")) {
    element.addEventListener("mouseenter", mouseEnter);
    element.addEventListener("mouseleave", mouseLeave);
  }

  return () => {
    if (hoverCapable && !element.hasAttribute("data-prevent-hover")) {
      element.removeEventListener("mouseenter", mouseEnter);
      element.removeEventListener("mouseleave", mouseLeave);
    }
    for (const snapshot of controlled) snapshot.element.style.cssText = snapshot.cssText;
    delete element.dataset.replicaIconButtonEnhanced;
  };
}

function createContactCardController(
  element: HTMLElement,
  reducedMotion: boolean,
  animateVisual: ReturnType<typeof createVisualAnimator>["animate"],
): SourceButtonController | null {
  const primaryWrapper = element.querySelector<HTMLElement>(".js-contact-card-reveal");
  const hoverWrapper = element.querySelector<HTMLElement>(".js-contact-card-reveal-hover");
  if (
    !primaryWrapper?.querySelector(".js-animation-target") ||
    !hoverWrapper?.querySelector(".js-animation-target")
  ) {
    return null;
  }

  // The source contact-card controller uses a faster 50ms base duration for
  // both mono layers (all other shared button labels use 150ms).
  const primaryReveal = new MonoTextReveal(primaryWrapper, reducedMotion, 50);
  const hoverReveal = new MonoTextReveal(hoverWrapper, reducedMotion, 50);
  const backdrop = element.querySelector<HTMLElement>(".js-backdrop");
  const backdropStyle = backdrop?.style.cssText ?? "";
  const previousAriaLabel = element.getAttribute("aria-label");
  const primaryAriaHidden = primaryWrapper.getAttribute("aria-hidden");
  const hoverAriaHidden = hoverWrapper.getAttribute("aria-hidden");
  let active = false;
  let entered = false;

  element.dataset.replicaContactCardEnhanced = "true";
  if (!previousAriaLabel && primaryReveal.original.trim()) {
    element.setAttribute("aria-label", primaryReveal.original.trim());
  }
  primaryWrapper.setAttribute("aria-hidden", "true");
  hoverWrapper.setAttribute("aria-hidden", "true");
  if (backdrop) backdrop.style.opacity = "0";

  const setActive = (nextActive: boolean) => {
    if (active === nextActive) return;
    active = nextActive;
    element.dataset.replicaContactCardHover = String(active);
    animateVisual(backdrop, { opacity: active ? 1 : 0 }, 250);
    if (active) {
      hoverReveal.show();
    } else {
      hoverReveal.hide();
    }
  };
  const mouseEnter = () => setActive(true);
  const mouseLeave = () => setActive(false);
  const hoverCapable = navigator.maxTouchPoints === 0;
  if (hoverCapable) {
    element.addEventListener("mouseenter", mouseEnter);
    element.addEventListener("mouseleave", mouseLeave);
  }

  return {
    element,
    enter(force = false) {
      if (entered && !force) return;
      entered = true;
      primaryReveal.show();
    },
    destroy() {
      if (hoverCapable) {
        element.removeEventListener("mouseenter", mouseEnter);
        element.removeEventListener("mouseleave", mouseLeave);
      }
      primaryReveal.restore();
      hoverReveal.restore();
      if (backdrop) backdrop.style.cssText = backdropStyle;
      delete element.dataset.replicaContactCardEnhanced;
      delete element.dataset.replicaContactCardHover;
      if (previousAriaLabel === null) element.removeAttribute("aria-label");
      else element.setAttribute("aria-label", previousAriaLabel);
      if (primaryAriaHidden === null) primaryWrapper.removeAttribute("aria-hidden");
      else primaryWrapper.setAttribute("aria-hidden", primaryAriaHidden);
      if (hoverAriaHidden === null) hoverWrapper.removeAttribute("aria-hidden");
      else hoverWrapper.setAttribute("aria-hidden", hoverAriaHidden);
    },
  };
}

function createLabelButtonController(
  element: HTMLElement,
  reducedMotion: boolean,
  animateVisual: ReturnType<typeof createVisualAnimator>["animate"],
): SourceButtonController | null {
  const primaryWrapper = element.querySelector<HTMLElement>(".js-mono-text-reveal-text");
  const hoverWrapper = element.querySelector<HTMLElement>(".js-mono-text-reveal-hover");
  if (
    !primaryWrapper?.querySelector(".js-animation-target") ||
    !hoverWrapper?.querySelector(".js-animation-target")
  ) {
    return null;
  }

  const primaryReveal = new MonoTextReveal(primaryWrapper, reducedMotion);
  const hoverReveal = new MonoTextReveal(hoverWrapper, reducedMotion);
  const plus = element.querySelector<HTMLElement>(".js-plus");
  const plusStyle = plus?.style.cssText ?? "";
  const previousAriaLabel = element.getAttribute("aria-label");
  const primaryAriaHidden = primaryWrapper.getAttribute("aria-hidden");
  const hoverAriaHidden = hoverWrapper.getAttribute("aria-hidden");
  let pointerInside = false;
  let active = false;
  let entered = false;

  element.dataset.replicaLabelButtonEnhanced = "true";
  if (!previousAriaLabel && primaryReveal.original.trim()) {
    element.setAttribute("aria-label", primaryReveal.original.trim());
  }
  primaryWrapper.setAttribute("aria-hidden", "true");
  hoverWrapper.setAttribute("aria-hidden", "true");

  const setActive = (nextActive: boolean) => {
    if (active === nextActive) return;
    active = nextActive;
    element.dataset.replicaLabelButtonHover = String(active);
    if (active) {
      primaryReveal.hide();
      hoverReveal.show();
      animateVisual(plus, { opacity: 1, rotate: 90 }, 650, 0, EXPO_OUT);
    } else {
      hoverReveal.hide();
      primaryReveal.show();
      animateVisual(plus, { opacity: 1, rotate: 0 }, 650, 0, EXPO_OUT);
    }
  };
  const updateActive = () => setActive(pointerInside);
  const mouseEnter = () => {
    pointerInside = true;
    updateActive();
  };
  const mouseLeave = () => {
    pointerInside = false;
    updateActive();
  };
  const hoverCapable = navigator.maxTouchPoints === 0;
  if (hoverCapable) {
    element.addEventListener("mouseenter", mouseEnter);
    element.addEventListener("mouseleave", mouseLeave);
  }

  return {
    element,
    enter(force = false) {
      if (entered && !force) return;
      entered = true;
      primaryReveal.show();
      animateVisual(plus, { opacity: 1, rotate: 0 }, 650, 0, EXPO_OUT);
    },
    destroy() {
      if (hoverCapable) {
        element.removeEventListener("mouseenter", mouseEnter);
        element.removeEventListener("mouseleave", mouseLeave);
      }
      primaryReveal.restore();
      hoverReveal.restore();
      if (plus) plus.style.cssText = plusStyle;
      delete element.dataset.replicaLabelButtonEnhanced;
      delete element.dataset.replicaLabelButtonHover;
      if (previousAriaLabel === null) element.removeAttribute("aria-label");
      else element.setAttribute("aria-label", previousAriaLabel);
      if (primaryAriaHidden === null) primaryWrapper.removeAttribute("aria-hidden");
      else primaryWrapper.setAttribute("aria-hidden", primaryAriaHidden);
      if (hoverAriaHidden === null) hoverWrapper.removeAttribute("aria-hidden");
      else hoverWrapper.setAttribute("aria-hidden", hoverAriaHidden);
    },
  };
}

function createLanguageSwitchController(
  element: HTMLElement,
  reducedMotion: boolean,
  animateVisual: ReturnType<typeof createVisualAnimator>["animate"],
): SourceButtonController | null {
  // Captured footers use Dutch first. Match the Bottom Rail in both
  // visual order and keyboard order, keeping the active locale and URLs.
  const english = element.querySelector<HTMLElement>('[data-swup-morph="lang-switch-item-en"]');
  const dutch = element.querySelector<HTMLElement>('[data-swup-morph="lang-switch-item-nl"]');
  const toggle = element.querySelector<HTMLElement>(".js-lang-switch-toggle");
  if (english && dutch && toggle) {
    if (element.firstElementChild !== english) {
      element.prepend(english);
      element.append(dutch);
      english.querySelector(".js-second-label")?.classList.replace("js-second-label", "js-first-label");
      dutch.querySelector(".js-first-label")?.classList.replace("js-first-label", "js-second-label");
    }
    toggle.classList.toggle("justify-end", dutch.dataset.active === "true");
  }
  const firstWrapper = element.querySelector<HTMLElement>(".js-first-label");
  const secondWrapper = element.querySelector<HTMLElement>(".js-second-label");
  if (
    !firstWrapper?.querySelector(".js-animation-target") ||
    !secondWrapper?.querySelector(".js-animation-target")
  ) {
    return null;
  }

  const firstReveal = new MonoTextReveal(firstWrapper, reducedMotion);
  const secondReveal = new MonoTextReveal(secondWrapper, reducedMotion);
  const toggleStyle = toggle?.style.cssText ?? "";
  let entered = false;
  element.dataset.replicaLanguageSwitchEnhanced = "true";

  return {
    element,
    enter(force = false) {
      if (entered && !force) return;
      entered = true;
      firstReveal.show();
      secondReveal.show();
      animateVisual(toggle, { opacity: 1 }, 450, 0, EXPO_OUT);
    },
    destroy() {
      firstReveal.restore();
      secondReveal.restore();
      if (toggle) toggle.style.cssText = toggleStyle;
      delete element.dataset.replicaLanguageSwitchEnhanced;
    },
  };
}

type FilterController = {
  enter: () => void;
  destroy: () => void;
};

type Cleanup = () => void;

function queryIncludingRoot<T extends HTMLElement>(root: HTMLElement, selector: string) {
  const matches = [...root.querySelectorAll<T>(selector)];
  if (root.matches(selector)) matches.unshift(root as T);
  return matches;
}

function createFilterController(
  element: HTMLButtonElement,
  reducedMotion: boolean,
  animateVisual: ReturnType<typeof createVisualAnimator>["animate"],
): FilterController | null {
  const wrappers = [
    ...element.querySelectorAll<HTMLElement>(".js-mono-text-reveal"),
  ];
  if (wrappers.length < 2) return null;
  const reveals = wrappers.slice(0, 2).map((wrapper) => new MonoTextReveal(wrapper, reducedMotion));
  const wrapperAriaHidden = wrappers.slice(0, 2).map((wrapper) =>
    wrapper.getAttribute("aria-hidden"),
  );
  const activeItem = element.querySelector<HTMLElement>(".js-active-item");
  const activeItemStyle = activeItem?.style.cssText ?? "";
  let active = (element.dataset.replicaActive ?? element.dataset.active) === "true";
  let pointerInside = false;
  let entered = false;

  element.dataset.replicaFilterEnhanced = "true";
  for (const wrapper of wrappers.slice(0, 2)) wrapper.setAttribute("aria-hidden", "true");
  if (activeItem) activeItem.style.opacity = active ? "1" : "0";

  const shownIndex = () => (active ? 0 : 1);
  const hoverIndex = () => (active ? 1 : 0);
  const showResting = (animateBackdrop = true) => {
    const rest = shownIndex();
    const alternate = hoverIndex();
    if (animateBackdrop) animateVisual(activeItem, { opacity: active ? 1 : 0 }, 150);
    else if (activeItem) activeItem.style.opacity = active ? "1" : "0";
    reveals[alternate].hide();
    if (entered && reveals[rest].target.textContent === "") reveals[rest].show();
    element.dataset.replicaFilterHover = "false";
  };
  const showSelected = () => {
    animateVisual(activeItem, { opacity: active ? 0 : 1 }, 150);
    reveals[hoverIndex()].show();
    element.dataset.replicaFilterHover = "true";
  };
  const updateHover = () => {
    if (pointerInside) showSelected();
    else showResting();
  };
  const mouseEnter = () => {
    pointerInside = true;
    updateHover();
  };
  const mouseLeave = () => {
    pointerInside = false;
    updateHover();
  };
  const hoverCapable = navigator.maxTouchPoints === 0;
  if (hoverCapable) {
    element.addEventListener("mouseenter", mouseEnter);
    element.addEventListener("mouseleave", mouseLeave);
  }

  const activeObserver = new MutationObserver(() => {
    const nextActive = (element.dataset.replicaActive ?? element.dataset.active) === "true";
    if (nextActive === active) return;
    active = nextActive;
    // Production returns a clicked pill to its new selected resting state even
    // while the pointer remains over it. A subsequent leave/enter starts hover.
    pointerInside = false;
    showResting();
  });
  activeObserver.observe(element, {
    attributes: true,
    attributeFilter: ["data-replica-active", "data-active"],
  });

  return {
    enter() {
      if (entered) return;
      entered = true;
      showResting(false);
    },
    destroy() {
      activeObserver.disconnect();
      if (hoverCapable) {
        element.removeEventListener("mouseenter", mouseEnter);
        element.removeEventListener("mouseleave", mouseLeave);
      }
      for (const reveal of reveals) reveal.restore();
      for (const [index, wrapper] of wrappers.slice(0, 2).entries()) {
        const previous = wrapperAriaHidden[index];
        if (previous === null) wrapper.removeAttribute("aria-hidden");
        else wrapper.setAttribute("aria-hidden", previous);
      }
      if (activeItem) activeItem.style.cssText = activeItemStyle;
      delete element.dataset.replicaFilterEnhanced;
      delete element.dataset.replicaFilterHover;
    },
  };
}

function enhanceMobileAwards(root: HTMLElement, reducedMotion: boolean): Cleanup {
  const button = root.querySelector<HTMLButtonElement>(".js-mobile-toggle-button");
  const content = root.querySelector<HTMLElement>(".js-mobile-awards-content");
  if (!button || !content) return () => undefined;

  const previousAriaExpanded = button.getAttribute("aria-expanded");
  const previousContentStyle = content.style.cssText;
  const previousOpenState = content.dataset.replicaOpen;
  const toggles = [
    ...button.querySelectorAll<HTMLElement>(".js-plus, .js-minus"),
  ].map((element) => ({ element, wasHidden: element.classList.contains("hidden") }));
  let open = content.getBoundingClientRect().height > 1;
  let heightMotion: Animation | null = null;

  const setToggleGlyphs = () => {
    for (const plus of button.querySelectorAll<HTMLElement>(".js-plus")) {
      plus.classList.toggle("hidden", open);
    }
    for (const minus of button.querySelectorAll<HTMLElement>(".js-minus")) {
      minus.classList.toggle("hidden", !open);
    }
  };

  const setOpen = (nextOpen: boolean) => {
    if (open === nextOpen) return;
    const from = content.getBoundingClientRect().height;
    heightMotion?.cancel();
    open = nextOpen;
    setToggleGlyphs();
    button.setAttribute("aria-expanded", String(open));
    content.dataset.replicaOpen = String(open);
    content.style.height = `${from}px`;
    const to = open ? content.scrollHeight : 0;

    if (reducedMotion) {
      content.style.height = open ? "auto" : "0px";
      return;
    }

    heightMotion = content.animate(
      [{ height: `${from}px` }, { height: `${to}px` }],
      {
        duration: open ? 1_250 : 850,
        easing: open ? EXPO_OUT : POWER4_OUT,
        fill: "both",
      },
    );
    const currentMotion = heightMotion;
    currentMotion.addEventListener(
      "finish",
      () => {
        if (heightMotion !== currentMotion) return;
        content.style.height = open ? "auto" : "0px";
        heightMotion = null;
        currentMotion.cancel();
        content
          .closest<HTMLElement>(".ll-scroller")
          ?.dispatchEvent(new Event("scroll"));
      },
      { once: true },
    );
  };

  button.setAttribute("aria-expanded", String(open));
  setToggleGlyphs();
  const click = (event: MouseEvent) => {
    event.preventDefault();
    setOpen(!open);
  };
  button.addEventListener("click", click);

  return () => {
    button.removeEventListener("click", click);
    heightMotion?.cancel();
    content.style.cssText = previousContentStyle;
    if (previousOpenState === undefined) delete content.dataset.replicaOpen;
    else content.dataset.replicaOpen = previousOpenState;
    if (previousAriaExpanded === null) button.removeAttribute("aria-expanded");
    else button.setAttribute("aria-expanded", previousAriaExpanded);
    for (const toggle of toggles) toggle.element.classList.toggle("hidden", toggle.wasHidden);
  };
}

function enhanceStickyPreviewButtons(
  root: HTMLElement,
  reducedMotion: boolean,
): Cleanup {
  const motions = new Map<HTMLElement, Animation>();
  const snapshots = new Map<HTMLElement, string>();
  const listeners: Array<{
    element: HTMLElement;
    enter: () => void;
    leave: () => void;
  }> = [];
  const hoverCapable = navigator.maxTouchPoints === 0;
  if (!hoverCapable) return () => undefined;

  const animateTransform = (
    element: HTMLElement,
    transform: string,
    easing: string,
  ) => {
    if (!snapshots.has(element)) snapshots.set(element, element.style.cssText);
    const currentTransform = getComputedStyle(element).transform;
    motions.get(element)?.cancel();
    if (reducedMotion) {
      element.style.transform = transform;
      return;
    }
    const motion = element.animate(
      [
        { transform: currentTransform === "none" ? "none" : currentTransform },
        { transform },
      ],
      { duration: 650, easing, fill: "both" },
    );
    motions.set(element, motion);
    motion.addEventListener(
      "finish",
      () => {
        if (motions.get(element) !== motion) return;
        element.style.transform = transform;
        motions.delete(element);
        motion.cancel();
      },
      { once: true },
    );
  };

  for (const button of root.querySelectorAll<HTMLElement>(
    ".js-open-pitchdeck-sticky",
  )) {
    const images = [...button.querySelectorAll<HTMLElement>(".js-image")];
    if (images.length === 0) continue;
    const lastImage =
      button.querySelector<HTMLElement>(".js-last-image") ?? images.at(-1) ?? null;
    const enter = () => {
      for (const [index, image] of images.entries()) {
        if (image === lastImage) animateTransform(image, "scale(1.06)", EXPO_OUT);
        else {
          const depth = images.length - index - 1;
          animateTransform(
            image,
            `translateY(${-4 * depth}px) scale(${1 - 0.1 * depth})`,
            EXPO_OUT,
          );
        }
      }
    };
    const leave = () => {
      for (const [index, image] of images.entries()) {
        if (image === lastImage) animateTransform(image, "scale(1)", EXPO_OUT);
        else {
          const depth = images.length - index - 1;
          animateTransform(image, `translateY(0) scale(${1 - 0.05 * depth})`, EXPO_OUT);
        }
      }
    };
    button.addEventListener("mouseenter", enter);
    button.addEventListener("mouseleave", leave);
    listeners.push({ element: button, enter, leave });
  }

  for (const button of root.querySelectorAll<HTMLElement>(".js-toggle-showreel")) {
    const preview = button.querySelector<HTMLElement>(".js-showreel-preview");
    if (!preview) continue;
    const enter = () => animateTransform(preview, "scale(1.04)", POWER4_OUT);
    const leave = () => animateTransform(preview, "scale(1)", POWER4_OUT);
    button.addEventListener("mouseenter", enter);
    button.addEventListener("mouseleave", leave);
    listeners.push({ element: button, enter, leave });
  }

  return () => {
    for (const listener of listeners) {
      listener.element.removeEventListener("mouseenter", listener.enter);
      listener.element.removeEventListener("mouseleave", listener.leave);
    }
    for (const motion of motions.values()) motion.cancel();
    for (const [element, cssText] of snapshots) element.style.cssText = cssText;
    motions.clear();
  };
}

function enhanceContactPreview(root: HTMLElement): Cleanup {
  const openButtons = [
    ...root.querySelectorAll<HTMLButtonElement>(
      ".js-mobile-video-room-button, .js-video-room-toggle-button",
    ),
  ];
  const closeButton = root.querySelector<HTMLButtonElement>(
    ".js-revert-to-contact-button",
  );
  const backdropVideo = root.querySelector<HTMLVideoElement>(
    ".js-page-backdrop video, .js-video-room-backdrop-video-item",
  );
  const pageBackdrop = root.querySelector<HTMLElement>(".js-page-backdrop");
  const revertContainer = root.querySelector<HTMLElement>(
    ".js-contact-revert-container",
  );
  const contactContainer = root.querySelector<HTMLElement>(
    '.ll-section--contact > .ll-container[data-component="blocks/backdrop_theme"]',
  );
  if (openButtons.length === 0 || !closeButton || !backdropVideo) {
    return () => undefined;
  }

  const previousPressed = openButtons.map((button) => button.getAttribute("aria-pressed"));
  const styledElements = [
    pageBackdrop,
    revertContainer,
    ...(
      contactContainer
        ? [...contactContainer.children].filter(
            (child): child is HTMLElement =>
              child instanceof HTMLElement &&
              !child.classList.contains("js-video-room-backdrop-video-item"),
          )
        : []
    ),
  ]
    .filter((element): element is HTMLElement => Boolean(element))
    .map((element) => ({ element, cssText: element.style.cssText }));
  const contactChildren = styledElements
    .map(({ element }) => element)
    .filter((element) => element !== pageBackdrop && element !== revertContainer);
  const wasPaused = backdropVideo.paused;
  let active = false;
  const setActive = (nextActive: boolean) => {
    active = nextActive;
    root.classList.toggle("is-replica-contact-preview", active);
    for (const button of openButtons) button.setAttribute("aria-pressed", String(active));
    if (pageBackdrop) pageBackdrop.style.setProperty("opacity", active ? "1" : "0", "important");
    if (revertContainer) {
      revertContainer.style.setProperty("opacity", active ? "1" : "0", "important");
      revertContainer.style.setProperty(
        "pointer-events",
        active ? "auto" : "none",
        "important",
      );
      revertContainer.style.zIndex = active ? "2" : "";
    }
    for (const child of contactChildren) {
      child.style.setProperty("opacity", active ? "0" : "1", "important");
      child.style.setProperty(
        "pointer-events",
        active ? "none" : "auto",
        "important",
      );
    }
    if (active) {
      backdropVideo.muted = true;
      void backdropVideo.play().catch(() => undefined);
    } else if (wasPaused) {
      backdropVideo.pause();
    }
    root
      .querySelector<HTMLElement>(".ll-scroller")
      ?.dispatchEvent(new Event("scroll"));
  };
  const open = (event: MouseEvent) => {
    event.preventDefault();
    setActive(true);
  };
  const close = (event: MouseEvent) => {
    event.preventDefault();
    setActive(false);
  };
  for (const button of openButtons) button.addEventListener("click", open);
  closeButton.addEventListener("click", close);

  return () => {
    for (const button of openButtons) button.removeEventListener("click", open);
    closeButton.removeEventListener("click", close);
    root.classList.remove("is-replica-contact-preview");
    for (const snapshot of styledElements) {
      snapshot.element.style.cssText = snapshot.cssText;
    }
    for (const [index, button] of openButtons.entries()) {
      const previous = previousPressed[index];
      if (previous === null) button.removeAttribute("aria-pressed");
      else button.setAttribute("aria-pressed", previous);
    }
    if (wasPaused) backdropVideo.pause();
  };
}

/**
 * Recreates the source site's shared button and Work-filter controllers for a
 * captured page or a portable replica fragment.
 */
export function enhanceSourceButtons(
  root: HTMLElement,
  options: { manualEntry?: boolean } = {},
) {
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const visualAnimator = createVisualAnimator(reducedMotion);
  const pageControlCleanups = [
    enhanceMobileAwards(root, reducedMotion),
    enhanceStickyPreviewButtons(root, reducedMotion),
    enhanceContactPreview(root),
  ];
  const iconButtonCleanups = queryIncludingRoot<HTMLElement>(
    root,
    '[data-replica-icon-button], [data-component="parts/buttons/icon"]',
  ).map((element) => createIconButtonController(element, visualAnimator.animate));
  const buttonElements = queryIncludingRoot<HTMLElement>(
    root,
    '[data-component="parts/buttons/button"], .ll-part--buttons-button',
  );
  const buttonControllers = buttonElements
    .map((element) =>
      createButtonController(element, reducedMotion, visualAnimator.animate),
    )
    .filter((controller): controller is SourceButtonController => Boolean(controller));
  const contactCardControllers = queryIncludingRoot<HTMLElement>(
    root,
    '[data-component="blocks/contact_card"]',
  )
    .map((element) =>
      createContactCardController(element, reducedMotion, visualAnimator.animate),
    )
    .filter((controller): controller is SourceButtonController => Boolean(controller));
  const labelButtonControllers = queryIncludingRoot<HTMLElement>(
    root,
    ".ll-part--buttons-label",
  )
    .map((element) =>
      createLabelButtonController(element, reducedMotion, visualAnimator.animate),
    )
    .filter((controller): controller is SourceButtonController => Boolean(controller));
  const languageSwitchControllers = queryIncludingRoot<HTMLElement>(
    root,
    '[data-component="parts/lang_switch"], .ll-part--lang-switch',
  )
    .map((element) =>
      createLanguageSwitchController(element, reducedMotion, visualAnimator.animate),
    )
    .filter((controller): controller is SourceButtonController => Boolean(controller));
  const entryControllers = [
    ...buttonControllers,
    ...contactCardControllers,
    ...labelButtonControllers,
    ...languageSwitchControllers,
  ];
  const filterControllers = queryIncludingRoot<HTMLButtonElement>(
    root,
    ".js-work-categories .js-tag-item",
  )
    .map((element) =>
      createFilterController(element, reducedMotion, visualAnimator.animate),
    )
    .filter((controller): controller is FilterController => Boolean(controller));

  const enterWithin = (scope: HTMLElement, force = true) => {
    for (const controller of entryControllers) {
      if (controller.element === scope || scope.contains(controller.element)) {
        controller.enter(force);
        observer?.unobserve(controller.element);
      }
    }
  };

  const scroller = root.querySelector<HTMLElement>(".ll-scroller") ?? root;
  let observer: IntersectionObserver | null = null;
  let startFrame = 0;
  let active = true;

  const start = () => {
    if (!active) return;
    for (const controller of filterControllers) controller.enter();
    if (reducedMotion || typeof IntersectionObserver === "undefined") {
      for (const controller of entryControllers) controller.enter();
      return;
    }

    observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (!entry.isIntersecting && entry.intersectionRatio <= 0) continue;
          const controller = entryControllers.find(
            (candidate) => candidate.element === entry.target,
          );
          controller?.enter();
          observer?.unobserve(entry.target);
        }
      },
      { root: scroller === root ? null : scroller, rootMargin: "0px", threshold: 0 },
    );

    const viewport =
      scroller === root
        ? { top: 0, bottom: window.innerHeight }
        : scroller.getBoundingClientRect();
    for (const controller of entryControllers) {
      const rect = controller.element.getBoundingClientRect();
      if (
        controller.element.getClientRects().length > 0 &&
        rect.bottom >= viewport.top &&
        rect.top <= viewport.bottom
      ) {
        controller.enter();
      } else {
        observer.observe(controller.element);
      }
    }
  };

  const waitForLoader = () => {
    const loader = root.closest(".replica-shell")?.querySelector(".replica-loader");
    if (loader?.isConnected) {
      startFrame = requestAnimationFrame(waitForLoader);
      return;
    }
    startFrame = 0;
    start();
  };
  if (options.manualEntry) {
    for (const controller of filterControllers) controller.enter();
  } else {
    startFrame = requestAnimationFrame(waitForLoader);
  }

  const cleanup = () => {
    active = false;
    if (startFrame) cancelAnimationFrame(startFrame);
    observer?.disconnect();
    for (const controller of entryControllers) controller.destroy();
    for (const controller of filterControllers) controller.destroy();
    for (const cleanup of pageControlCleanups) cleanup();
    for (const cleanup of iconButtonCleanups) cleanup();
    visualAnimator.destroy();
  };
  cleanup.enterWithin = enterWithin;
  return cleanup;
}
