"use client";

import { type ComponentPropsWithoutRef, useLayoutEffect, useRef } from "react";

export function FilterBar(props: ComponentPropsWithoutRef<"div">) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const workCategories = ref.current!;
    const sourceRoot = workCategories.closest(".source-page") ?? workCategories.parentElement;
    const scroller = workCategories.closest<HTMLElement>(".ll-scroller");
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
      // The isolated filter bar retains counts from the untrimmed index.
      updateWorkFilterCount(Number(button.dataset.previewCount ?? visibleCount));
      if (updateUrl) replaceWorkFilterUrl(button);
      if (resetScroll && scroller) {
        scroller.scrollTo({ top: 1, behavior: "auto" });
        scroller.dispatchEvent(new Event("scroll"));
      }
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
        if (!workCategories.isConnected) return;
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
    return () => {
      if (workCategoriesStartFrame) cancelAnimationFrame(workCategoriesStartFrame);
      for (const [button, handler] of workCategoryHandlers) {
        button.removeEventListener("click", handler);
      }
    };
  }, [props.children]);
  return <div className="js-work-categories" role="group" {...props} ref={ref} data-ui="Filter Bar" />;
}
