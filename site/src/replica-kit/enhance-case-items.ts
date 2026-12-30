export type CaseItemsEnhancerOptions = {
  desktopMinWidth?: number;
  onLayoutChange?: () => void;
};

const EXPO_EASE_OUT = "cubic-bezier(0.16, 1, 0.3, 1)";
const POWER4_EASE_OUT = "cubic-bezier(0.165, 0.84, 0.44, 1)";
const SCRAMBLE_CHARACTERS = "#####$*@(0%1>";

function animationFinished(animation: Animation): Promise<void> {
  return animation.finished.then(
    () => undefined,
    () => undefined,
  );
}

function setToggleState(
  plus: HTMLElement[],
  minus: HTMLElement[],
  open: boolean,
) {
  for (const element of plus) element.classList.toggle("hidden", open);
  for (const element of minus) element.classList.toggle("hidden", !open);
}

function animateFlip(
  element: HTMLElement,
  first: DOMRect,
  duration: number,
  delay: number,
  animations: Set<Animation>,
  flipAnimations: WeakMap<HTMLElement, Animation>,
): Promise<void> | null {
  const last = element.getBoundingClientRect();
  if (
    first.width <= 0 ||
    first.height <= 0 ||
    last.width <= 0 ||
    last.height <= 0
  ) {
    return null;
  }

  const translateX = first.left - last.left;
  const translateY = first.top - last.top;
  const scaleX = first.width / last.width;
  const scaleY = first.height / last.height;
  element.style.transformOrigin = "0 0";
  element.style.willChange = "transform";
  const animation = element.animate(
    [
      {
        transform: `translate(${translateX}px, ${translateY}px) scale(${scaleX}, ${scaleY})`,
      },
      { transform: "translate(0, 0) scale(1, 1)" },
    ],
    {
      duration,
      delay,
      easing: EXPO_EASE_OUT,
      fill: "both",
    },
  );
  animations.add(animation);
  flipAnimations.set(element, animation);
  const finished = animationFinished(animation);
  void finished.finally(() => {
    animation.cancel();
    animations.delete(animation);
    if (flipAnimations.get(element) === animation) {
      flipAnimations.delete(element);
      element.style.removeProperty("transform-origin");
      element.style.removeProperty("will-change");
    }
  });
  return finished;
}

function animateHeight(
  element: HTMLElement,
  from: number,
  to: number,
  duration: number,
  easing: string,
  animations: Set<Animation>,
): Promise<void> {
  element.style.height = `${to}px`;
  const animation = element.animate(
    [{ height: `${from}px` }, { height: `${to}px` }],
    {
      duration,
      easing,
      fill: "both",
    },
  );
  animations.add(animation);
  const finished = animationFinished(animation);
  void finished.finally(() => {
    animation.cancel();
    animations.delete(animation);
  });
  return finished;
}

function animateOpacity(
  elements: HTMLElement[],
  opacity: number,
  duration: number,
  animations: Set<Animation>,
): Promise<void>[] {
  const motions: Promise<void>[] = [];
  for (const element of elements) {
    const from = Number.parseFloat(getComputedStyle(element).opacity) || 0;
    element.style.opacity = String(opacity);
    element.style.pointerEvents = opacity > 0 ? "auto" : "none";
    const animation = element.animate(
      [{ opacity: from }, { opacity }],
      {
        duration,
        easing: POWER4_EASE_OUT,
        fill: "both",
      },
    );
    animations.add(animation);
    const finished = animationFinished(animation);
    motions.push(finished);
    void finished.finally(() => {
      animation.cancel();
      animations.delete(animation);
    });
  }
  return motions;
}

export function enhanceCaseItems(
  root: ParentNode,
  {
    desktopMinWidth = 1000,
    onLayoutChange,
  }: CaseItemsEnhancerOptions = {},
) {
  const disposals: Array<() => void> = [];
  const prefersReducedMotion = window.matchMedia(
    "(prefers-reduced-motion: reduce)",
  ).matches;
  const hasTouch = navigator.maxTouchPoints > 0;

  for (const item of root.querySelectorAll<HTMLElement>(".js-case-item")) {
    const content = item.querySelector<HTMLElement>(":scope > .js-content");
    const slider = content?.querySelector<HTMLElement>(".js-content-slider");
    const sliderInner = slider?.querySelector<HTMLElement>(
      ".js-content-slider-inner",
    );
    const description = item.querySelector<HTMLElement>(".js-description");
    const highlighted = [
      ...item.querySelectorAll<HTMLElement>(
        ".js-highlighted-images .js-highlighted-image-container",
      ),
    ];
    const slideTargets = [
      ...item.querySelectorAll<HTMLElement>(
        ".js-content-slider .js-content-image-container",
      ),
    ];
    const mediaItems = [
      ...item.querySelectorAll<HTMLElement>(
        ".js-highlighted-images .js-image-item",
      ),
    ];
    if (!content || !slider || !sliderInner || mediaItems.length === 0) continue;

    const buttons = [
      ...item.querySelectorAll<HTMLElement>(".js-zoom-button"),
    ];
    const plus = [...item.querySelectorAll<HTMLElement>(".js-plus")];
    const minus = [...item.querySelectorAll<HTMLElement>(".js-minus")];
    const plusGaps = [
      ...item.querySelectorAll<HTMLElement>(".js-plus-gap"),
    ];
    const viewHovers = [
      ...item.querySelectorAll<HTMLElement>(".js-view-hover"),
    ];
    const expandedImages = [
      ...item.querySelectorAll<HTMLImageElement>("img.js-image-inner"),
    ];
    const styleSnapshots = new Map<HTMLElement, string | null>(
      [...new Set([
        ...buttons,
        ...mediaItems,
        ...plusGaps,
        content,
        slider,
        ...(description ? [description] : []),
      ])].map((element) => [element, element.getAttribute("style")]),
    );
    const mediaPositions = mediaItems.map((media) => ({
      media,
      parent: media.parentNode,
      nextSibling: media.nextSibling,
    }));
    const originalItemClasses = new Map(
      ["is-replica-case-ready", "is-replica-case-open", "is-replica-case-mobile"].map(
        (className) => [className, item.classList.contains(className)],
      ),
    );
    const originalItemState = item.getAttribute("data-replica-case-state");
    const originalAriaExpanded = item.getAttribute("aria-expanded");
    const originalContentAriaHidden = content.getAttribute("aria-hidden");
    const originalDescriptionAriaHidden =
      description?.getAttribute("aria-hidden") ?? null;
    const originalSliderRole = slider.getAttribute("role");
    const originalSliderAriaLabel = slider.getAttribute("aria-label");
    const originalDraggingClass = slider.classList.contains("is-replica-dragging");
    const originalSliderScrollLeft = slider.scrollLeft;
    const originalImageSizes = new Map(
      expandedImages.map((image) => [image, image.getAttribute("sizes")]),
    );
    const originalToggleClasses = new Map(
      [...plus, ...minus].map((element) => [element, element.classList.contains("hidden")]),
    );
    const originalButtonAccessibility = new Map(
      buttons.map((button) => [
        button,
        {
          ariaHidden: button.getAttribute("aria-hidden"),
          tabIndex: button.getAttribute("tabindex"),
        },
      ]),
    );
    const animations = new Set<Animation>();
    const flipAnimations = new WeakMap<HTMLElement, Animation>();
    const plusGapAnimations = new WeakMap<HTMLElement, Animation>();
    const rootFontSize =
      Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    const sourceOpenHeight = rootFontSize * 28.5;
    const sourceClosedDescriptionHeight = rootFontSize * 7.5;
    let isOpen = false;
    let desktopOpen = false;
    let mode: "desktop" | "mobile" | null = null;
    let motionToken = 0;
    let hovering = false;
    let upgradedHighResImages = false;
    const hoverLabels = viewHovers.flatMap((wrapper) => {
      const target = wrapper.querySelector<HTMLElement>(":scope > .js-animation-target");
      if (!target) return [];
      const original = target.innerHTML;
      const randomized = [...original]
        .map((character) => {
          if (character === " ") return "_";
          if (character === "[" || character === "]") return character;
          return SCRAMBLE_CHARACTERS[
            Math.floor(Math.random() * SCRAMBLE_CHARACTERS.length)
          ];
        })
        .join("");
      target.innerHTML = "";
      return [{ target, original, randomized, shown: 0, swapped: 0, frame: 0, token: 0 }];
    });

    const setPlusGap = (width: number, animate = true) => {
      for (const element of plusGaps) {
        const from = Number.parseFloat(getComputedStyle(element).width) || 0;
        const previous = plusGapAnimations.get(element);
        if (previous) {
          previous.cancel();
          plusGapAnimations.delete(element);
        }
        element.style.width = `${width}px`;
        if (!animate || prefersReducedMotion || Math.abs(from - width) < 0.01) {
          continue;
        }
        const animation = element.animate(
          [{ width: `${from}px` }, { width: `${width}px` }],
          {
            duration: 450,
            easing: POWER4_EASE_OUT,
            fill: "both",
          },
        );
        plusGapAnimations.set(element, animation);
        const finished = animationFinished(animation);
        void finished.finally(() => {
          animation.cancel();
          if (plusGapAnimations.get(element) === animation) {
            plusGapAnimations.delete(element);
          }
        });
      }
    };

    const cancelHoverLabel = (label: (typeof hoverLabels)[number]) => {
      label.token += 1;
      if (label.frame) cancelAnimationFrame(label.frame);
      label.frame = 0;
    };

    const showHoverLabels = () => {
      for (const label of hoverLabels) {
        cancelHoverLabel(label);
        if (prefersReducedMotion) {
          label.target.innerHTML = label.original;
          label.shown = label.original.length;
          label.swapped = label.original.length;
          continue;
        }
        const token = label.token;
        const length = label.original.length;
        const duration = 50 + length * 5;
        const started = performance.now();
        label.shown = 0;
        label.swapped = 0;
        label.target.innerHTML = "";
        const update = (now: number) => {
          if (token !== label.token) return;
          const elapsed = now - started;
          const easePower2Out = (progress: number) => 1 - (1 - progress) ** 3;
          const shownProgress = Math.max(0, Math.min(1, elapsed / duration));
          const swappedProgress = Math.max(
            0,
            Math.min(1, (elapsed - 200) / duration),
          );
          label.shown = Math.min(
            length,
            Math.floor(length * easePower2Out(shownProgress)),
          );
          label.swapped = Math.min(
            label.shown,
            Math.floor(length * easePower2Out(swappedProgress)),
          );
          const rendered = label.randomized.slice(0, label.shown).split("");
          for (let index = 0; index < label.swapped; index += 1) {
            rendered[index] = label.original[index];
          }
          label.target.innerHTML = rendered.join("");
          if (elapsed < 200 + duration) {
            label.frame = requestAnimationFrame(update);
          } else {
            label.target.innerHTML = label.original;
            label.shown = length;
            label.swapped = length;
            label.frame = 0;
          }
        };
        label.frame = requestAnimationFrame(update);
      }
    };

    const hideHoverLabels = () => {
      for (const label of hoverLabels) {
        cancelHoverLabel(label);
        if (prefersReducedMotion) {
          label.target.innerHTML = "";
          label.shown = 0;
          label.swapped = 0;
          continue;
        }
        const token = label.token;
        const initialShown = label.shown;
        const initialSwapped = label.swapped;
        const duration = 150 + initialShown * 5;
        const started = performance.now();
        const update = (now: number) => {
          if (token !== label.token) return;
          const elapsed = now - started;
          const easePower3Out = (progress: number) => 1 - (1 - progress) ** 4;
          const randomProgress = Math.max(0, Math.min(1, elapsed / duration));
          const hideProgress = Math.max(
            0,
            Math.min(1, (elapsed - 100) / duration),
          );
          label.swapped = Math.max(
            0,
            Math.ceil(initialSwapped * (1 - easePower3Out(randomProgress))),
          );
          label.shown = Math.max(
            0,
            Math.ceil(initialShown * (1 - easePower3Out(hideProgress))),
          );
          const rendered = label.randomized.slice(0, label.shown).split("");
          for (let index = 0; index < Math.min(label.swapped, label.shown); index += 1) {
            rendered[index] = label.original[index];
          }
          label.target.innerHTML = rendered.join("");
          if (elapsed < 100 + duration) {
            label.frame = requestAnimationFrame(update);
          } else {
            label.target.innerHTML = "";
            label.shown = 0;
            label.swapped = 0;
            label.frame = 0;
          }
        };
        label.frame = requestAnimationFrame(update);
      }
    };

    const descriptionText = description?.querySelector<HTMLElement>(".js-text-reveal");
    const descriptionOriginalMarkup = descriptionText?.innerHTML ?? "";
    const descriptionOriginalStyle = descriptionText?.getAttribute("style") ?? null;
    let descriptionLines = descriptionText
      ? [
          ...descriptionText.querySelectorAll<HTMLElement>(
            ":scope > .replica-text-reveal-line, :scope > .replica-case-description-line",
          ),
        ]
      : [];
    const ownsDescriptionSplit = Boolean(
      descriptionText && descriptionLines.length === 0,
    );
    const descriptionLineStyles = new Map(
      descriptionLines.map((line) => [line, line.getAttribute("style")]),
    );
    const descriptionAnimations = new Set<Animation>();

    const cancelDescriptionAnimations = () => {
      for (const animation of descriptionAnimations) {
        animation.cancel();
        animations.delete(animation);
      }
      descriptionAnimations.clear();
    };

    const getDescriptionSegments = () => {
      const template = document.createElement("template");
      template.innerHTML = descriptionOriginalMarkup;
      const segments: string[] = [];
      let current = "";
      let trailingBreakCount = 0;
      const visit = (node: Node) => {
        if (node.nodeType === Node.TEXT_NODE) {
          const text = node.textContent ?? "";
          current += text;
          if (/\S/u.test(text)) trailingBreakCount = 0;
          return;
        }
        if (node instanceof HTMLBRElement) {
          segments.push(current.replace(/\s+/gu, " ").trim());
          current = "";
          trailingBreakCount += 1;
          return;
        }
        for (const child of node.childNodes) visit(child);
      };
      for (const child of template.content.childNodes) visit(child);
      segments.push(current.replace(/\s+/gu, " ").trim());
      return { segments, trailingBreakCount };
    };

    const splitDescription = () => {
      if (
        !descriptionText ||
        !ownsDescriptionSplit ||
        window.innerWidth < desktopMinWidth ||
        descriptionText.getBoundingClientRect().width < 1
      ) {
        return false;
      }

      cancelDescriptionAnimations();
      descriptionText.innerHTML = descriptionOriginalMarkup;
      const { segments, trailingBreakCount } = getDescriptionSegments();
      if (segments.at(-1) === "" && trailingBreakCount >= 2) segments.pop();
      const segmentWords = segments.map((segment, index) => ({
        words: segment.match(/\S+/gu) ?? [],
        zeroHeightBreak:
          trailingBreakCount === 1 && index === segments.length - 1,
      }));
      if (!segmentWords.some(({ words }) => words.length > 0)) return false;

      const measurement = document.createDocumentFragment();
      const measurementSegments: Array<{
        words: string[];
        elements: HTMLElement[];
        zeroHeightBreak: boolean;
      }> = [];
      for (const { words, zeroHeightBreak } of segmentWords) {
        const block = document.createElement("div");
        const elements: HTMLElement[] = [];
        if (words.length === 0) {
          block.append(document.createElement("br"));
        } else {
          for (const [index, word] of words.entries()) {
            const span = document.createElement("span");
            span.textContent = word;
            elements.push(span);
            block.append(span);
            if (index < words.length - 1) block.append(" ");
          }
        }
        measurementSegments.push({ words, elements, zeroHeightBreak });
        measurement.append(block);
      }
      descriptionText.replaceChildren(measurement);

      const visualLines: Array<{
        words: string[] | null;
        zeroHeightBreak: boolean;
      }> = [];
      for (const { words, elements, zeroHeightBreak } of measurementSegments) {
        if (elements.length === 0) {
          visualLines.push({ words: null, zeroHeightBreak });
          continue;
        }
        let lineTop: number | null = null;
        for (const [index, element] of elements.entries()) {
          const top = element.getBoundingClientRect().top;
          if (lineTop === null || Math.abs(top - lineTop) > 1) {
            visualLines.push({ words: [], zeroHeightBreak: false });
            lineTop = top;
          }
          visualLines.at(-1)?.words?.push(words[index]);
        }
      }

      const fragment = document.createDocumentFragment();
      for (const { words, zeroHeightBreak } of visualLines) {
        const line = document.createElement("div");
        line.className = "replica-case-description-line";
        if (words === null) {
          line.dataset.br = "true";
          if (zeroHeightBreak) line.dataset.brZero = "true";
          line.append(document.createElement("br"));
        } else {
          line.textContent = words.join(" ");
        }
        fragment.append(line);
      }
      descriptionText.replaceChildren(fragment);
      descriptionLines = [
        ...descriptionText.querySelectorAll<HTMLElement>(
          ":scope > .replica-case-description-line",
        ),
      ];
      return true;
    };

    const setDescriptionState = (open: boolean) => {
      if (!descriptionText) return;
      descriptionText.style.opacity = open ? "1" : "0";
      for (const line of descriptionLines) {
        line.style.opacity = open ? "1" : "0";
        line.style.transform = open
          ? "translateY(0) scale(1)"
          : "translateY(80%) scale(.96)";
        line.style.clipPath = open
          ? "inset(-10% -10% -10% -10%)"
          : "inset(-10% -10% 110% -10%)";
      }
    };

    const applyDescriptionLayout = () => {
      if (!splitDescription()) return;
      setDescriptionState(isOpen && mode !== "mobile");
      if (description) {
        description.style.height = isOpen && mode !== "mobile"
          ? "auto"
          : `${sourceClosedDescriptionHeight}px`;
      }
      onLayoutChange?.();
    };

    const animateDescription = (open: boolean) => {
      if (!descriptionText || descriptionLines.length === 0) return [];
      if (prefersReducedMotion) {
        setDescriptionState(open);
        return [];
      }

      const parentWasHidden =
        Number.parseFloat(getComputedStyle(descriptionText).opacity) <= 0.01;
      descriptionText.style.opacity = "1";
      const lineCount = descriptionLines.length;
      const motions: Promise<void>[] = [];
      for (const [index, line] of descriptionLines.entries()) {
        const computed = getComputedStyle(line);
        const from = open && parentWasHidden
          ? {
              opacity: "0",
              transform: "translateY(80%) scale(.96)",
              clipPath: "inset(-10% -10% 110% -10%)",
            }
          : {
              opacity: computed.opacity,
              transform: computed.transform,
              clipPath: computed.clipPath,
            };
        const to = open
          ? {
              opacity: "1",
              transform: "translateY(0) scale(1)",
              clipPath: "inset(-10% -10% -10% -10%)",
            }
          : {
              opacity: computed.opacity,
              transform: "translateY(-80%) scale(.96)",
              clipPath: "inset(110% -10% -10% -10%)",
            };
        line.style.opacity = to.opacity;
        line.style.transform = to.transform;
        line.style.clipPath = to.clipPath;
        const delay = open && lineCount > 1
          ? 150 + (index * (135 + 30 * lineCount)) / (lineCount - 1)
          : open
            ? 150
            : 0;
        const animation = line.animate([from, to], {
          duration: open ? 850 : 650,
          delay,
          easing: EXPO_EASE_OUT,
          fill: "both",
        });
        animations.add(animation);
        descriptionAnimations.add(animation);
        const finished = animationFinished(animation);
        motions.push(finished);
        void finished.finally(() => {
          animation.cancel();
          animations.delete(animation);
          descriptionAnimations.delete(animation);
        });
      }
      return motions;
    };

    splitDescription();
    setDescriptionState(false);

    item.classList.add("is-replica-case-ready");
    item.dataset.replicaCaseState = "closed";
    item.setAttribute("aria-expanded", "false");

    const restoreAttribute = (
      element: Element,
      name: string,
      value: string | null,
    ) => {
      if (value === null) element.removeAttribute(name);
      else element.setAttribute(name, value);
    };

    const setContentAccessible = (open: boolean) => {
      if (open) restoreAttribute(content, "aria-hidden", originalContentAriaHidden);
      else content.setAttribute("aria-hidden", "true");
      if (description) {
        if (open) {
          restoreAttribute(
            description,
            "aria-hidden",
            originalDescriptionAriaHidden,
          );
        } else {
          description.setAttribute("aria-hidden", "true");
        }
      }
      for (const [button, attributes] of originalButtonAccessibility) {
        if (open) {
          restoreAttribute(button, "aria-hidden", attributes.ariaHidden);
          restoreAttribute(button, "tabindex", attributes.tabIndex);
        } else {
          button.setAttribute("aria-hidden", "true");
          button.setAttribute("tabindex", "-1");
        }
      }
    };

    const cancelMotion = () => {
      motionToken += 1;
      for (const animation of animations) {
        try {
          animation.commitStyles();
        } catch {
          // A detached or already-idle animation has no styles to preserve.
        }
        animation.cancel();
      }
      animations.clear();
    };

    const notifyDuringMotion = (token: number, duration: number) => {
      const started = performance.now();
      const update = (now: number) => {
        if (token !== motionToken) return;
        onLayoutChange?.();
        if (now - started < duration) requestAnimationFrame(update);
      };
      requestAnimationFrame(update);
    };

    const moveMedia = (
      destinations: HTMLElement[],
      duration: number,
      stagger: number,
      animate: boolean,
      firstRects = animate ? mediaItems.map((media) => media.getBoundingClientRect()) : [],
    ) => {
      const motions: Promise<void>[] = [];
      for (const [index, media] of mediaItems.entries()) {
        const destination = destinations[index];
        if (!destination) continue;
        media.style.removeProperty("transform");
        media.style.removeProperty("transform-origin");
        media.style.removeProperty("will-change");
        if (media.parentElement !== destination) destination.append(media);
      }
      if (!animate) return motions;
      for (const [index, media] of mediaItems.entries()) {
        if (!destinations[index]) continue;
        const motion = animateFlip(
          media,
          firstRects[index],
          duration,
          index * stagger,
          animations,
          flipAnimations,
        );
        if (motion) motions.push(motion);
      }
      return motions;
    };

    const getOpenDescriptionHeight = () => {
      if (!description) return sourceClosedDescriptionHeight;
      const previous = description.style.height;
      description.style.height = "auto";
      const height = description.getBoundingClientRect().height;
      if (previous) description.style.height = previous;
      else description.style.removeProperty("height");
      return Math.max(sourceClosedDescriptionHeight, height);
    };

    const upgradeHighResImages = () => {
      if (upgradedHighResImages) return;
      upgradedHighResImages = true;
      for (const image of expandedImages) {
        image.setAttribute("sizes", "(max-width: 1000px) 100vw, 38rem");
      }
    };

    const setMobileOpen = () => {
      cancelMotion();
      mode = "mobile";
      isOpen = true;
      item.classList.add("is-replica-case-open", "is-replica-case-mobile");
      item.dataset.replicaCaseState = "open";
      item.setAttribute("aria-expanded", "true");
      setContentAccessible(true);
      moveMedia(slideTargets, 0, 0, false);
      for (const button of buttons) {
        button.style.opacity = "1";
        button.style.pointerEvents = "auto";
      }
      slider.style.position = "relative";
      slider.style.removeProperty("overflow");
      content.style.height = "auto";
      description?.style.removeProperty("height");
      onLayoutChange?.();
    };

    const setDesktopOpen = () => {
      cancelMotion();
      mode = "desktop";
      isOpen = true;
      desktopOpen = true;
      item.classList.add("is-replica-case-open");
      item.classList.remove("is-replica-case-mobile");
      item.dataset.replicaCaseState = "open";
      item.setAttribute("aria-expanded", "true");
      setContentAccessible(true);
      moveMedia(slideTargets, 0, 0, false);
      for (const button of buttons) {
        button.style.opacity = "1";
        button.style.pointerEvents = "auto";
      }
      setToggleState(plus, minus, true);
      setPlusGap(0, false);
      if (hovering) hideHoverLabels();
      setDescriptionState(true);
      slider.style.position = "relative";
      slider.style.removeProperty("overflow");
      content.style.height = "auto";
      if (description) description.style.height = "auto";
      upgradeHighResImages();
      onLayoutChange?.();
    };

    const setDesktopClosed = (immediate = true) => {
      cancelMotion();
      mode = "desktop";
      isOpen = false;
      item.classList.remove("is-replica-case-open", "is-replica-case-mobile");
      item.dataset.replicaCaseState = "closed";
      item.setAttribute("aria-expanded", "false");
      setContentAccessible(false);
      moveMedia(highlighted, 0, 0, false);
      for (const button of buttons) {
        button.style.opacity = "0";
        button.style.pointerEvents = "none";
      }
      setToggleState(plus, minus, false);
      if (!hovering) setPlusGap(0, false);
      if (hovering) showHoverLabels();
      setDescriptionState(false);
      slider.style.position = "absolute";
      slider.style.removeProperty("overflow");
      content.style.height = "0px";
      if (description) description.style.height = `${sourceClosedDescriptionHeight}px`;
      if (!immediate) onLayoutChange?.();
    };

    const open = () => {
      if (isOpen || window.innerWidth < desktopMinWidth) return;
      cancelMotion();
      const token = motionToken;
      isOpen = true;
      desktopOpen = true;
      mode = "desktop";
      item.classList.add("is-replica-case-open");
      item.classList.remove("is-replica-case-mobile");
      item.dataset.replicaCaseState = "opening";
      item.setAttribute("aria-expanded", "true");
      setContentAccessible(true);
      setToggleState(plus, minus, true);
      setPlusGap(0);
      if (hovering) hideHoverLabels();

      const currentHeight = content.getBoundingClientRect().height;
      slider.style.position = "absolute";
      slider.style.overflow = "visible";
      const motionPromises = moveMedia(
        slideTargets,
        prefersReducedMotion ? 0 : 950,
        prefersReducedMotion ? 0 : 100,
        !prefersReducedMotion,
      );
      motionPromises.push(
        ...animateOpacity(buttons, 1, prefersReducedMotion ? 1 : 750, animations),
      );
      void Promise.all(animateDescription(true));
      if (description) {
        const descriptionHeight = description.getBoundingClientRect().height;
        const openDescriptionHeight = getOpenDescriptionHeight();
        motionPromises.push(
          animateHeight(
            description,
            descriptionHeight,
            openDescriptionHeight,
            prefersReducedMotion ? 1 : 1050,
            POWER4_EASE_OUT,
            animations,
          ),
        );
      }
      motionPromises.push(
        animateHeight(
          content,
          currentHeight,
          sourceOpenHeight,
          prefersReducedMotion ? 1 : 1050,
          POWER4_EASE_OUT,
          animations,
        ),
      );

      const duration = prefersReducedMotion
        ? 1
        : Math.max(1050, 950 + Math.max(0, mediaItems.length - 1) * 100);
      notifyDuringMotion(token, duration);
      void Promise.all(motionPromises).then(() => {
        if (token !== motionToken || !isOpen) return;
        slider.style.position = "relative";
        slider.style.removeProperty("overflow");
        content.style.height = "auto";
        description?.style.setProperty("height", "auto");
        item.dataset.replicaCaseState = "open";
        upgradeHighResImages();
        onLayoutChange?.();
      });
    };

    const close = () => {
      if (!isOpen || window.innerWidth < desktopMinWidth) return;
      cancelMotion();
      const token = motionToken;
      isOpen = false;
      desktopOpen = false;
      mode = "desktop";
      const currentHeight = content.getBoundingClientRect().height;
      const mediaFirstRects = mediaItems.map((media) => media.getBoundingClientRect());
      content.style.height = `${currentHeight}px`;
      slider.style.position = "absolute";
      slider.style.overflow = "visible";
      item.classList.remove("is-replica-case-open", "is-replica-case-mobile");
      item.dataset.replicaCaseState = "closing";
      item.setAttribute("aria-expanded", "false");
      setContentAccessible(false);
      setToggleState(plus, minus, false);
      setPlusGap(hovering ? 6 : 0);
      if (hovering) showHoverLabels();

      const motionPromises = moveMedia(
        highlighted,
        prefersReducedMotion ? 0 : 750,
        prefersReducedMotion ? 0 : 80,
        !prefersReducedMotion,
        mediaFirstRects,
      );
      motionPromises.push(
        ...animateOpacity(buttons, 0, prefersReducedMotion ? 1 : 750, animations),
      );
      const descriptionMotions = animateDescription(false);
      void Promise.all(descriptionMotions).then(() => {
        if (token === motionToken && !isOpen && descriptionText) {
          descriptionText.style.opacity = "0";
        }
      });
      if (description) {
        motionPromises.push(
          animateHeight(
            description,
            description.getBoundingClientRect().height,
            sourceClosedDescriptionHeight,
            prefersReducedMotion ? 1 : 950,
            EXPO_EASE_OUT,
            animations,
          ),
        );
      }
      motionPromises.push(
        animateHeight(
          content,
          currentHeight,
          0,
          prefersReducedMotion ? 1 : 950,
          EXPO_EASE_OUT,
          animations,
        ),
      );

      const duration = prefersReducedMotion
        ? 1
        : Math.max(950, 750 + Math.max(0, mediaItems.length - 1) * 80);
      notifyDuringMotion(token, duration);
      void Promise.all(motionPromises).then(() => {
        if (token !== motionToken || isOpen) return;
        content.style.height = "0px";
        slider.style.removeProperty("overflow");
        item.dataset.replicaCaseState = "closed";
        onLayoutChange?.();
      });
    };

    const handleClick = (event: MouseEvent) => {
      const target = event.target instanceof Element ? event.target : null;
      if (
        !target ||
        target.closest("a") ||
        target.closest(".js-content-slider-inner") ||
        window.innerWidth < desktopMinWidth
      ) {
        return;
      }
      if (isOpen) close();
      else open();
    };
    item.addEventListener("click", handleClick);

    const handleMouseEnter = () => {
      hovering = true;
      if (!isOpen) {
        setPlusGap(6);
        showHoverLabels();
      }
    };
    const handleMouseLeave = () => {
      hovering = false;
      if (!isOpen) {
        setPlusGap(0);
        hideHoverLabels();
      }
    };
    if (hasTouch) {
      hovering = true;
      setPlusGap(6);
      showHoverLabels();
    } else {
      item.addEventListener("mouseenter", handleMouseEnter);
      item.addEventListener("mouseleave", handleMouseLeave);
    }

    let dragging = false;
    let dragStartX = 0;
    let dragStartScrollLeft = 0;
    let dragged = false;
    let activePointerId: number | null = null;
    let lastPointerX = 0;
    let lastPointerTime = 0;
    let dragVelocity = 0;
    let momentumFrame = 0;
    const cancelMomentum = () => {
      if (momentumFrame) cancelAnimationFrame(momentumFrame);
      momentumFrame = 0;
    };
    const pointerDown = (event: PointerEvent) => {
      if (event.button !== 0 || event.pointerType !== "mouse") return;
      cancelMomentum();
      dragging = true;
      dragged = false;
      activePointerId = event.pointerId;
      dragStartX = event.clientX;
      dragStartScrollLeft = slider.scrollLeft;
      lastPointerX = event.clientX;
      lastPointerTime = performance.now();
      dragVelocity = 0;
      slider.setPointerCapture(event.pointerId);
      slider.classList.add("is-replica-dragging");
    };
    const pointerMove = (event: PointerEvent) => {
      if (!dragging) return;
      const delta = event.clientX - dragStartX;
      if (Math.abs(delta) > 3) dragged = true;
      slider.scrollLeft = dragStartScrollLeft - delta;
      const now = performance.now();
      const elapsed = Math.max(1, now - lastPointerTime);
      const instantaneousVelocity = (lastPointerX - event.clientX) / elapsed;
      dragVelocity = dragVelocity * 0.55 + instantaneousVelocity * 0.45;
      lastPointerX = event.clientX;
      lastPointerTime = now;
    };
    const pointerUp = (event: PointerEvent) => {
      if (!dragging) return;
      dragging = false;
      activePointerId = null;
      if (slider.hasPointerCapture(event.pointerId)) {
        slider.releasePointerCapture(event.pointerId);
      }
      slider.classList.remove("is-replica-dragging");
      if (!dragged || Math.abs(dragVelocity) < 0.02) return;
      let previous = performance.now();
      const glide = (now: number) => {
        const elapsed = Math.min(32, now - previous);
        previous = now;
        const before = slider.scrollLeft;
        slider.scrollLeft += dragVelocity * elapsed;
        dragVelocity *= 0.94 ** (elapsed / 16.667);
        const atEdge = Math.abs(slider.scrollLeft - before) < 0.1;
        if (!atEdge && Math.abs(dragVelocity) >= 0.02) {
          momentumFrame = requestAnimationFrame(glide);
        } else {
          momentumFrame = 0;
        }
      };
      momentumFrame = requestAnimationFrame(glide);
    };
    const suppressDraggedClick = (event: MouseEvent) => {
      if (!dragged) return;
      event.preventDefault();
      event.stopPropagation();
      dragged = false;
    };
    const wheel = (event: WheelEvent) => {
      const horizontalDelta = Math.abs(event.deltaX) > Math.abs(event.deltaY)
        ? event.deltaX
        : event.shiftKey
          ? event.deltaY
          : 0;
      if (horizontalDelta === 0) return;
      const unit = event.deltaMode === WheelEvent.DOM_DELTA_LINE
        ? 40
        : event.deltaMode === WheelEvent.DOM_DELTA_PAGE
          ? 800
          : 1;
      const previous = slider.scrollLeft;
      slider.scrollLeft += horizontalDelta * unit;
      const moved = Math.abs(slider.scrollLeft - previous) > 0.5;
      if (moved) event.preventDefault();
    };
    const preventNativeDrag = (event: DragEvent) => event.preventDefault();
    slider.addEventListener("pointerdown", pointerDown);
    slider.addEventListener("pointermove", pointerMove);
    slider.addEventListener("pointerup", pointerUp);
    slider.addEventListener("pointercancel", pointerUp);
    slider.addEventListener("lostpointercapture", pointerUp);
    slider.addEventListener("click", suppressDraggedClick, true);
    slider.addEventListener("wheel", wheel, { passive: false });
    slider.addEventListener("dragstart", preventNativeDrag);

    let descriptionResizeFrame = 0;
    let active = true;
    const scheduleDescriptionLayout = () => {
      if (!ownsDescriptionSplit || window.innerWidth < desktopMinWidth) return;
      if (descriptionResizeFrame) cancelAnimationFrame(descriptionResizeFrame);
      descriptionResizeFrame = requestAnimationFrame(() => {
        descriptionResizeFrame = 0;
        if (active) applyDescriptionLayout();
      });
    };

    const applyResponsiveMode = () => {
      if (window.innerWidth < desktopMinWidth) {
        if (mode !== "mobile") setMobileOpen();
        return;
      }
      if (mode === "mobile") {
        if (desktopOpen) {
          setDesktopOpen();
        } else {
          mode = "desktop";
          close();
        }
      } else if (mode === null) {
        setDesktopClosed();
      }
      scheduleDescriptionLayout();
    };
    applyResponsiveMode();
    window.addEventListener("resize", applyResponsiveMode);
    void document.fonts?.ready.then(() => {
      if (active) scheduleDescriptionLayout();
    });

    disposals.push(() => {
      active = false;
      if (descriptionResizeFrame) cancelAnimationFrame(descriptionResizeFrame);
      cancelMotion();
      cancelDescriptionAnimations();
      for (const element of plusGaps) {
        plusGapAnimations.get(element)?.cancel();
        plusGapAnimations.delete(element);
      }
      item.removeEventListener("click", handleClick);
      item.removeEventListener("mouseenter", handleMouseEnter);
      item.removeEventListener("mouseleave", handleMouseLeave);
      slider.removeEventListener("pointerdown", pointerDown);
      slider.removeEventListener("pointermove", pointerMove);
      slider.removeEventListener("pointerup", pointerUp);
      slider.removeEventListener("pointercancel", pointerUp);
      slider.removeEventListener("lostpointercapture", pointerUp);
      slider.removeEventListener("click", suppressDraggedClick, true);
      slider.removeEventListener("wheel", wheel);
      slider.removeEventListener("dragstart", preventNativeDrag);
      cancelMomentum();
      if (activePointerId !== null && slider.hasPointerCapture(activePointerId)) {
        slider.releasePointerCapture(activePointerId);
      }
      slider.classList.toggle("is-replica-dragging", originalDraggingClass);
      window.removeEventListener("resize", applyResponsiveMode);
      for (const { media, parent, nextSibling } of mediaPositions) {
        if (!parent) continue;
        if (nextSibling?.parentNode === parent) parent.insertBefore(media, nextSibling);
        else parent.appendChild(media);
      }
      slider.scrollLeft = originalSliderScrollLeft;
      for (const [element, style] of styleSnapshots) {
        if (style === null) element.removeAttribute("style");
        else element.setAttribute("style", style);
      }
      for (const label of hoverLabels) {
        cancelHoverLabel(label);
        label.target.innerHTML = label.original;
      }
      if (descriptionText) {
        if (ownsDescriptionSplit) {
          descriptionText.innerHTML = descriptionOriginalMarkup;
        } else {
          for (const [line, style] of descriptionLineStyles) {
            if (style === null) line.removeAttribute("style");
            else line.setAttribute("style", style);
          }
        }
        if (descriptionOriginalStyle === null) descriptionText.removeAttribute("style");
        else descriptionText.setAttribute("style", descriptionOriginalStyle);
      }
      for (const [className, present] of originalItemClasses) {
        item.classList.toggle(className, present);
      }
      restoreAttribute(item, "data-replica-case-state", originalItemState);
      restoreAttribute(item, "aria-expanded", originalAriaExpanded);
      restoreAttribute(content, "aria-hidden", originalContentAriaHidden);
      if (description) {
        restoreAttribute(
          description,
          "aria-hidden",
          originalDescriptionAriaHidden,
        );
      }
      restoreAttribute(slider, "role", originalSliderRole);
      restoreAttribute(slider, "aria-label", originalSliderAriaLabel);
      for (const [image, sizes] of originalImageSizes) {
        restoreAttribute(image, "sizes", sizes);
      }
      for (const [button, attributes] of originalButtonAccessibility) {
        restoreAttribute(button, "aria-hidden", attributes.ariaHidden);
        restoreAttribute(button, "tabindex", attributes.tabIndex);
      }
      for (const [element, hidden] of originalToggleClasses) {
        element.classList.toggle("hidden", hidden);
      }
    });
  }

  return () => {
    for (const dispose of disposals.reverse()) dispose();
  };
}
