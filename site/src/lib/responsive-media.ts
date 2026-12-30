import responsiveMediaManifest from "@/src/data/responsive-media.generated.json";
import {
  resolveResponsiveMediaSlotWidth,
  selectResponsiveMediaCandidate,
} from "@/src/lib/responsive-media-core.mjs";

export { resolveResponsiveMediaSlotWidth, selectResponsiveMediaCandidate };

export type ResponsiveMediaCandidate = readonly [
  descriptorWidth: number,
  intrinsicWidth: number,
  intrinsicHeight: number,
];

type OriginalAspectRatio = { value: string; priority: string };

/**
 * Reproduces the source site's selected srcset candidate geometry without
 * allowing any production media URL into the browser runtime.
 */
export function applyResponsiveMediaAspectMetadata(root: HTMLElement) {
  const originals = new Map<HTMLImageElement, OriginalAspectRatio>();
  let resizeFrame = 0;

  const apply = () => {
    resizeFrame = 0;
    const viewportWidth = window.innerWidth;
    const viewportHeight = window.innerHeight;
    const rootFontSize = Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    const devicePixelRatio = window.devicePixelRatio || 1;

    for (const image of root.querySelectorAll<HTMLImageElement>(
      'img.ll-part--webgl-image[src^="/source-media/"]',
    )) {
      const source = image.getAttribute("src");
      if (!source) continue;
      const pathname = new URL(source, window.location.href).pathname;
      const candidates = (
        responsiveMediaManifest.files as unknown as Record<
          string,
          readonly ResponsiveMediaCandidate[]
        >
      )[pathname];
      if (!candidates) continue;

      const slotWidth = resolveResponsiveMediaSlotWidth(
        image.getAttribute("sizes"),
        viewportWidth,
        viewportHeight,
        rootFontSize,
        (condition) => window.matchMedia(condition).matches,
      );
      const candidate = selectResponsiveMediaCandidate(candidates, slotWidth, devicePixelRatio);
      if (!candidate) continue;

      if (!originals.has(image)) {
        originals.set(image, {
          value: image.style.getPropertyValue("aspect-ratio"),
          priority: image.style.getPropertyPriority("aspect-ratio"),
        });
      }
      image.style.setProperty("aspect-ratio", `${candidate[1]} / ${candidate[2]}`);
    }
  };

  const scheduleApply = () => {
    if (!resizeFrame) resizeFrame = requestAnimationFrame(apply);
  };

  apply();
  window.addEventListener("resize", scheduleApply, { passive: true });

  return () => {
    window.removeEventListener("resize", scheduleApply);
    if (resizeFrame) cancelAnimationFrame(resizeFrame);
    for (const [image, original] of originals) {
      if (original.value) {
        image.style.setProperty("aspect-ratio", original.value, original.priority);
      } else {
        image.style.removeProperty("aspect-ratio");
      }
    }
  };
}
