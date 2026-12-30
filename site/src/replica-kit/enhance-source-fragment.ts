import type {
  ReplicaFragmentCallbacks,
  ReplicaHeaderChrome,
  ReplicaHeaderIcon,
  ReplicaKitConfig,
} from "./types";
import { enhanceCaseItems } from "./enhance-case-items";
import { enhanceSourceButtons } from "./enhance-source-buttons";

const headerIcons = new Set<ReplicaHeaderIcon>([
  "logo",
  "stars",
  "star",
  "smile",
  "checker",
  "heart",
]);

export type SourceFragmentEnhancerOptions = ReplicaFragmentCallbacks & {
  config: ReplicaKitConfig;
};

export function enhanceSourceFragment(
  root: HTMLElement,
  { config, onBottomRailChange, onCalendarRequest, onHeaderChrome, onOpenOverlay, onReady }: SourceFragmentEnhancerOptions,
) {
  const cleanup: Array<() => void> = [];
  const scroller = root.querySelector<HTMLElement>(".ll-scroller") ?? root;

  for (const settings of root.querySelectorAll<HTMLElement>(".js-settings-container")) {
    const children = settings.querySelector<HTMLElement>(".js-children-container");
    if (children) children.hidden = true;
    settings.dataset.replicaCollapsed = "true";
  }

  cleanup.push(
    enhanceSourceButtons(root),
  );

  cleanup.push(
    enhanceCaseItems(root, {
      onLayoutChange: () => scroller.dispatchEvent(new Event("scroll")),
    }),
  );

  const videos = [...root.querySelectorAll<HTMLVideoElement>("video")];
  let videoObserver: IntersectionObserver | null = null;
  if (typeof IntersectionObserver !== "undefined") {
    videoObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const video = entry.target as HTMLVideoElement;
          if (entry.isIntersecting) void video.play().catch(() => undefined);
          else video.pause();
        }
      },
      { root: scroller === root ? null : scroller, rootMargin: "30% 0px", threshold: 0.01 },
    );
  }
  for (const video of videos) {
    video.autoplay = true;
    video.muted = true;
    video.loop = true;
    video.playsInline = true;
    video.preload = "auto";
    // Captured source markup intentionally ships with preload="none" because
    // the original runtime promotes videos as they enter its WebGL pipeline.
    // Isolated fragments do not run that pipeline, so start native loading
    // here and let the observer pause media that leaves the specimen viewport.
    video.load();
    videoObserver?.observe(video);
    if (!videoObserver) void video.play().catch(() => undefined);
  }
  cleanup.push(() => videoObserver?.disconnect());

  const teamContainers = [...root.querySelectorAll<HTMLElement>(".js-team-member-list-container")];
  const teamRows = teamContainers.flatMap((container) => [
    ...container.querySelectorAll<HTMLElement>(":scope > .js-member-item"),
  ]);
  let hoveredTeamRow: HTMLElement | null = null;
  let scrollActiveTeamRow: HTMLElement | null = null;
  const setActiveTeamRow = (active: HTMLElement | null) => {
    for (const row of teamRows) row.classList.toggle("is-replica-active", row === active);
  };
  for (const row of teamRows) {
    const enter = () => {
      hoveredTeamRow = row;
      setActiveTeamRow(row);
    };
    row.addEventListener("mouseenter", enter);
    cleanup.push(() => row.removeEventListener("mouseenter", enter));
  }
  for (const container of teamContainers) {
    const leave = () => {
      hoveredTeamRow = null;
      setActiveTeamRow(scrollActiveTeamRow);
    };
    container.addEventListener("mouseleave", leave);
    cleanup.push(() => container.removeEventListener("mouseleave", leave));
  }

  const regions = [
    ...root.querySelectorAll<HTMLElement>(
      '[data-component="blocks/backdrop_theme"], .ll-section[data-labels], footer[data-labels]',
    ),
  ];
  const hero = root.querySelector<HTMLElement>(".ll-section--hero_extended");
  const footer = root.querySelector<HTMLElement>("footer");
  let previousChrome = "";
  let previousRail: boolean | null = null;
  let frame = 0;

  const updateScrollState = () => {
    frame = 0;
    const viewport = scroller.getBoundingClientRect();
    const center = viewport.top + viewport.height * 0.5;

    scrollActiveTeamRow =
      teamRows.find((row) => {
        const bounds = row.getBoundingClientRect();
        return bounds.top <= center && bounds.bottom >= center;
      }) ?? null;
    if (!hoveredTeamRow) setActiveTeamRow(scrollActiveTeamRow);

    if (onHeaderChrome) {
      const activeRegion = regions.find((region) => {
        const bounds = region.getBoundingClientRect();
        return bounds.top <= center && bounds.bottom >= center;
      });
      const labels = (activeRegion?.dataset.labels ?? "").split("[/split/]").filter(Boolean);
      const candidateIcon = activeRegion?.dataset.logo ?? "logo";
      const chrome: ReplicaHeaderChrome = {
        label: labels[0] ?? "",
        icon: headerIcons.has(candidateIcon as ReplicaHeaderIcon)
          ? (candidateIcon as ReplicaHeaderIcon)
          : "logo",
        theme: activeRegion?.dataset.theme === "light" ? "light" : "dark",
      };
      const signature = `${chrome.label}:${chrome.icon}:${chrome.theme}`;
      if (signature !== previousChrome) {
        previousChrome = signature;
        onHeaderChrome(chrome);
      }
    }

    if (onBottomRailChange) {
      const heroBounds = hero?.getBoundingClientRect();
      const footerBounds = footer?.getBoundingClientRect();
      const visible = Boolean(
        (heroBounds && heroBounds.top <= center && heroBounds.bottom >= viewport.bottom - viewport.height * 0.1) ||
          (footerBounds && footerBounds.bottom <= viewport.bottom + viewport.height * 0.1 && footerBounds.bottom >= viewport.top),
      );
      if (visible !== previousRail) {
        previousRail = visible;
        onBottomRailChange(visible);
      }
    }
  };

  const scheduleUpdate = () => {
    if (!frame) frame = requestAnimationFrame(updateScrollState);
  };
  scroller.addEventListener("scroll", scheduleUpdate, { passive: true });
  window.addEventListener("resize", scheduleUpdate);
  cleanup.push(() => {
    if (frame) cancelAnimationFrame(frame);
    scroller.removeEventListener("scroll", scheduleUpdate);
    window.removeEventListener("resize", scheduleUpdate);
  });
  updateScrollState();

  const click = (event: MouseEvent) => {
    const target = event.target instanceof Element ? event.target : null;
    if (!target || !root.contains(target)) return;

    const titleToggle = target.closest<HTMLElement>(".js-title-toggle");
    if (titleToggle && root.contains(titleToggle)) {
      const item = titleToggle.closest<HTMLElement>(".js-sticky-item, .js-settings-container");
      const children = item?.querySelector<HTMLElement>(".js-children-container");
      if (item && children && root.contains(item)) {
        const opening = children.hidden;
        children.hidden = !opening;
        item.dataset.replicaCollapsed = opening ? "false" : "true";
        item.querySelector<HTMLElement>(".js-plus")?.classList.toggle("hidden", opening);
        item.querySelector<HTMLElement>(".js-minus")?.classList.toggle("hidden", !opening);
      }
    }

    if (target.closest(".js-toggle-showreel, .js-showreel-mobile-toggle")) {
      event.preventDefault();
      onOpenOverlay?.("reel");
      return;
    }
    if (target.closest('a[href="#form"], [data-open-form]')) {
      event.preventDefault();
      onOpenOverlay?.("brief");
      return;
    }
    if (target.closest('.js-open-pitchdeck-sticky, [data-open-pitchdeck]')) {
      event.preventDefault();
      onOpenOverlay?.("pitchdeck");
      return;
    }
    if (target.closest('a[href="#cal"], [data-cal-link]')) {
      event.preventDefault();
      if (onCalendarRequest) onCalendarRequest(config.calendarUrl);
      else window.open(config.calendarUrl, "_blank", "noopener,noreferrer");
    }
  };
  root.addEventListener("click", click);
  cleanup.push(() => root.removeEventListener("click", click));

  onReady?.(root);
  return () => {
    for (const dispose of cleanup.reverse()) dispose();
  };
}
