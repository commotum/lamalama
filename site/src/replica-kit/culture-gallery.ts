// In About the progress rule follows the scroller. In Services it sits
// inside the same grid cell, so only the inner row should scroll.
function prepareSwipe(row: HTMLElement, label: string) {
  const count = row.querySelectorAll(".ll-swiper-slide").length;
  const container = row.parentElement!;
  const update = () => {
    if (!row.clientWidth) return;
    const offset = row.scrollLeft / Math.max(1, row.scrollWidth - row.clientWidth);
    container.style.setProperty("--strip-progress", String((1 + clamp(offset) * (count - 1)) / Math.max(1, count)));
  };
  row.tabIndex = 0;
  row.setAttribute("role", "region");
  row.setAttribute("aria-label", label);
  row.addEventListener("scroll", update, { passive: true });
  return { update, dispose: () => row.removeEventListener("scroll", update) };
}

const clamp = (value: number) => Math.max(0, Math.min(1, value));

// The capture has no motion runtime. Restore both desktop scroll-driven
// movement and touch scrolling using the captured slide geometry.
export function prepareGalleryStrips(scroller: HTMLElement) {
  const gallery = scroller.querySelector<HTMLElement>(".ll-section--gallery");
  const strip = gallery?.querySelector<HTMLElement>(".js-image-slider");
  const progress = gallery?.querySelector<HTMLElement>(".js-progress-line");
  const photos = scroller.querySelector<HTMLElement>(".ll-block--mobile-gallery-images .js-swiper");
  const services = scroller.querySelector<HTMLElement>(".js-swiper > .swiper-wrapper:has(.ll-block--service-card)");
  if (!strip && !photos && !services) return null;
  const swipe = photos ? prepareSwipe(photos, "Studio photos") : services ? prepareSwipe(services, "Services") : null;

  return {
    update() {
      if (!gallery || !strip?.offsetWidth) return swipe?.update();
      const viewport = scroller.clientHeight;
      const bounds = gallery.getBoundingClientRect();
      const y = scroller.getBoundingClientRect().top - bounds.top;
      const padding = parseFloat(getComputedStyle(gallery).paddingTop);
      // Each photo owns half a viewport of vertical travel. The leading
      // blank space brings the first photo in as the section approaches.
      const travel = viewport * (strip.children.length + 1) / 2;
      const fraction = clamp((y + viewport - padding) / Math.max(1, travel));
      strip.style.transform = `translate3d(${-100 * fraction}%, 0, 0)`;
      if (progress) progress.style.transform = `scaleX(${clamp(y / Math.max(1, bounds.height - viewport))})`;
    },
    dispose() {
      swipe?.dispose();
    },
  };
}
