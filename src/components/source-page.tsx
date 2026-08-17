"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { applyResponsiveMediaAspectMetadata } from "@/src/lib/responsive-media";
import { composeSharedCaseIndexMarkup } from "@/src/replica-kit/compose-shared-case-index";
import { enhanceCaseItems } from "@/src/replica-kit/enhance-case-items";
import { enhanceSourceButtons } from "@/src/replica-kit/enhance-source-buttons";

function sourceKey(route: string) {
  const normalized = route.replace(/^\/+|\/+$/g, "");
  return normalized ? normalized.replaceAll("/", "--") : "home";
}

export type SourcePagePreviewTarget = {
  family?: string;
  occurrence?: number;
  selector?: string;
  selectorOccurrence?: number;
  state?: "visible" | "hover" | "media-visible" | "expanded";
};

export function SourcePage({
  onPreviewReady,
  previewTarget,
  route,
}: {
  onPreviewReady?: (target: HTMLElement) => void;
  previewTarget?: SourcePagePreviewTarget;
  route: string;
}) {
  const [content, setContent] = useState({ route: "", markup: "" });
  const markup = content.route === route ? content.markup : "";
  const sourceRootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;
    const fetchSourceMarkup = (sourceRoute: string) =>
      fetch(`/source-pages/${sourceKey(sourceRoute)}.html`).then((response) => {
        if (!response.ok) throw new Error(`Source page returned ${response.status}`);
        return response.text();
      });

    Promise.all([
      fetchSourceMarkup(route),
      route === "/" ? fetchSourceMarkup("/work/") : Promise.resolve(null),
    ])
      .then(async ([pageMarkup, canonicalWorkMarkup]) => {
        const html = canonicalWorkMarkup
          ? composeSharedCaseIndexMarkup(pageMarkup, canonicalWorkMarkup)
          : pageMarkup;
        if (document.fonts) {
          await Promise.allSettled([
            document.fonts.load('300 16px "SuisseBPIntl"'),
            document.fonts.load('400 16px "SuisseBPIntl"'),
            document.fonts.load('500 16px "SuisseBPIntl"'),
            document.fonts.load('700 16px "SuisseBPIntl"'),
            document.fonts.load('400 16px "Sometype"'),
            document.fonts.load('500 16px "Sometype"'),
            document.fonts.load('700 16px "Sometype"'),
          ]);
          await document.fonts.ready;
        }
        if (!cancelled) setContent({ route, markup: html });
      })
      .catch((error: unknown) => {
        if (!cancelled) {
          setContent({
            route,
            markup: `<main id="page" data-theme="dark"><div class="ll-scroller"><div class="replica-error">${String(error)}</div></div></main>`,
          });
        }
      });

    return () => {
      cancelled = true;
    };
  }, [route]);

  useLayoutEffect(() => {
    if (!markup) return;
    const root = sourceRootRef.current;
    if (!root) return;
    return applyResponsiveMediaAspectMetadata(root);
  }, [markup, route]);

  useLayoutEffect(() => {
    if (!markup) return;
    const root = sourceRootRef.current;
    if (!root) return;

    type RevealKind = "text" | "mono" | "media";
    type RevealTarget = { element: HTMLElement; kind: RevealKind; top: number };
    type PlainTextRevealSource = {
      html: string;
      text: string;
      hardBreakSegments?: string[];
      indentClasses?: string[];
    };

    const scroller = root.querySelector<HTMLElement>("#page .ll-scroller") ?? root;
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const plainTextRevealSources = new Map<HTMLElement, PlainTextRevealSource>();
    for (const element of root.querySelectorAll<HTMLElement>(
      '#page .js-text-reveal[data-component="parts/text_reveal"]',
    )) {
      const childNodes = [...element.childNodes];
      const isPlainText = childNodes.every(
        (child) => child.nodeType === Node.TEXT_NODE,
      );
      const isServiceHeroTitle = element.matches(
        ".ll-section--hero_service > .ll-container > .ll-display-rg.js-text-reveal",
      );
      const indentItem = element.querySelector<HTMLElement>(":scope > .js-indent-item");
      const isIndentedText = Boolean(
        element.dataset.indent &&
          indentItem &&
          childNodes.every(
            (child) =>
              child.nodeType === Node.TEXT_NODE ||
              child instanceof HTMLBRElement ||
              child === indentItem,
          ),
      );
      const isTextAndBreaks = childNodes.every(
        (child) => child.nodeType === Node.TEXT_NODE || child instanceof HTMLBRElement,
      );
      const hasHardBreak = childNodes.some((child) => child instanceof HTMLBRElement);
      if (
        !isPlainText &&
        !isIndentedText &&
        !(isServiceHeroTitle && isTextAndBreaks && hasHardBreak)
      ) continue;

      const hardBreakSegments = !isPlainText
        ? childNodes.reduce<string[]>((segments, child) => {
            if (child instanceof HTMLBRElement) {
              segments.push("");
            } else if (child !== indentItem) {
              segments[segments.length - 1] += child.textContent ?? "";
            }
            return segments;
          }, [""])
        : undefined;
      const text = hardBreakSegments?.join("\n") ?? element.textContent ?? "";
      if (!text.trim()) continue;
      plainTextRevealSources.set(element, {
        html: element.innerHTML,
        text,
        hardBreakSegments,
        indentClasses: indentItem ? [...indentItem.classList] : undefined,
      });
    }

    const splitPlainTextReveal = (
      element: HTMLElement,
      source: PlainTextRevealSource,
    ) => {
      element.dataset.replicaTextSplit = "measuring";
      element.innerHTML = source.html;
      const measurementSegments = source.hardBreakSegments ?? [source.text];
      const words = measurementSegments.flatMap((segment) => segment.match(/\S+/gu) ?? []);
      if (words.length === 0) {
        delete element.dataset.replicaTextSplit;
        return;
      }

      const textAlign = getComputedStyle(element).textAlign;
      const measurementFragment = document.createDocumentFragment();
      const measurementWords: HTMLElement[] = [];
      if (source.indentClasses) {
        const measurementIndent = document.createElement("span");
        measurementIndent.classList.add(...source.indentClasses);
        measurementIndent.classList.remove("hidden");
        measurementFragment.append(measurementIndent);
      }
      for (const [segmentIndex, segment] of measurementSegments.entries()) {
        if (segmentIndex > 0) measurementFragment.append(document.createElement("br"));
        const segmentWords = segment.match(/\S+/gu) ?? [];
        if (/^\s/u.test(segment)) measurementFragment.append(" ");
        for (const [wordIndex, word] of segmentWords.entries()) {
          const measurementWord = document.createElement("span");
          measurementWord.className = "replica-text-reveal-measure-word";
          measurementWord.textContent = word;
          measurementWords.push(measurementWord);
          measurementFragment.append(measurementWord);
          if (wordIndex < segmentWords.length - 1 || /\s$/u.test(segment)) {
            measurementFragment.append(" ");
          }
        }
      }
      element.replaceChildren(measurementFragment);

      const lines: string[][] = [];
      let currentLineTop: number | null = null;
      for (const [index, measurementWord] of measurementWords.entries()) {
        const top = measurementWord.getBoundingClientRect().top;
        if (currentLineTop === null || Math.abs(top - currentLineTop) > 1) {
          lines.push([]);
          currentLineTop = top;
        }
        lines.at(-1)?.push(words[index]);
      }
      if (lines.length === 0) {
        element.innerHTML = source.html;
        delete element.dataset.replicaTextSplit;
        return;
      }

      const splitFragment = document.createDocumentFragment();
      let renderedWordIndex = 0;
      const finalLineDelay = lines.length > 1 ? 0.135 + 0.03 * lines.length : 0;
      for (const [lineIndex, lineWords] of lines.entries()) {
        const line = document.createElement("div");
        line.className = "whitespace-nowrap replica-text-reveal-line";
        line.style.textAlign = textAlign;
        line.style.setProperty("--replica-text-reveal-line-index", String(lineIndex));
        line.style.setProperty(
          "--replica-text-reveal-line-delay",
          `${lines.length > 1 ? (lineIndex * finalLineDelay) / (lines.length - 1) : 0}s`,
        );
        if (lineIndex === 0 && source.indentClasses) {
          if (!source.indentClasses.includes("lg:hidden")) {
            line.classList.add("lg:ml-ll-1/12");
          }
          if (!source.indentClasses.includes("-lg:hidden")) {
            line.classList.add("-lg:ml-10");
          }
        }
        if (lineIndex === 0 && /^\s/u.test(source.text)) line.append(" ");
        for (const word of lineWords) {
          const wordElement = document.createElement("div");
          wordElement.className = "replica-text-reveal-word";
          wordElement.textContent = word;
          line.append(wordElement);
          renderedWordIndex += 1;
          if (renderedWordIndex < words.length || /\s$/u.test(source.text)) line.append(" ");
        }
        splitFragment.append(line);
      }
      element.replaceChildren(splitFragment);
      element.dataset.replicaTextSplit = "ready";
      element.dataset.replicaTextLineCount = String(lines.length);
    };

    const splitAllPlainTextReveals = () => {
      for (const [element, source] of plainTextRevealSources) {
        if (element.isConnected) splitPlainTextReveal(element, source);
      }
    };
    splitAllPlainTextReveals();

    let splitResizeTimer = 0;
    let splitResizeFrame = 0;
    const scheduleTextRevealResplit = () => {
      if (splitResizeTimer) window.clearTimeout(splitResizeTimer);
      splitResizeTimer = window.setTimeout(() => {
        splitResizeTimer = 0;
        if (splitResizeFrame) cancelAnimationFrame(splitResizeFrame);
        splitResizeFrame = requestAnimationFrame(() => {
          splitResizeFrame = 0;
          splitAllPlainTextReveals();
        });
      }, 120);
    };
    window.addEventListener("resize", scheduleTextRevealResplit);

    const seen = new Set<HTMLElement>();
    const targets: RevealTarget[] = [];
    const addTargets = (selector: string, kind: RevealKind, include?: (element: HTMLElement) => boolean) => {
      for (const element of root.querySelectorAll<HTMLElement>(selector)) {
        if (seen.has(element) || (include && !include(element))) continue;
        seen.add(element);
        targets.push({ element, kind, top: element.getBoundingClientRect().top });
      }
    };

    addTargets("#page .js-text-reveal", "text", (element) =>
      !element.closest('[aria-hidden="true"], .js-case-item .js-description'),
    );
    addTargets("#page .js-mono-text-reveal", "mono", (element) =>
      !element.classList.contains("js-text-hover") &&
      !element.classList.contains("js-view-hover") &&
      !element.closest(
        '.ll-part--buttons-button, .ll-part--buttons-label, .ll-part--case-filter, .ll-block--contact-card, .ll-part--lang-switch, [data-component="parts/buttons/button"], [data-component="blocks/contact_card"], [data-component="parts/lang_switch"]',
      ) &&
      !element.closest('.js-hover-inner, [aria-hidden="true"]'),
    );
    addTargets(
      '#page img[data-component="parts/img"], #page img[data-component="parts/webgl_image"]:not(.js-image-inner), #page video[data-fade-in]',
      "media",
      (element) => !element.closest(".js-sticky-item"),
    );

    const tagMonoElements = new Set(
      targets
        .filter(
          ({ element, kind }) =>
            kind === "mono" && Boolean(element.closest(".ll-part--tag-item")),
        )
        .map(({ element }) => element),
    );
    const workFilterMonoElements = new Set(
      targets
        .filter(
          ({ element, kind }) =>
            kind === "mono" && Boolean(element.closest(".js-work-categories")),
        )
        .map(({ element }) => element),
    );
    for (const target of targets) {
      const sourceDelay = Number.parseFloat(target.element.dataset.delay ?? "0") || 0;
      const baseDelay = target.kind === "text" ? 0.15 : 0;
      // Case tags retain the source's authored 0.1s left-to-right steps. The
      // fixed work filters are manual reveals and start together with their rail.
      const progressiveDelay = workFilterMonoElements.has(target.element)
        ? 0
        : sourceDelay;
      const delaySeconds = baseDelay + progressiveDelay;
      target.element.dataset.replicaReveal = target.kind;
      target.element.dataset.replicaRevealState = "pending";
      target.element.style.setProperty("--replica-reveal-delay", `${delaySeconds}s`);
      target.element.classList.add("is-replica-reveal-pending");
    }
    root.dataset.replicaRevealReady = "true";

    const originalMonoText = new Map<HTMLElement, string>();
    const randomizedMonoText = new Map<HTMLElement, string>();
    const scrambleFrames = new Map<HTMLElement, number>();
    const scrambleTimers = new Map<HTMLElement, number>();
    const scrambleCharacters = "#####$*@(0%1>";
    let fastTagScroll = false;
    const randomizeMonoCharacters = (original: string) =>
      [...original]
        .map((character) => {
          if (character === " ") return "_";
          if (character === "[" || character === "]") return character;
          return scrambleCharacters[Math.floor(Math.random() * scrambleCharacters.length)];
        })
        .join("");
    for (const { element, kind } of targets) {
      if (kind !== "mono") continue;
      for (const text of element.querySelectorAll<HTMLElement>(":scope > .js-animation-target")) {
        const original = text.textContent ?? "";
        originalMonoText.set(text, original);
        text.dataset.replicaMonoOriginal = original;
        randomizedMonoText.set(text, randomizeMonoCharacters(original));
        // The source keeps the invisible duplicate for width, but starts every
        // animated mono label empty so characters populate from the first frame.
        text.textContent = "";
      }
    }

    const finishMonoText = (element: HTMLElement) => {
      for (const text of element.querySelectorAll<HTMLElement>(":scope > .js-animation-target")) {
        const original = text.dataset.replicaMonoOriginal ?? originalMonoText.get(text);
        if (original !== undefined) text.textContent = original;
        const frame = scrambleFrames.get(text);
        if (frame) cancelAnimationFrame(frame);
        const timer = scrambleTimers.get(text);
        if (timer) window.clearTimeout(timer);
        scrambleFrames.delete(text);
        scrambleTimers.delete(text);
      }
      element.dataset.replicaScramble = "complete";
    };

    const scrambleProgressiveMonoText = (element: HTMLElement) => {
      const delayMs = Math.max(
        0,
        (Number.parseFloat(element.style.getPropertyValue("--replica-reveal-delay")) || 0) * 1_000,
      );
      for (const text of element.querySelectorAll<HTMLElement>(":scope > .js-animation-target")) {
        const original = text.dataset.replicaMonoOriginal ?? originalMonoText.get(text) ?? "";
        const randomized = workFilterMonoElements.has(element)
          ? randomizeMonoCharacters(original)
          : randomizedMonoText.get(text) ?? original;
        const duration =
          (workFilterMonoElements.has(element) ? 150 : 250) + original.length * 5;
        const startedAt = performance.now();
        // Preserve the tiny authored left-to-right onset at normal speed. During
        // a fling, seed every newly visible pill synchronously so native scrolling
        // cannot carry an entirely blank label through the viewport.
        let shownCharacters = Math.min(
          delayMs <= 0 || (tagMonoElements.has(element) && fastTagScroll) ? 1 : 0,
          original.length,
        );
        let replacedCharacters = 0;
        text.textContent = randomized.slice(0, shownCharacters);
        const easePower2Out = (progress: number) => 1 - (1 - progress) ** 3;
        const tweenValue = (elapsed: number, offset: number) => {
          const progress = Math.max(0, Math.min(1, (elapsed - offset) / duration));
          return original.length * easePower2Out(progress);
        };
        const advanceCharacterCount = (current: number, value: number) => {
          if (value - 1 < current || current >= original.length) return current;
          const previous = current;
          for (let cursor = previous; cursor < value; cursor += 1) current += 1;
          return Math.min(original.length, current);
        };
        const renderFrame = (now: number) => {
          const elapsed = now - startedAt;
          shownCharacters = advanceCharacterCount(
            shownCharacters,
            tweenValue(elapsed, delayMs),
          );
          replacedCharacters = advanceCharacterCount(
            replacedCharacters,
            tweenValue(elapsed, delayMs + 200),
          );
          const rendered = randomized.slice(0, shownCharacters).split("");
          for (let index = 0; index < replacedCharacters; index += 1) {
            rendered[index] = original[index];
          }
          text.textContent = rendered.join("");

          if (elapsed < delayMs + 200 + duration) {
            scrambleFrames.set(text, requestAnimationFrame(renderFrame));
            return;
          }

          text.textContent = original;
          scrambleFrames.delete(text);
          const allComplete = [
            ...element.querySelectorAll<HTMLElement>(":scope > .js-animation-target"),
          ].every((target) => !scrambleFrames.has(target));
          if (allComplete) element.dataset.replicaScramble = "complete";
        };
        scrambleFrames.set(text, requestAnimationFrame(renderFrame));
      }
    };

    const scrambleMonoText = (element: HTMLElement) => {
      if (element.dataset.replicaScramble === "complete") return;
      scrambleProgressiveMonoText(element);
    };

    let revealObserver: IntersectionObserver | null = null;
    let tagRevealObserver: IntersectionObserver | null = null;
    const remaining = new Set(targets.map(({ element }) => element));
    const reveal = (element: HTMLElement, immediate = false) => {
      if (!remaining.has(element)) {
        if (immediate && element.dataset.replicaReveal === "mono") finishMonoText(element);
        return;
      }
      remaining.delete(element);
      if (tagMonoElements.has(element)) tagRevealObserver?.unobserve(element);
      if (immediate) element.classList.add("is-replica-reveal-immediate");
      element.classList.add("is-replica-revealed");
      element.dataset.replicaRevealState = "revealed";
      if (element.dataset.replicaReveal === "mono") {
        if (immediate || reducedMotion) finishMonoText(element);
        else scrambleMonoText(element);
      }
      root.dataset.replicaRevealPending = String(remaining.size);
      if (remaining.size === 0) root.dataset.replicaRevealComplete = "true";
    };
    root.dataset.replicaRevealPending = String(remaining.size);

    const revealEverything = () => {
      for (const { element } of targets) reveal(element, true);
      for (const { element, kind } of targets) {
        if (kind === "mono") finishMonoText(element);
      }
    };

    let startFrame = 0;
    let tagCatchUpFrame = 0;
    let observerStarted = false;

    const catchUpTagReveals = () => {
      if (!observerStarted || reducedMotion) return;

      const rootRect = scroller === root
        ? { top: 0, bottom: window.innerHeight }
        : scroller.getBoundingClientRect();

      // ScrollTrigger also advances triggers crossed by a large native-scroll
      // jump. IntersectionObserver can miss a node that moves from below to
      // above the viewport between samples, so catch ordinary reveals on the
      // same scroll frame and finish already-passed content immediately.
      for (const { element } of targets) {
        if (
          tagMonoElements.has(element) ||
          workFilterMonoElements.has(element) ||
          !remaining.has(element)
        ) continue;
        if (element.getClientRects().length === 0) {
          reveal(element, true);
          continue;
        }
        const rect = element.getBoundingClientRect();
        if (rect.top <= rootRect.bottom + 0.5) {
          reveal(element, rect.top <= rootRect.top + 0.5);
        }
      }

      for (const element of tagMonoElements) {
        const isPending = remaining.has(element);
        if (!isPending && element.dataset.replicaScramble === "complete") continue;
        if (element.getClientRects().length === 0) {
          reveal(element, true);
          continue;
        }

        const rect = element.getBoundingClientRect();
        if (!isPending) {
          if (
            element.dataset.replicaScramble !== "complete" &&
            rect.top <= rootRect.top + 0.5
          ) {
            reveal(element, true);
          }
          continue;
        }
        if (rect.top > rootRect.bottom + 0.5) continue;

        // ScrollTrigger on the source uses `start: "top bottom"`. If loading or
        // a native-scroll jump lands on or above a tag, finish it immediately so
        // the visible part is readable on that same frame.
        reveal(element, rect.top <= rootRect.top + 0.5);
      }
    };

    const scheduleTagRevealCatchUp = () => {
      if (tagCatchUpFrame) return;
      tagCatchUpFrame = requestAnimationFrame(() => {
        tagCatchUpFrame = 0;
        catchUpTagReveals();
      });
    };

    const startObserver = () => {
      if (observerStarted) return;
      observerStarted = true;
      if (reducedMotion || typeof IntersectionObserver === "undefined") {
        revealEverything();
        return;
      }
      revealObserver = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (entry.isIntersecting || entry.intersectionRatio > 0) {
              reveal(entry.target as HTMLElement);
              revealObserver?.unobserve(entry.target);
            }
          }
        },
        { root: scroller === root ? null : scroller, rootMargin: "0px", threshold: 0 },
      );
      for (const { element } of targets) {
        if (tagMonoElements.has(element) || workFilterMonoElements.has(element)) continue;
        if (element.getClientRects().length === 0) reveal(element, true);
        else revealObserver.observe(element);
      }

      // Source tag labels are triggered on the label itself at the viewport's
      // bottom edge, rather than on the pill parent 15% into the viewport.
      tagRevealObserver = new IntersectionObserver(
        (entries) => {
          for (const entry of entries) {
            if (!entry.isIntersecting) continue;
            reveal(entry.target as HTMLElement);
          }
        },
        { root: scroller === root ? null : scroller, rootMargin: "0px", threshold: 0 },
      );
      for (const element of tagMonoElements) {
        if (element.getClientRects().length === 0) reveal(element, true);
        else tagRevealObserver.observe(element);
      }
      // The production filter rail owns these manual mono reveals; because it is
      // fixed at the viewport edge, a generic 85%-viewport observer never fires.
      for (const element of workFilterMonoElements) reveal(element);
      catchUpTagReveals();
    };

    const waitForLoader = () => {
      const loader = root.closest(".replica-shell")?.querySelector<HTMLElement>(".replica-loader");
      if (loader?.isConnected) {
        startFrame = requestAnimationFrame(waitForLoader);
        return;
      }
      startObserver();
    };
    startFrame = requestAnimationFrame(waitForLoader);

    let traversedToBottom = false;
    let previousTagScrollTop = scroller.scrollTop;
    let previousTagScrollAt = performance.now();
    const finalizeAfterTraversal = () => {
      const maxScroll = Math.max(0, scroller.scrollHeight - scroller.clientHeight);
      if (maxScroll > 0 && scroller.scrollTop >= maxScroll - 2) traversedToBottom = true;
      if (traversedToBottom && scroller.scrollTop <= 1) revealEverything();
    };
    const handleRevealScroll = () => {
      const now = performance.now();
      const elapsed = Math.max(1, now - previousTagScrollAt);
      const scrollDelta = Math.abs(scroller.scrollTop - previousTagScrollTop);
      fastTagScroll =
        scrollDelta >= Math.max(64, scroller.clientHeight * 0.12) ||
        scrollDelta / elapsed >= 1.25;
      previousTagScrollTop = scroller.scrollTop;
      previousTagScrollAt = now;
      finalizeAfterTraversal();
      // Run before the next paint, then once more in rAF to catch layout changes.
      catchUpTagReveals();
      scheduleTagRevealCatchUp();
    };
    scroller.addEventListener("scroll", handleRevealScroll, { passive: true });
    window.addEventListener("resize", scheduleTagRevealCatchUp);

    return () => {
      if (startFrame) cancelAnimationFrame(startFrame);
      if (tagCatchUpFrame) cancelAnimationFrame(tagCatchUpFrame);
      revealObserver?.disconnect();
      tagRevealObserver?.disconnect();
      scroller.removeEventListener("scroll", handleRevealScroll);
      window.removeEventListener("resize", scheduleTagRevealCatchUp);
      window.removeEventListener("resize", scheduleTextRevealResplit);
      if (splitResizeTimer) window.clearTimeout(splitResizeTimer);
      if (splitResizeFrame) cancelAnimationFrame(splitResizeFrame);
      for (const frame of scrambleFrames.values()) cancelAnimationFrame(frame);
      for (const timer of scrambleTimers.values()) window.clearTimeout(timer);
      for (const [text, original] of originalMonoText) text.textContent = original;
      for (const [element, source] of plainTextRevealSources) {
        element.innerHTML = source.html;
        delete element.dataset.replicaTextSplit;
        delete element.dataset.replicaTextLineCount;
      }
    };
  }, [markup]);

  useEffect(() => {
    if (!markup) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    document.documentElement.dataset.sourceReady = "true";
    if (route === "/" || route === "/nl/") {
      const heroVideo = document.querySelector<HTMLVideoElement>(
        "#page .ll-section--hero_extended .js-backdrop-video-item > video",
      );
      if (heroVideo) heroVideo.src = "/home-hero.mp4";
    }

    const sourcePageRoot = document.querySelector<HTMLElement>(".source-page");
    const scroller = document.querySelector<HTMLElement>("#page .ll-scroller");
    const cleanupSourceButtons = sourcePageRoot
      ? enhanceSourceButtons(sourcePageRoot)
      : () => undefined;
    const cleanupCaseItems = sourcePageRoot
      ? enhanceCaseItems(sourcePageRoot, {
          onLayoutChange: () => {
            document
              .querySelector<HTMLElement>("#page .ll-scroller")
              ?.dispatchEvent(new Event("scroll"));
          },
        })
      : () => undefined;

    const videos = [...document.querySelectorAll<HTMLVideoElement>("#page video")];
    const stickyPreviewVideos = videos.filter((video) =>
      Boolean(video.closest(".js-sticky-item-showreel")),
    );
    for (const video of stickyPreviewVideos) {
      // The full-size placeholder remains available for reels and page media.
      // Sticky cards use a small, fast-start derivative plus a poster so their
      // expanded content is visible immediately on production delivery.
      if (video.getAttribute("src") === "/Showreel.mp4") {
        video.preload = "metadata";
        video.poster = "/Showreel-poster.jpg";
        video.src = "/Showreel-sticky-preview-480.mp4";
      }
    }
    const activatedStickyPreviewVideos = new WeakSet<HTMLVideoElement>();
    const playStickyPreview = (video: HTMLVideoElement) => {
      if (!activatedStickyPreviewVideos.has(video)) {
        activatedStickyPreviewVideos.add(video);
        video.preload = "auto";
        video.removeAttribute("loading");
        video.setAttribute("fetchpriority", "high");
        video.load();
      }
      void video.play().catch(() => undefined);
    };
    let flowVideoIndex = 0;
    for (const video of videos) {
      const declaredWidth = Number(video.dataset.width || video.getAttribute("width"));
      const declaredHeight = Number(video.dataset.height || video.getAttribute("height"));
      const isFlowWebglVideo =
        video.classList.contains("ll-part--webgl-video") &&
        !video.classList.contains("js-image-inner") &&
        !video.closest(
          ".js-backdrop-video-item, .js-highlighted-image-container, .js-content-image-container",
        );
      if (isFlowWebglVideo && declaredWidth > 0 && declaredHeight > 0) {
        video.classList.add("replica-flow-video");
        video.style.setProperty("--replica-video-ratio", `${declaredWidth} / ${declaredHeight}`);
        if (route.endsWith("/cases/bottleup/") && flowVideoIndex === 0) {
          video.classList.add("replica-video-ratio--bottleup-primary");
        }
        if (route.endsWith("/cases/mixr/") && flowVideoIndex === 0) {
          video.classList.add("replica-video-ratio--mixr-primary");
        }
        if (route.endsWith("/cases/youngcapital-next/")) {
          if (flowVideoIndex === 0) {
            video.classList.add("replica-video-ratio--youngcapital-primary");
          }
          if (flowVideoIndex === 1) {
            video.classList.add("replica-video-ratio--youngcapital-secondary");
          }
        }
        flowVideoIndex += 1;
      }
    }
    const videoObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const video = entry.target as HTMLVideoElement;
          if (entry.isIntersecting) void video.play().catch(() => undefined);
          else video.pause();
        }
      },
      { root: document.querySelector("#page .ll-scroller"), rootMargin: "30% 0px", threshold: 0.01 },
    );
    for (const video of videos) {
      video.muted = true;
      video.loop = true;
      video.playsInline = true;
      if (!stickyPreviewVideos.includes(video)) videoObserver.observe(video);
    }
    const stickyPreviewVideoObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const video = entry.target as HTMLVideoElement;
          const item = video.closest<HTMLElement>(".js-sticky-item");
          // Once an item moves into the fixed stack, its explicit open/close
          // state owns playback. The observer only prepares previews while
          // they still live in their source-page sticky region.
          if (!item || item.closest(".replica-source-sticky-stack")) continue;
          if (!entry.isIntersecting) continue;
          // Source previews use disableUnload: after their first 300px-margin
          // activation they stay decoded and are controlled only by the
          // card's explicit open/close state.
          const expanded = item.dataset.replicaCollapsed !== "true";
          if (expanded) playStickyPreview(video);
          else video.pause();
        }
      },
      { root: scroller, rootMargin: "300px", threshold: 0 },
    );
    for (const video of stickyPreviewVideos) {
      stickyPreviewVideoObserver.observe(video);
    }

    type LogoMarqueeMotion = {
      frame: number;
      scrollFrame: number;
      lastScrollProgress: number;
      pointerId: number | null;
      previousClientX: number;
      rectWidth: number;
      startedAt: number;
      startPercent: number;
      targetPercent: number;
      xPercent: number;
    };
    const logoMarqueeCleanups: Array<() => void> = [];
    for (const marquee of sourcePageRoot?.querySelectorAll<HTMLElement>(
      ".ll-section--logos .js-marquee-container",
    ) ?? []) {
      const originalTransform = marquee.style.transform;
      const section = marquee.closest<HTMLElement>(".ll-section--logos");
      const motion: LogoMarqueeMotion = {
        frame: 0,
        scrollFrame: 0,
        lastScrollProgress: -1,
        pointerId: null,
        previousClientX: 0,
        rectWidth: marquee.getBoundingClientRect().width,
        startedAt: 0,
        startPercent: 0,
        targetPercent: 0,
        xPercent: 0,
      };

      const render = () => {
        // The source ships four identical logo groups. Its modulo calculation
        // can therefore jump by 25/50% without a visible seam while preserving
        // drag direction across either edge of the repeated strip.
        const wrappedPercent =
          (motion.xPercent + 50 * Math.ceil(Math.abs(motion.xPercent) / 50)) % 75;
        marquee.style.transform = `translateX(${-wrappedPercent}%)`;
      };
      const animateToTarget = (now: number) => {
        const progress = Math.max(0, Math.min(1, (now - motion.startedAt) / 750));
        const eased = 1 - (1 - progress) ** 5;
        motion.xPercent =
          motion.startPercent + (motion.targetPercent - motion.startPercent) * eased;
        render();
        if (progress < 1) {
          motion.frame = requestAnimationFrame(animateToTarget);
        } else {
          motion.frame = 0;
        }
      };
      const moveBy = (deltaX: number) => {
        if (!Number.isFinite(deltaX) || motion.rectWidth <= 0) return;
        motion.targetPercent -= (80 * deltaX) / motion.rectWidth;
        if (motion.frame) cancelAnimationFrame(motion.frame);
        motion.startPercent = motion.xPercent;
        motion.startedAt = performance.now();
        if (reducedMotion) {
          motion.xPercent = motion.targetPercent;
          render();
          motion.frame = 0;
          return;
        }
        motion.frame = requestAnimationFrame(animateToTarget);
      };
      const measure = () => {
        motion.rectWidth = marquee.getBoundingClientRect().width;
      };
      const updateScrollProgress = () => {
        motion.scrollFrame = 0;
        if (!section || !scroller) return;

        const viewportRect = scroller.getBoundingClientRect();
        const viewportHeight = scroller.clientHeight || window.innerHeight;
        const sectionRect = section.getBoundingClientRect();
        const sectionTop = sectionRect.top - viewportRect.top;
        const travel = viewportHeight + sectionRect.height;
        if (travel <= 0) return;

        const normalized = Math.max(
          0,
          Math.min(1, (viewportHeight - sectionTop) / travel),
        );
        const progress = -1 + normalized * 2;
        const delta = motion.lastScrollProgress - progress;
        motion.lastScrollProgress = progress;

        // The source's sections/logos module converts ScrollTrigger progress
        // into the same drag input used by pointer gestures. Its trigger runs
        // from `top bottom` to `bottom top` and feeds each progress delta at a
        // 300px scale into the base marquee's eased, wrapped motion.
        if (Math.abs(delta) > 0.000001) moveBy(delta * 300);
      };
      const scheduleScrollProgress = () => {
        if (motion.scrollFrame) return;
        motion.scrollFrame = requestAnimationFrame(updateScrollProgress);
      };
      const handleResize = () => {
        measure();
        scheduleScrollProgress();
      };
      const endDrag = (event: PointerEvent) => {
        if (motion.pointerId !== event.pointerId) return;
        if (marquee.hasPointerCapture(event.pointerId)) {
          marquee.releasePointerCapture(event.pointerId);
        }
        motion.pointerId = null;
        delete marquee.dataset.replicaMarqueeDragging;
      };
      const handlePointerDown = (event: PointerEvent) => {
        if (event.pointerType === "mouse" && event.button !== 0) return;
        motion.pointerId = event.pointerId;
        motion.previousClientX = event.clientX;
        marquee.dataset.replicaMarqueeDragging = "true";
        marquee.setPointerCapture(event.pointerId);
      };
      const handlePointerMove = (event: PointerEvent) => {
        if (motion.pointerId !== event.pointerId) return;
        const deltaX = event.clientX - motion.previousClientX;
        motion.previousClientX = event.clientX;
        moveBy(deltaX);
      };

      marquee.dataset.replicaMarqueeEnhanced = "true";
      marquee.addEventListener("pointerdown", handlePointerDown);
      marquee.addEventListener("pointermove", handlePointerMove);
      marquee.addEventListener("pointerup", endDrag);
      marquee.addEventListener("pointercancel", endDrag);
      scroller?.addEventListener("scroll", scheduleScrollProgress, { passive: true });
      window.addEventListener("resize", handleResize);
      scheduleScrollProgress();
      logoMarqueeCleanups.push(() => {
        if (motion.frame) cancelAnimationFrame(motion.frame);
        if (motion.scrollFrame) cancelAnimationFrame(motion.scrollFrame);
        marquee.removeEventListener("pointerdown", handlePointerDown);
        marquee.removeEventListener("pointermove", handlePointerMove);
        marquee.removeEventListener("pointerup", endDrag);
        marquee.removeEventListener("pointercancel", endDrag);
        scroller?.removeEventListener("scroll", scheduleScrollProgress);
        window.removeEventListener("resize", handleResize);
        marquee.style.transform = originalTransform;
        delete marquee.dataset.replicaMarqueeDragging;
        delete marquee.dataset.replicaMarqueeEnhanced;
      });
    }

    for (const settings of document.querySelectorAll<HTMLElement>(
      "#page .js-settings-container",
    )) {
      const children = settings.querySelector<HTMLElement>(".js-children-container");
      if (children) children.hidden = true;
      settings.dataset.replicaCollapsed = "true";
    }

    const sourceRoot = document.querySelector<HTMLElement>(".source-page");
    const stickyStack = document.createElement("div");
    stickyStack.className = "replica-source-sticky-stack";
    stickyStack.setAttribute("aria-label", "Page actions");
    const pageTheme = document.querySelector<HTMLElement>("#page");
    if (pageTheme) {
      const themeStyles = getComputedStyle(pageTheme);
      for (const property of [
        "--dark",
        "--offWhite",
        "--bgPrimary",
        "--bgSecondary",
        "--textPrimary",
        "--textSecondary",
      ]) {
        stickyStack.style.setProperty(property, themeStyles.getPropertyValue(property));
      }
    }
    sourceRoot?.append(stickyStack);

    let pendingStickyContainers = [
      ...document.querySelectorAll<HTMLElement>("#page .js-sticky-item-container"),
    ];
    const stickyAddedAt = new WeakMap<HTMLElement, number>();
    const scrollTop = () => scroller?.scrollTop ?? window.scrollY;
    type StickyItemMotion = {
      desiredOpen: boolean;
      frame: number;
      token: number;
    };
    const stickyItemMotions = new Map<HTMLElement, StickyItemMotion>();
    let scheduleScrollFurniture = () => undefined;
    let effectActive = true;
    const stickyRevealItems = pendingStickyContainers
      .map((container) => container.querySelector<HTMLElement>(":scope > .js-sticky-item"))
      .filter((item): item is HTMLElement => Boolean(item));
    let stickyRevealStartFrame = 0;
    for (const item of stickyRevealItems) {
      item.dataset.replicaStickyReveal = "pending";
    }
    const startStickyItemReveal = () => {
      if (!effectActive) return;
      for (const item of stickyRevealItems) {
        item.dataset.replicaStickyReveal = "revealed";
      }
    };
    const waitForStickyItemLoader = () => {
      if (!effectActive) return;
      const loader = sourceRoot?.closest(".replica-shell")?.querySelector(".replica-loader");
      if (loader?.isConnected) {
        stickyRevealStartFrame = requestAnimationFrame(waitForStickyItemLoader);
        return;
      }
      if (reducedMotion) startStickyItemReveal();
      else stickyRevealStartFrame = requestAnimationFrame(startStickyItemReveal);
    };
    stickyRevealStartFrame = requestAnimationFrame(waitForStickyItemLoader);
    type StackingCardsState = {
      count: number;
      start: number;
      end: number;
      clipBottom: number;
      cards: Array<HTMLElement | null>;
      progressBars: Array<HTMLElement | null>;
    };
    let stackingCardsStates: StackingCardsState[] = [];
    let stackingCardsNeedMeasure = true;
    const clampUnit = (value: number) => Math.max(0, Math.min(1, value));
    const clearStackingCardStyles = () => {
      for (const container of sourceRoot?.querySelectorAll<HTMLElement>(
        ".js-stacking-card-container",
      ) ?? []) {
        container.style.removeProperty("top");
        container.style.removeProperty("padding-bottom");
        container.querySelector<HTMLElement>(".js-stacking-card")?.style.removeProperty(
          "clip-path",
        );
        container.querySelector<HTMLElement>(".js-progress-bar")?.style.removeProperty(
          "transform",
        );
      }
    };
    const measureStackingCards = () => {
      const rootRect = scroller?.getBoundingClientRect() ?? {
        top: 0,
        height: window.innerHeight,
      };
      const currentScroll = scrollTop();
      stackingCardsStates = [];

      for (const block of sourceRoot?.querySelectorAll<HTMLElement>(
        ".ll-block--stacking-cards",
      ) ?? []) {
        const containers = [
          ...block.querySelectorAll<HTMLElement>(".js-stacking-card-container"),
        ];
        const count = containers.length;
        if (count < 2) continue;

        const cards = containers.map((container) =>
          container.querySelector<HTMLElement>(".js-stacking-card"),
        );
        const progressBars = containers.map((container) =>
          container.querySelector<HTMLElement>(".js-progress-bar"),
        );
        const padding =
          block.querySelector<HTMLElement>(".js-padding")?.getBoundingClientRect().height || 82;
        const cardHeight = cards[0]?.getBoundingClientRect().height ?? 0;
        if (cardHeight <= 0) continue;

        const scale = padding / 82;
        const step = 60 * scale;
        const stackOffset = Math.min(
          step / (count / (count - 1)),
          (rootRect.height - padding - cardHeight) / count,
        );
        const startOffset =
          (count * cardHeight - (cardHeight + count * stackOffset)) / (count - 1);
        const blockBounds = block.getBoundingClientRect();
        const blockTop = blockBounds.top - rootRect.top + currentScroll;
        const start = Math.round(blockTop - (padding + startOffset));
        const end = Math.round(
          blockTop +
            blockBounds.height -
            (padding + cardHeight + count * stackOffset),
        );
        if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) continue;

        for (const [index, container] of containers.entries()) {
          container.style.top = `${padding + step * index}px`;
          container.style.paddingBottom = `${step * (count - index - 1)}px`;
        }
        stackingCardsStates.push({
          count,
          start,
          end,
          clipBottom: (100 * (cardHeight - step)) / cardHeight,
          cards,
          progressBars,
        });
      }
    };
    const updateStackingCards = () => {
      const currentScroll = scrollTop();
      for (const state of stackingCardsStates) {
        const timelinePosition =
          clampUnit((currentScroll - state.start) / (state.end - state.start)) * state.count;
        for (let index = 0; index < state.count; index += 1) {
          const barProgress = clampUnit(timelinePosition - index);
          const clipProgress = clampUnit(timelinePosition - (index + 1));
          const progressBar = state.progressBars[index];
          if (progressBar) progressBar.style.transform = `scaleX(${barProgress})`;
          const card = state.cards[index];
          if (card && index < state.count - 1) {
            card.style.clipPath =
              `inset(0% 0% ${state.clipBottom * clipProgress}% 0%)`;
          }
        }
      }
    };
    const setStickyItemOpen = (item: HTMLElement, open: boolean, animate = true) => {
      const topPadding = item.querySelector<HTMLElement>(".js-top-padding");
      const titleToggle = item.querySelector<HTMLElement>(".js-title-toggle");
      const children = item.querySelector<HTMLElement>(".js-children-container");
      if (!topPadding || !titleToggle || !children) return;

      const previousMotion = stickyItemMotions.get(item);
      const currentlyDesiredOpen =
        previousMotion?.desiredOpen ?? item.dataset.replicaCollapsed !== "true";
      if (currentlyDesiredOpen === open) return;
      if (previousMotion?.frame) cancelAnimationFrame(previousMotion.frame);

      const token = (previousMotion?.token ?? 0) + 1;
      const motion: StickyItemMotion = { desiredOpen: open, frame: 0, token };
      stickyItemMotions.set(item, motion);

      const start = {
        topPadding: topPadding.getBoundingClientRect().height,
        title: titleToggle.getBoundingClientRect().height,
        children: children.hidden ? 0 : children.getBoundingClientRect().height,
        opacity: children.hidden
          ? 0
          : Number.parseFloat(getComputedStyle(children).opacity) || 0,
      };

      const previousInline = {
        topPadding: topPadding.style.height,
        title: titleToggle.style.height,
        children: children.style.height,
        opacity: children.style.opacity,
        hidden: children.hidden,
      };
      children.hidden = false;
      topPadding.style.removeProperty("height");
      titleToggle.style.removeProperty("height");
      children.style.removeProperty("height");
      children.style.removeProperty("opacity");
      const openTarget = {
        topPadding: topPadding.getBoundingClientRect().height,
        title: titleToggle.getBoundingClientRect().height,
        children: children.getBoundingClientRect().height,
      };
      titleToggle.style.height = "3.125rem";
      const closedTitleHeight = titleToggle.getBoundingClientRect().height;

      topPadding.style.height = previousInline.topPadding;
      titleToggle.style.height = previousInline.title;
      children.style.height = previousInline.children;
      children.style.opacity = previousInline.opacity;
      children.hidden = previousInline.hidden;

      children.hidden = false;
      topPadding.style.height = `${start.topPadding}px`;
      titleToggle.style.height = `${start.title}px`;
      children.style.height = `${start.children}px`;
      children.style.opacity = String(start.opacity);

      item.dataset.replicaCollapsed = open ? "false" : "true";
      titleToggle.setAttribute("aria-expanded", String(open));
      item.querySelector<HTMLElement>(".js-plus")?.classList.toggle("hidden", open);
      item.querySelector<HTMLElement>(".js-minus")?.classList.toggle("hidden", !open);
      if (open) stickyAddedAt.set(item, scrollTop());

      const previewVideo = item.querySelector<HTMLVideoElement>(
        ".js-showreel-preview video",
      );
      if (previewVideo) {
        if (open) playStickyPreview(previewVideo);
        else previewVideo.pause();
      }

      const target = open
        ? { ...openTarget, opacity: 1 }
        : { topPadding: 0, title: closedTitleHeight, children: 0, opacity: 0 };
      const applyProgress = (progress: number) => {
        const interpolate = (from: number, to: number) => from + (to - from) * progress;
        topPadding.style.height = `${interpolate(start.topPadding, target.topPadding)}px`;
        titleToggle.style.height = `${interpolate(start.title, target.title)}px`;
        children.style.height = `${interpolate(start.children, target.children)}px`;
        children.style.opacity = String(interpolate(start.opacity, target.opacity));
      };
      const finalize = () => {
        const currentMotion = stickyItemMotions.get(item);
        if (!currentMotion || currentMotion.token !== token) return;
        currentMotion.frame = 0;
        if (open) {
          topPadding.style.removeProperty("height");
          titleToggle.style.removeProperty("height");
          children.style.removeProperty("height");
          children.style.removeProperty("opacity");
          children.hidden = false;
        } else {
          topPadding.style.height = "0px";
          titleToggle.style.height = "3.125rem";
          children.style.height = "0px";
          children.style.opacity = "0";
          children.hidden = false;
        }
        scheduleScrollFurniture();
      };

      if (!animate || reducedMotion) {
        applyProgress(1);
        finalize();
        return;
      }

      const startedAt = performance.now();
      const renderFrame = (now: number) => {
        const currentMotion = stickyItemMotions.get(item);
        if (!effectActive || !currentMotion || currentMotion.token !== token) return;
        const linearProgress = Math.max(0, Math.min(1, (now - startedAt) / 350));
        const easedProgress = linearProgress === 1
          ? 1
          : 1 - 2 ** (-10 * linearProgress);
        applyProgress(easedProgress);
        scheduleScrollFurniture();
        if (linearProgress < 1) {
          currentMotion.frame = requestAnimationFrame(renderFrame);
        } else {
          finalize();
        }
      };
      motion.frame = requestAnimationFrame(renderFrame);
    };
    const collapseStickyItem = (item: HTMLElement) => {
      setStickyItemOpen(item, false);
    };
    const appendStickyItem = (container: HTMLElement) => {
      const item = container.querySelector<HTMLElement>(":scope > .js-sticky-item");
      if (!item) return;
      const open = item.dataset.replicaCollapsed !== "true";
      item.classList.remove("sticky");
      stickyStack.append(item);
      item.dataset.replicaCollapsed = String(!open);
      item.querySelector<HTMLElement>(".js-title-toggle")?.setAttribute(
        "aria-expanded",
        String(open),
      );
      const children = item.querySelector<HTMLElement>(".js-children-container");
      if (children && open) children.hidden = false;
      const previewVideo = item.querySelector<HTMLVideoElement>(
        ".js-showreel-preview video",
      );
      if (previewVideo) {
        stickyPreviewVideoObserver.unobserve(previewVideo);
        previewVideo.autoplay = true;
        previewVideo.controls = false;
        previewVideo.defaultMuted = true;
        previewVideo.muted = true;
        previewVideo.loop = true;
        previewVideo.playsInline = true;
        if (open) playStickyPreview(previewVideo);
        else previewVideo.pause();
      }
      stickyAddedAt.set(item, scrollTop());
      container.remove();
    };

    const instantContainer = pendingStickyContainers.find((container) =>
      container.querySelector('.js-sticky-item[data-instant="true"]'),
    );
    if (instantContainer && window.matchMedia("(min-width: 1000px)").matches) {
      appendStickyItem(instantContainer);
      pendingStickyContainers = pendingStickyContainers.filter(
        (container) => container !== instantContainer,
      );
    }

    const stickyButtons = [...document.querySelectorAll<HTMLElement>("#page .js-sticky-button")];
    const teamContainers = [
      ...document.querySelectorAll<HTMLElement>("#page .js-team-member-list-container"),
    ];
    const teamRows = teamContainers.flatMap((container) => [
      ...container.querySelectorAll<HTMLElement>(":scope > .js-member-item"),
    ]);
    let hoveredTeamRow: HTMLElement | null = null;
    let scrollActiveTeamRow: HTMLElement | null = null;
    const setActiveTeamRow = (activeRow: HTMLElement | null) => {
      for (const row of teamRows) {
        row.classList.toggle("is-replica-active", row === activeRow);
      }
    };
    const teamMouseEnterHandlers = new Map<HTMLElement, () => void>();
    const teamMouseLeaveHandlers = new Map<HTMLElement, () => void>();
    for (const row of teamRows) {
      const onMouseEnter = () => {
        hoveredTeamRow = row;
        setActiveTeamRow(row);
      };
      row.addEventListener("mouseenter", onMouseEnter);
      teamMouseEnterHandlers.set(row, onMouseEnter);
    }
    for (const container of teamContainers) {
      const onMouseLeave = () => {
        hoveredTeamRow = null;
        setActiveTeamRow(scrollActiveTeamRow);
      };
      container.addEventListener("mouseleave", onMouseLeave);
      teamMouseLeaveHandlers.set(container, onMouseLeave);
    }

    const heroExtended = document.querySelector<HTMLElement>("#page .ll-section--hero_extended");
    const pageFooter = document.querySelector<HTMLElement>("#page footer");
    let previousBottomRailState: boolean | null = null;
    const updateBottomRail = (rootRect: { top: number; height: number }) => {
      const heroBounds = heroExtended?.getBoundingClientRect();
      const footerBounds = pageFooter?.getBoundingClientRect();
      const heroActive = Boolean(
        heroBounds &&
          heroBounds.top <= rootRect.top + rootRect.height * 0.5 &&
          heroBounds.bottom >= rootRect.top + rootRect.height * 0.9,
      );
      const footerActive = Boolean(
        footerBounds &&
          footerBounds.bottom <= rootRect.top + rootRect.height * 1.1 &&
          footerBounds.bottom >= rootRect.top,
      );
      const visible = heroActive || footerActive;
      document.documentElement.dataset.bottomRail = visible ? "visible" : "hidden";
      if (visible === previousBottomRailState) return;
      previousBottomRailState = visible;
      window.dispatchEvent(new CustomEvent("ll:bottom-rail", { detail: visible }));
    };
    const headerRegionMap = new Map<
      HTMLElement,
      { region: HTMLElement; labels: string[]; icon: string }
    >();
    for (const block of document.querySelectorAll<HTMLElement>(
      '#page [data-component="blocks/backdrop_theme"], #page .ll-section[data-labels], #page footer[data-labels]',
    )) {
      const region = block.matches(".ll-section, footer")
        ? block
        : block.closest<HTMLElement>(".ll-section, footer") ?? block.parentElement ?? block;
      const labels = (block.dataset.labels ?? "").split("[/split/]").filter(Boolean);
      const icon = block.dataset.logo ?? "logo";
      const existing = headerRegionMap.get(region);
      if (!existing) {
        headerRegionMap.set(region, { region, labels, icon });
        continue;
      }
      if (existing.labels.length === 0 && labels.length > 0) existing.labels = labels;
      if (existing.icon === "logo" && icon !== "logo") existing.icon = icon;
    }
    const headerRegions = [...headerRegionMap.values()].map((region) => ({
      ...region,
      label:
        region.labels[
          Math.round(Math.random() * Math.max(0, region.labels.length - 1))
        ] ?? "",
    }));
    const defaultHeaderLabel = "";
    const defaultTheme = pageTheme?.dataset.theme === "light" ? "light" : "dark";
    let previousHeaderChrome = "";
    const updateHeaderChrome = () => {
      const rootRect = scroller?.getBoundingClientRect() ?? {
        top: 0,
        height: window.innerHeight,
      };
      const labelLine = rootRect.top + rootRect.height * 0.5;
      const iconStartLine = rootRect.top + rootRect.height * 0.45;
      const iconEndLine = rootRect.top + rootRect.height * 0.55;
      const labelRegion =
        headerRegions.find(({ labels, region }) => {
          const bounds = region.getBoundingClientRect();
          return labels.length > 0 && bounds.top <= labelLine && bounds.bottom >= labelLine;
        }) ??
        headerRegions.find(({ labels, region }) => {
          const bounds = region.getBoundingClientRect();
          return (
            labels.length > 0 &&
            bounds.top < rootRect.top + rootRect.height &&
            bounds.bottom > rootRect.top
          );
        });
      const iconRegion = headerRegions.find(({ icon, region }) => {
        const bounds = region.getBoundingClientRect();
        return (
          icon !== "logo" && bounds.top <= iconStartLine && bounds.bottom >= iconEndLine
        );
      });
      const label = labelRegion?.label ?? defaultHeaderLabel;
      const candidateIcon = iconRegion?.icon ?? "logo";
      const icon = ["logo", "stars", "star", "smile", "checker", "heart"].includes(
        candidateIcon,
      )
        ? candidateIcon
        : "logo";
      const themeRegion = headerRegions.find(({ region }) => {
        const bounds = region.getBoundingClientRect();
        return bounds.top <= labelLine && bounds.bottom >= labelLine;
      })?.region;
      const explicitTheme = themeRegion?.dataset.theme;
      const theme = explicitTheme === "light" || explicitTheme === "dark"
        ? explicitTheme
        : defaultTheme;
      const signature = `${label}:${icon}:${theme}`;
      if (signature === previousHeaderChrome) return;
      previousHeaderChrome = signature;
      window.dispatchEvent(
        new CustomEvent("ll:header-chrome", { detail: { label, icon, theme } }),
      );
    };
    let stickyFrame = 0;
    const updateScrollFurniture = () => {
      stickyFrame = 0;
      if (stackingCardsNeedMeasure) {
        measureStackingCards();
        stackingCardsNeedMeasure = false;
      }
      updateStackingCards();
      if (window.matchMedia("(min-width: 1000px)").matches) {
        for (const container of pendingStickyContainers) {
          if (
            container.isConnected &&
            container.getBoundingClientRect().top <= stickyStack.getBoundingClientRect().bottom
          ) {
            appendStickyItem(container);
          }
        }
        pendingStickyContainers = pendingStickyContainers.filter(
          (container) => container.isConnected,
        );
        for (const item of stickyStack.querySelectorAll<HTMLElement>(".js-sticky-item")) {
          const addedAt = stickyAddedAt.get(item) ?? scrollTop();
          if (Math.abs(scrollTop() - addedAt) > 800) collapseStickyItem(item);
        }
      }

      const rootRect = scroller?.getBoundingClientRect() ?? {
        top: 0,
        height: window.innerHeight,
      };
      const teamCenterLine = rootRect.top + rootRect.height * 0.5;
      scrollActiveTeamRow =
        teamRows.find((row) => {
          const bounds = row.getBoundingClientRect();
          return bounds.top <= teamCenterLine && bounds.bottom >= teamCenterLine;
        }) ?? null;
      if (!hoveredTeamRow) setActiveTeamRow(scrollActiveTeamRow);
      updateBottomRail(rootRect);

      const triggerLine = rootRect.top + rootRect.height * 0.8;
      for (const button of stickyButtons) {
        const list = button.closest(".ll-section")?.querySelector<HTMLElement>(".js-cases-list");
        const listRect = list?.getBoundingClientRect();
        const visible = Boolean(
          listRect && listRect.top <= triggerLine && listRect.bottom >= triggerLine,
        );
        button.classList.toggle("is-replica-visible", visible);
      }
      updateHeaderChrome();
    };
    scheduleScrollFurniture = () => {
      if (!stickyFrame) stickyFrame = requestAnimationFrame(updateScrollFurniture);
    };
    const scheduleScrollFurnitureResize = () => {
      stackingCardsNeedMeasure = true;
      scheduleScrollFurniture();
    };
    scroller?.addEventListener("scroll", scheduleScrollFurniture, { passive: true });
    window.addEventListener("resize", scheduleScrollFurnitureResize);
    updateScrollFurniture();
    void document.fonts?.ready.then(() => {
      if (!effectActive) return;
      stackingCardsNeedMeasure = true;
      scheduleScrollFurniture();
    });

    const workCategories = sourceRoot?.querySelector<HTMLElement>(".js-work-categories");
    const workCategoriesInner =
      workCategories?.querySelector<HTMLElement>(".js-inner-container");
    const workCategoryButtons = [
      ...(workCategories?.querySelectorAll<HTMLButtonElement>(".js-tag-item") ?? []),
    ];
    const workCaseItems = [
      ...(sourceRoot?.querySelectorAll<HTMLElement>(".js-cases-list .js-case-item") ?? []),
    ];
    const workFilterCount =
      workCategories?.querySelector<HTMLElement>(".js-filter-count");
    const workCategoryHandlers = new Map<HTMLButtonElement, (event: MouseEvent) => void>();
    let workCategoriesStartFrame = 0;

    const updateWorkFilterCount = (count: number) => {
      const label = `[ ${count} ]`;
      for (const text of workFilterCount?.querySelectorAll<HTMLElement>(".js-text-container") ?? []) {
        text.textContent = label;
        if (text.classList.contains("js-animation-target")) {
          text.dataset.replicaMonoOriginal = label;
        }
      }
    };

    const replaceWorkFilterUrl = (button: HTMLButtonElement) => {
      const url = new URL(window.location.href);
      const tag = button.dataset.tag ?? "all";
      if (tag === "all") url.searchParams.delete("type");
      else url.searchParams.set("type", button.dataset.slug ?? tag);
      window.history.replaceState(null, "", url);
    };

    const setActiveWorkFilter = (activeButton: HTMLButtonElement) => {
      for (const button of workCategoryButtons) {
        const active = button === activeButton;
        button.dataset.replicaActive = String(active);
        button.setAttribute("aria-pressed", String(active));
      }
    };

    const applyWorkFilter = (
      button: HTMLButtonElement,
      { updateUrl = true, resetScroll = true } = {},
    ) => {
      const tag = button.dataset.tag ?? "all";
      let visibleCount = 0;
      for (const caseItem of workCaseItems) {
        const visible = Boolean(caseItem.dataset[`tag${tag}`]);
        caseItem.classList.toggle("hidden", !visible);
        if (visible) visibleCount += 1;
      }

      setActiveWorkFilter(button);
      updateWorkFilterCount(visibleCount);
      if (updateUrl) replaceWorkFilterUrl(button);
      if (resetScroll && scroller) {
        scroller.scrollTo({ top: 1, behavior: "auto" });
        scroller.dispatchEvent(new Event("scroll"));
      }
      stackingCardsNeedMeasure = true;
      scheduleScrollFurniture();
    };

    if (workCategories && workCategoriesInner && workCategoryButtons.length > 0) {
      workCategories.setAttribute("aria-label", "Filter projects");
      workFilterCount?.setAttribute("aria-live", "polite");
      workCategories.style.pointerEvents = "none";
      workCategoriesInner.style.transformOrigin = "50% 50%";
      workCategoriesInner.style.transform = "translateY(100%) scale(0.96)";

      for (const button of workCategoryButtons) {
        button.type = "button";
        const label = [
          ...button.querySelectorAll<HTMLElement>(".js-animation-target"),
        ].find((text) => (text.dataset.replicaMonoOriginal ?? text.textContent ?? "").trim());
        button.setAttribute(
          "aria-label",
          (label?.dataset.replicaMonoOriginal ?? label?.textContent ?? button.dataset.tag ?? "")
            .trim(),
        );
        button.style.transform = "translateY(100%)";
        const handler = (event: MouseEvent) => {
          event.preventDefault();
          if (button.dataset.replicaActive === "true") return;
          applyWorkFilter(button);
        };
        button.addEventListener("click", handler);
        workCategoryHandlers.set(button, handler);
      }

      const url = new URL(window.location.href);
      const requestedType = url.searchParams.get("type")?.toLocaleLowerCase() ?? "";
      if (requestedType === "all") {
        url.searchParams.delete("type");
        window.history.replaceState(null, "", url);
      }
      const initialButton =
        workCategoryButtons.find((button) =>
          [button.dataset.slug, button.dataset.tag].some(
            (value) => value?.toLocaleLowerCase() === requestedType,
          ),
        ) ?? workCategoryButtons[0];
      applyWorkFilter(initialButton, { updateUrl: false, resetScroll: false });

      const showWorkCategories = () => {
        if (!effectActive || !workCategories.isConnected) return;
        workCategoriesInner.style.transition =
          "transform 650ms cubic-bezier(.165, .84, .44, 1)";
        for (const button of workCategoryButtons) {
          button.style.transition = "transform 650ms cubic-bezier(.16, 1, .3, 1)";
        }
        // Force the offscreen state to commit before starting the source's
        // simultaneous 650ms rail and chip entrance.
        void workCategoriesInner.offsetHeight;
        workCategories.style.pointerEvents = "auto";
        workCategoriesInner.style.transform = "translateY(0) scale(1)";
        for (const button of workCategoryButtons) button.style.transform = "translateY(0)";
        workCategories.dataset.replicaVisible = "true";
      };

      const waitForWorkCategoriesLoader = () => {
        const loader = sourceRoot
          ?.closest(".replica-shell")
          ?.querySelector<HTMLElement>(".replica-loader");
        if (loader?.isConnected) {
          workCategoriesStartFrame = requestAnimationFrame(waitForWorkCategoriesLoader);
          return;
        }
        showWorkCategories();
      };
      workCategoriesStartFrame = requestAnimationFrame(waitForWorkCategoriesLoader);
    }

    const setContactCameraActive = (active: boolean) => {
      const section = document.querySelector<HTMLElement>("#page .ll-section--contact");
      if (!section) return;
      const content = section.querySelector<HTMLElement>(":scope > .ll-container[data-component='blocks/backdrop_theme']");
      const cameraVideo = content?.querySelector<HTMLVideoElement>(".js-video-room-backdrop-video-item");
      const revert = section.querySelector<HTMLElement>(".js-contact-revert-container");
      section.dataset.replicaCameraActive = active ? "true" : "false";
      for (const child of content?.children ?? []) {
        if (child === cameraVideo) continue;
        (child as HTMLElement).style.transition = "opacity 450ms cubic-bezier(.16, 1, .3, 1)";
        (child as HTMLElement).style.opacity = active ? "0" : "";
        (child as HTMLElement).style.pointerEvents = active ? "none" : "";
      }
      if (cameraVideo) {
        Object.assign(cameraVideo.style, active
          ? { height: "100%", inset: "0", opacity: "1", position: "absolute", width: "100%" }
          : { height: "", inset: "", opacity: "", position: "", width: "" });
        cameraVideo.muted = true;
        if (active) void cameraVideo.play().catch(() => undefined);
        else cameraVideo.pause();
      }
      if (revert) {
        revert.style.transition = "opacity 450ms cubic-bezier(.16, 1, .3, 1)";
        if (active) {
          revert.style.setProperty("opacity", "1", "important");
          revert.style.setProperty("pointer-events", "auto", "important");
        } else {
          revert.style.removeProperty("opacity");
          revert.style.removeProperty("pointer-events");
        }
      }
    };

    const sliderInputHandler = (event: Event) => {
      const slider = event.target instanceof HTMLInputElement
        ? event.target.closest<HTMLInputElement>(".js-grid-size-slider")
        : null;
      if (!slider) return;
      const minimum = Number(slider.min || 0);
      const maximum = Number(slider.max || 100);
      const value = Number(slider.value);
      const progress = maximum === minimum ? 0 : (value - minimum) / (maximum - minimum);
      const thumb = slider.parentElement?.querySelector<HTMLElement>(".js-slider-thumb > div");
      if (thumb) thumb.style.left = `calc(${progress * 100}% - ${progress * 8}px)`;
    };
    document.addEventListener("input", sliderInputHandler);

    const clickHandler = (event: MouseEvent) => {
      const target = event.target as HTMLElement | null;
      const awardsToggle = target?.closest<HTMLButtonElement>(".js-mobile-toggle-button");
      if (awardsToggle) {
        event.preventDefault();
        const section = awardsToggle.closest<HTMLElement>(".ll-section--awards");
        const content = section?.querySelector<HTMLElement>(".js-mobile-awards-content");
        if (content) {
          const opening = content.dataset.replicaExpanded !== "true";
          content.dataset.replicaExpanded = opening ? "true" : "false";
          content.style.transition = "height 500ms cubic-bezier(.16, 1, .3, 1)";
          content.style.height = opening ? `${content.scrollHeight}px` : "0px";
          awardsToggle.setAttribute("aria-expanded", String(opening));
          awardsToggle.querySelector(".js-plus")?.classList.toggle("hidden", opening);
          awardsToggle.querySelector(".js-minus")?.classList.toggle("hidden", !opening);
        }
      }

      const cameraActivate = target?.closest(".js-video-room-toggle-button, .js-mobile-video-room-button");
      if (cameraActivate) {
        event.preventDefault();
        setContactCameraActive(true);
      }
      if (target?.closest(".js-revert-to-contact-button")) {
        event.preventDefault();
        setContactCameraActive(false);
      }

      const appearance = target?.closest<HTMLButtonElement>(".js-dark, .js-light");
      if (appearance) {
        const light = appearance.classList.contains("js-light");
        const settings = appearance.closest<HTMLElement>(".js-settings-container");
        const indicator = settings?.querySelector<HTMLElement>(".js-active-theme");
        const section = appearance.closest<HTMLElement>(".ll-section--contact");
        if (indicator) indicator.style.left = light ? "calc(50% + 2px)" : "2px";
        if (section) section.dataset.replicaAppearance = light ? "light" : "dark";
        appearance.parentElement?.querySelectorAll<HTMLButtonElement>(".js-dark, .js-light")
          .forEach((button) => button.setAttribute("aria-pressed", String(button === appearance)));
      }

      const titleToggle = target?.closest<HTMLElement>(".js-title-toggle");
      if (titleToggle) {
        const item = titleToggle.closest<HTMLElement>(
          ".js-sticky-item, .js-settings-container",
        );
        const children = item?.querySelector<HTMLElement>(".js-children-container");
        if (item && children) {
          if (item.classList.contains("js-settings-container")) {
            const willOpen = children.hidden;
            children.hidden = !willOpen;
            item.dataset.replicaCollapsed = willOpen ? "false" : "true";
            const state = titleToggle.lastElementChild;
            if (state) state.textContent = willOpen ? "( - )" : "( + )";
          } else {
            setStickyItemOpen(item, item.dataset.replicaCollapsed === "true");
          }
        }
      }

      const reelTrigger = target?.closest(".js-toggle-showreel, .js-showreel-mobile-toggle");
      if (reelTrigger) {
        event.preventDefault();
        window.dispatchEvent(new CustomEvent("ll:open-overlay", { detail: "reel" }));
      }

      const pitchdeckTrigger = target?.closest(
        ".js-open-pitchdeck-sticky, [data-open-pitchdeck]",
      );
      if (pitchdeckTrigger) {
        event.preventDefault();
        window.dispatchEvent(new CustomEvent("ll:open-overlay", { detail: "pitchdeck" }));
      }

      const formTrigger = target?.closest('a[href="#form"], [data-open-form]');
      if (formTrigger) {
        event.preventDefault();
        window.dispatchEvent(new CustomEvent("ll:open-overlay", { detail: "brief" }));
      }

      const calendarTrigger = target?.closest('a[href="#cal"], [data-cal-link]');
      if (calendarTrigger) {
        event.preventDefault();
        window.open("https://cal.com/lamalama/introduction", "_blank", "noopener,noreferrer");
      }
    };

    document.addEventListener("click", clickHandler);
    return () => {
      effectActive = false;
      delete document.documentElement.dataset.sourceReady;
      videoObserver.disconnect();
      stickyPreviewVideoObserver.disconnect();
      for (const cleanupLogoMarquee of logoMarqueeCleanups) cleanupLogoMarquee();
      cleanupSourceButtons();
      cleanupCaseItems();
      if (stickyFrame) cancelAnimationFrame(stickyFrame);
      if (stickyRevealStartFrame) cancelAnimationFrame(stickyRevealStartFrame);
      if (workCategoriesStartFrame) cancelAnimationFrame(workCategoriesStartFrame);
      for (const [button, handler] of workCategoryHandlers) {
        button.removeEventListener("click", handler);
      }
      for (const motion of stickyItemMotions.values()) {
        if (motion.frame) cancelAnimationFrame(motion.frame);
        motion.token += 1;
      }
      stickyItemMotions.clear();
      scroller?.removeEventListener("scroll", scheduleScrollFurniture);
      window.removeEventListener("resize", scheduleScrollFurnitureResize);
      clearStackingCardStyles();
      for (const [row, handler] of teamMouseEnterHandlers) {
        row.removeEventListener("mouseenter", handler);
      }
      for (const [container, handler] of teamMouseLeaveHandlers) {
        container.removeEventListener("mouseleave", handler);
      }
      delete document.documentElement.dataset.bottomRail;
      for (const video of stickyPreviewVideos) video.pause();
      stickyStack.remove();
      document.removeEventListener("input", sliderInputHandler);
      document.removeEventListener("click", clickHandler);
    };
  }, [markup, route]);

  useLayoutEffect(() => {
    if (!markup || !previewTarget) return;
    const root = sourceRootRef.current;
    if (!root) return;

    let cancelled = false;
    let frame = 0;
    let settleTimer = 0;

    const resolveTarget = () => {
      const familyRoots = previewTarget.family
        ? [...root.querySelectorAll<HTMLElement>(`[data-component="${CSS.escape(previewTarget.family)}"]`)]
        : [];
      const familyRoot = previewTarget.family ? familyRoots[previewTarget.occurrence ?? 0] : root;
      if (!familyRoot) return null;
      if (!previewTarget.selector) return familyRoot;
      const matches: HTMLElement[] = [];
      if (familyRoot.matches(previewTarget.selector)) matches.push(familyRoot);
      for (const candidate of familyRoot.querySelectorAll<HTMLElement>(previewTarget.selector)) {
        if (candidate !== familyRoot) matches.push(candidate);
      }
      return matches[previewTarget.selectorOccurrence ?? 0] ?? null;
    };

    const positionTarget = async () => {
      if (document.fonts?.ready) await document.fonts.ready;
      if (cancelled) return;
      frame = requestAnimationFrame(() => {
        frame = requestAnimationFrame(() => {
          const target = resolveTarget();
          if (!target || cancelled) return;
          target.dataset.componentPreviewTarget = "true";
          if (previewTarget.state === "visible") {
            target.style.setProperty("opacity", "1", "important");
            target.style.setProperty("pointer-events", "auto", "important");
            target.style.setProperty("visibility", "visible", "important");
          }
          if (previewTarget.state === "media-visible") {
            for (const media of target.querySelectorAll<HTMLElement>("img, video")) {
              media.style.setProperty("opacity", "1", "important");
              media.style.setProperty("visibility", "visible", "important");
            }
          }
          if (previewTarget.state === "expanded") {
            const disclosure = target.closest<HTMLElement>(".js-settings-container, .js-sticky-item") ?? target;
            const children = disclosure.querySelector<HTMLElement>(".js-children-container");
            if (children) children.hidden = false;
            disclosure.dataset.replicaCollapsed = "false";
          }
          const scroller = root.querySelector<HTMLElement>("#page .ll-scroller") ?? root;
          const viewport = scroller.getBoundingClientRect();
          const bounds = target.getBoundingClientRect();
          const inset = bounds.height < viewport.height * .72
            ? Math.max(16, (viewport.height - bounds.height) / 2)
            : 0;
          const nextTop = Math.max(0, scroller.scrollTop + bounds.top - viewport.top - inset);
          scroller.scrollTo({ top: nextTop, behavior: "auto" });
          scroller.dispatchEvent(new Event("scroll"));
          if (previewTarget.state === "hover") {
            target.dispatchEvent(new MouseEvent("mouseenter", { bubbles: false }));
          }
          settleTimer = window.setTimeout(() => {
            if (!cancelled) onPreviewReady?.(target);
          }, 120);
        });
      });
    };

    void positionTarget();
    return () => {
      cancelled = true;
      if (frame) cancelAnimationFrame(frame);
      if (settleTimer) window.clearTimeout(settleTimer);
    };
  }, [
    markup,
    onPreviewReady,
    previewTarget,
    route,
  ]);

  if (!markup) {
    return (
      <main className="replica-loading" aria-label="Loading page">
        <span>100%</span>
      </main>
    );
  }

  return (
    <div
      className="source-page"
      dangerouslySetInnerHTML={{ __html: markup }}
      ref={sourceRootRef}
    />
  );
}
