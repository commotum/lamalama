import { useCallback, useEffect, useMemo, useState } from "react";
import { prepareReel } from "@/src/components/reel";
import { categoryLabel, parseArgs, readValues, type Control, type Value, type Values } from "./controls";

// The inspector exchanges only a schema and primitive prop values. The frame
// owns rendering, including when the same story is opened outside the library.
export function usePreviewControls(controls: Control[], initial?: string) {
  const [args, setArgs] = useState(() => parseArgs(initial ?? null));
  useEffect(() => {
    if (window.parent === window) return;
    const publish = () => window.parent.postMessage({ type: "library:controls", controls }, location.origin);
    const listen = (event: MessageEvent) => {
      if (event.source !== window.parent || event.origin !== location.origin) return;
      if (event.data?.type === "library:discover") publish();
      if (event.data?.type === "library:props" && event.data.args && typeof event.data.args === "object") {
        setArgs(event.data.args);
      }
    };
    window.addEventListener("message", listen);
    publish();
    return () => window.removeEventListener("message", listen);
  }, [controls]);
  const values = useMemo(() => readValues(controls, args), [controls, args]);
  const change = useCallback((key: string, value: Value) => {
    setArgs((current) => ({ ...current, [key]: value }));
    if (window.parent !== window) window.parent.postMessage({ type: "library:change-prop", key, value }, location.origin);
  }, []);
  return [values, change] as const;
}

function setInteractiveState(target: HTMLElement, state: string) {
  if (target.matches(".js-case-item")) {
    const opened = ["opening", "open"].includes(target.dataset.replicaCaseState ?? "");
    if (opened !== (state === "Expanded") && !target.classList.contains("is-replica-case-mobile")) target.click();
  } else if (target.matches(".js-mobile-toggle-button")) {
    if ((state === "Expanded") !== (target.getAttribute("aria-expanded") === "true")) target.click();
  } else if (target.matches(".js-sticky-item")) {
    if ((state === "Collapsed") !== (target.dataset.replicaCollapsed === "true")) {
      target.querySelector<HTMLElement>(".js-title-toggle")?.click();
    }
  }

  target.dataset.previewState = state;
  if (state === "Disabled") {
    target.setAttribute("aria-disabled", "true");
    target.inert = true;
  }
  if (state === "Focus") target.dispatchEvent(new FocusEvent("focus"));
  if (state === "Hover" || state === "Pressed") {
    target.dispatchEvent(new MouseEvent("mouseenter"));
  }
  return () => {
    if (state === "Disabled") {
      target.removeAttribute("aria-disabled");
      target.inert = false;
    }
    if (state === "Focus") target.dispatchEvent(new FocusEvent("blur"));
    if (state === "Hover" || state === "Pressed") {
      const parent = target.closest(".js-team-member-list-container") ?? target;
      parent.dispatchEvent(new MouseEvent("mouseleave"));
    }
    delete target.dataset.previewState;
  };
}

export function usePreviewEffects(target: HTMLElement | null, values: Values) {
  const { state, playing, muted, loop, controls, speed, position, camera, grid, appearance, settings } = values;
  useEffect(() => {
    const index = target?.closest("[data-preview-parent]");
    if (!index || !values.category) return;
    const buttons = index.querySelectorAll<HTMLElement>(".js-work-categories .js-tag-item");
    const selected = [...buttons].find((button) => categoryLabel(button) === values.category);
    if (selected && selected.getAttribute("aria-pressed") !== "true") selected.click();
  }, [target, values.category]);

  useEffect(() => {
    // Opening the parent should keep the selected card visible in its swipe row.
    const row = target?.closest<HTMLElement>(".swiper-wrapper");
    if (!target?.matches(".ll-block--service-card") || !row?.firstElementChild) return;
    row.scrollLeft = target.getBoundingClientRect().left - row.firstElementChild.getBoundingClientRect().left;
  }, [target]);

  useEffect(() => {
    const card = target?.closest<HTMLElement>(".js-case-item");
    if (!card || card === target || card.classList.contains("is-replica-case-mobile")) return;
    if (target?.matches(".js-description") && card.dataset.replicaCaseState === "closed") card.click();
    if (target?.matches(".js-view-hover")) card.dispatchEvent(new MouseEvent("mouseenter"));
  }, [target]);
  useEffect(() => {
    if (!target || typeof state !== "string") return;
    return setInteractiveState(target, state);
  }, [target, state]);

  useEffect(() => {
    if (!target || typeof playing !== "boolean") return;
    const videos = target.matches("video") ? [target as HTMLVideoElement] : [...target.querySelectorAll("video")];
    const pause = (event: Event) => (event.target as HTMLVideoElement).pause();
    for (const video of videos) {
      // Server-rendered videos may start loading before React attaches the
      // frame's loadstart listener. Cover them when the inspector connects.
      void prepareReel(video);
      if (typeof loop === "boolean") video.loop = loop;
      if (typeof controls === "boolean" && !video.matches(".replica-video-modal__video")) video.controls = controls;
      if (typeof muted === "boolean") video.muted = muted;
      if (typeof speed === "number") video.playbackRate = speed;
      if (!playing) {
        video.pause();
        if (!video.matches(".replica-video-modal__video")) video.addEventListener("play", pause);
      } else if (video.getClientRects().length && video.getBoundingClientRect().top < window.innerHeight &&
        video.getBoundingClientRect().bottom > 0) {
        void video.play().catch(() => undefined);
      }
    }
    return () => videos.forEach((video) => video.removeEventListener("play", pause));
  }, [target, playing, muted, loop, speed, controls]);

  useEffect(() => {
    if (!target || typeof position !== "number") return;
    const video = target.querySelector("video");
    if (!video) return;
    const seek = () => { if (Number.isFinite(video.duration)) video.currentTime = video.duration * position / 100; };
    if (video.readyState >= HTMLMediaElement.HAVE_METADATA) seek();
    video.addEventListener("loadedmetadata", seek);
    return () => video.removeEventListener("loadedmetadata", seek);
  }, [target, position]);

  useEffect(() => {
    if (!target || typeof camera !== "string") return;
    const section = document.querySelector<HTMLElement>(".ll-section--contact");
    if (section && (section.dataset.replicaCameraActive === "true") !== (camera === "Active")) {
      section.querySelector<HTMLElement>(camera === "Active" ? ".js-video-room-toggle-button" : ".js-revert-to-contact-button")?.click();
    }
  }, [target, camera]);

  useEffect(() => {
    if (!target || typeof settings !== "boolean") return;
    const panel = document.querySelector<HTMLElement>(".js-settings-container");
    const children = panel?.querySelector<HTMLElement>(".js-children-container");
    const toggle = panel?.querySelector<HTMLButtonElement>(".js-title-toggle");
    if (toggle && children) {
      if (children.hidden === settings) toggle.click();
      toggle.setAttribute("aria-expanded", String(settings));
      if (toggle.lastElementChild) toggle.lastElementChild.textContent = settings ? "( - )" : "( + )";
    }
  }, [target, settings]);

  useEffect(() => {
    if (!target || typeof grid !== "number") return;
    const slider = document.querySelector<HTMLInputElement>(".js-grid-size-slider");
    if (slider) {
      slider.closest<HTMLElement>(".ll-section--contact")?.style.setProperty("--preview-grid", `${grid}px`);
      slider.value = String(grid);
      slider.dispatchEvent(new Event("input", { bubbles: true }));
    }
  }, [target, grid]);

  useEffect(() => {
    if (!target || !appearance) return;
    document.querySelector<HTMLElement>(appearance === "Dark" ? ".js-dark" : ".js-light")?.click();
  }, [target, appearance]);

  useEffect(() => {
    if (!target) return;
    if (typeof values.opacity === "number") target.style.setProperty("opacity", String(values.opacity / 100), "important");
    if (typeof values.scale === "number") target.style.setProperty("scale", String(values.scale / 100));
    if (values.marquee !== undefined) {
      const track = target.matches(".js-marquee-container") ? target : target.querySelector<HTMLElement>(".js-marquee-container");
      if (track) {
        track.setAttribute("data-preview-motion", !values.marquee ? "paused" : values.reverse ? "reverse" : "default");
      }
    }
  }, [target, values]);
}

// Mirror real interactions after the site's own document listeners run. A
// programmatic click from the inspector must never echo back to the parent.
export function usePreviewInteractions(target: HTMLElement | null, change: (key: string, value: Value) => void) {
  useEffect(() => {
    if (!target) return;
    const onClick = (event: MouseEvent) => {
      if (!event.isTrusted || !(event.target instanceof Element)) return;
      const node = event.target;
      if (target.matches(".js-tag-item") && target.contains(node)) {
        change("state", target.getAttribute("aria-pressed") === "true" ? "Default" : "Selected");
      }
      const category = node.closest<HTMLElement>('[data-preview-parent] .js-work-categories .js-tag-item');
      if (category) change("category", categoryLabel(category));
      // Play and mute replace their keyed buttons while handling a click.
      // The original event path still identifies the button after that swap.
      const video = target.querySelector<HTMLVideoElement>(".replica-video-modal video");
      if (video && event.composedPath().some((item) => item instanceof Element &&
        item.matches(".replica-video-control-label, .replica-video-modal__video"))) {
        change("playing", !video.paused);
        change("muted", video.muted);
      }
      if (node.closest(".js-video-room-toggle-button, .js-mobile-video-room-button")) change("camera", "Active");
      if (node.closest(".js-revert-to-contact-button")) change("camera", "Inactive");
      if (node.closest(".js-dark, .js-light")) change("appearance", node.closest(".js-dark") ? "Dark" : "Light");
      const settings = node.closest(".js-settings-container .js-title-toggle")?.closest<HTMLElement>(".js-settings-container");
      if (settings) change("settings", settings.dataset.replicaCollapsed === "false");
      if (target.matches(".js-sticky-item") && node.closest(".js-title-toggle")?.closest(".js-sticky-item") === target) {
        change("state", target.dataset.replicaCollapsed === "true" ? "Collapsed" : "Expanded");
      }
      if (target.matches(".js-mobile-toggle-button") && target.contains(node) && !target.closest(".preview-fragment")) {
        change("state", target.getAttribute("aria-expanded") === "true" ? "Expanded" : "Collapsed");
      }
      if (target.matches(".js-case-item") && target.contains(node) && !target.classList.contains("is-replica-case-mobile")) {
        change("state", ["opening", "open"].includes(target.dataset.replicaCaseState ?? "") ? "Expanded" : "Collapsed");
      }
    };
    const onInput = (event: Event) => {
      const input = event.target;
      if (event.isTrusted && input instanceof HTMLInputElement && input.matches(".js-grid-size-slider")) {
        change("grid", input.valueAsNumber);
      }
    };
    window.addEventListener("click", onClick);
    window.addEventListener("input", onInput);
    return () => {
      window.removeEventListener("click", onClick);
      window.removeEventListener("input", onInput);
    };
  }, [target, change]);
}
