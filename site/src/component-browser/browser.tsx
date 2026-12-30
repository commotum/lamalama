"use client";

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { flushSync } from "react-dom";
import {
  getPreviewBinding,
  getSourceFamily,
  sourceFamilies as families,
  type InventoryEntry,
  type SourceFamily,
  type PreviewTheme,
  type BrowserView,
} from "@/src/component-browser/catalog";

import { sourcePageLabel } from "./specimens";
import { inventoryRecords as inventory } from "./kitchen/catalog";
import { Pixel, Icon } from "./icons";
import { Missing } from "./missing";
import { useLibraryTheme } from "./navigation";
import { storyForId, storyHref, matches } from "./stories";
import { PropFields, useFrameControls } from "./inspector";
import { canIsolateFamily } from "./capture";
import { withArgs } from "./controls";

type ViewportPreset = "fit" | "wide" | "desktop" | "tablet" | "mobile";
function viewportParam(value: string | null): ViewportPreset | null {
  return value === "wide" || value === "desktop" || value === "tablet" || value === "mobile" || value === "fit"
    ? value : null;
}

const VIEWPORTS: ReadonlyArray<{
  value: ViewportPreset;
  label: string;
  size: string;
  width?: number;
  height?: number;
}> = [
  { value: "fit", label: "Fit", size: "Fluid" },
  { value: "wide", label: "Wide", size: "3072 × 1920", width: 3072, height: 1920 },
  { value: "desktop", label: "Desktop", size: "1440 × 900", width: 1440, height: 900 },
  { value: "tablet", label: "Tablet", size: "834 × 1112", width: 834, height: 1112 },
  { value: "mobile", label: "Mobile", size: "390 × 844", width: 390, height: 844 },
];

function uniqueSorted(values: string[]) {
  return [...new Set(values.filter(Boolean))].sort((left, right) => left.localeCompare(right));
}

function searchable(...values: Array<string | string[]>) {
  return values.flat().join(" ").toLocaleLowerCase();
}

function inventoryMatchesFilters(entry: typeof inventory[number], group: string, level: string, query: string) {
  return (
    (group === "all" || entry.groupLabel === group) &&
    (level === "all" || entry.level === level) &&
    matches(
      searchable(
        entry.id,
        entry.name,
        entry.reactExport ?? "",
        entry.groupLabel,
        entry.level,
        entry.purpose,
        entry.interactions,
        entry.projectClasses,
        entry.runtimeFamilies,
      ),
      query,
    )
  );
}

function familyMatchesFilters(family: SourceFamily, group: string, query: string) {
  return (
    (group === "all" || family.group === group) &&
    matches(
      searchable(
        family.component,
        family.group,
        family.wrapperExport,
        family.inventoryIds,
        family.pages.map((page) => sourcePageLabel(page.file)),
      ),
      query,
    )
  );
}

function detailHref(
  pathname: string,
  current: URLSearchParams,
  view: BrowserView,
  key: string,
) {
  const params = new URLSearchParams(current.toString());
  params.set("view", view);
  params.delete("page");
  params.delete("index");
  params.delete("mode");
  if (view === "inventory") {
    params.set("id", key);
    params.delete("family");
  } else {
    params.set("family", key);
    params.delete("id");
  }
  return `${pathname}?${params.toString()}`;
}

function selectionKey(view: BrowserView, inventory: InventoryEntry | null, family: SourceFamily | null) {
  return view === "inventory" ? inventory?.id ?? "" : family?.component ?? "";
}

export function ComponentBrowser({ initialView }: { initialView: BrowserView }) {
  const pathname = usePathname() || "/library/";
  const searchParams = useSearchParams();
  const [view, setView] = useState(initialView);
  const [requestedInventoryId, setRequestedInventoryId] = useState(searchParams.get("id"));
  const [requestedFamily, setRequestedFamily] = useState(searchParams.get("family"));
  const [requestedPageParam, setRequestedPageParam] = useState(searchParams.get("page"));
  const [requestedIndexParam, setRequestedIndexParam] = useState(searchParams.get("index"));
  const [requestedMode, setRequestedMode] = useState(searchParams.get("mode"));

  const [query, setQuery] = useState(searchParams.get("q") ?? "");
  const [group, setGroup] = useState(searchParams.get("group") ?? "all");
  const [level, setLevel] = useState(searchParams.get("level") ?? "all");
  const [requestedViewport, setViewport] = useState(() => viewportParam(searchParams.get("viewport")));
  const [savedTheme, saveTheme] = useLibraryTheme();
  const [requestedTheme, setRequestedTheme] = useState(searchParams.get("theme"));
  const theme = requestedTheme === "dark" || requestedTheme === "light" ? requestedTheme : savedTheme;
  const frameRef = useRef<HTMLIFrameElement>(null);
  const [previewState, setPreviewState] = useState<{
    key: string;
    status: "ready" | "error";
  } | null>(null);
  const [reloadToken, setReloadToken] = useState(0);
  const [fitScale, setFitScale] = useState(1);
  const browserReady = useSyncExternalStore(
    () => () => undefined,
    () => true,
    () => false,
  );
  const resultListRef = useRef<HTMLDivElement>(null);
  const previewScrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const syncFromHistory = () => {
      const params = new URLSearchParams(window.location.search);
      const nextView = params.get("view");
      if (nextView !== "inventory" && nextView !== "source") return;
      setView(nextView);
      setRequestedInventoryId(params.get("id"));
      setRequestedFamily(params.get("family"));
      setRequestedPageParam(params.get("page"));
      setRequestedIndexParam(params.get("index"));
      setRequestedMode(params.get("mode"));
      setQuery(params.get("q") ?? "");
      setGroup(params.get("group") ?? "all");
      setLevel(params.get("level") ?? "all");
      setViewport(viewportParam(params.get("viewport")));
      setRequestedTheme(params.get("theme"));
    };
    window.addEventListener("popstate", syncFromHistory);
    return () => window.removeEventListener("popstate", syncFromHistory);
  }, []);

  const inventoryGroups = useMemo(
    () => uniqueSorted(inventory.map((entry) => entry.groupLabel)),
    [],
  );
  const sourceGroups = useMemo(
    () => uniqueSorted(families.map((family) => family.group)),
    [],
  );
  const levels = useMemo(() => uniqueSorted(inventory.map((entry) => entry.level)), []);

  const filteredInventory = useMemo(
    () => inventory.filter((entry) => inventoryMatchesFilters(entry, group, level, query)),
    [group, level, query],
  );

  const filteredFamilies = useMemo(
    () => families.filter((family) => familyMatchesFilters(family, group, query)),
    [group, query],
  );

  const selectedInventory = inventory.find(entry => entry.id === requestedInventoryId) ?? filteredInventory[0] ?? inventory[0];
  const selectedFamily = getSourceFamily(requestedFamily ?? undefined) ?? filteredFamilies[0] ?? families[0];
  const binding = getPreviewBinding(selectedInventory.id)!;
  const story = storyForId.get(selectedInventory.id)!;
  const supportsIsolation = view === "source" && canIsolateFamily(selectedFamily.component);
  const isolateByDefault = ["parts/img", "parts/lang_switch", "blocks/process_item"].includes(selectedFamily.component);
  const isolated = supportsIsolation && (requestedMode === "isolated" || (!requestedMode && isolateByDefault));
  const mobile = view === "source" ? ["blocks/mobile_gallery_images", "parts/lang_switch"].includes(selectedFamily.component) ||
    selectedFamily.component === "parts/buttons/button" && (!requestedPageParam || requestedPageParam === "about-us.html") && !Number(requestedIndexParam) :
    ["media-grid", "plus-minus-disclosure-affordance", "service-detail-panel", "instagram-link", "linkedin-link"].includes(binding.id) || binding.type === "page" && binding.viewport === "mobile";
  const viewport = requestedViewport ?? (mobile ? "mobile" : "fit");
  const bindingState = binding.type === "demo" ? [binding.demo, binding.preset].join(" · ") :
    binding.type === "page" ? binding.state : undefined;
  const bindingFile = view === "inventory" && binding.type !== "demo" ? binding.sourceFile : "";
  const pageOptions = useMemo(() => {
    if (view === "source") return selectedFamily.pages;
    if (binding.type === "demo") return [];
    // Selectors point to an exact element within a specific captured document.
    // Other occurrences are available from the unscoped source-family tab.
    if (binding.type === "page" || binding.selector) {
      return [{ file: bindingFile, url: "/source-pages/" + bindingFile, label: sourcePageLabel(bindingFile), count: 1 }];
    }
    return getSourceFamily(binding.family)?.pages ?? [];
  }, [binding, bindingFile, selectedFamily, view]);

  useEffect(() => {
    if (viewport !== "fit") return;
    const scrollport = previewScrollRef.current;
    if (!scrollport) return;
    const update = () => {
      const next = Math.min(1, scrollport.clientWidth / 1440, scrollport.clientHeight / 900);
      setFitScale(Number.isFinite(next) && next > 0 ? next : 1);
    };
    update();
    const observer = new ResizeObserver(update);
    observer.observe(scrollport);
    return () => observer.disconnect();
  }, [viewport]);

  const selectedPage = requestedPageParam !== null
    ? pageOptions.find(page => page.file === requestedPageParam)
    : pageOptions.find(page => page.file === bindingFile) ?? pageOptions[0];
  const defaultIndex = view === "inventory" && binding.type === "source" ? binding.occurrence : 0;
  const requestedIndex = requestedIndexParam === null ? defaultIndex : Number(requestedIndexParam);
  const selectedIndex = binding.type === "source" && binding.selector && view === "inventory" ? defaultIndex : Math.min(
    Math.max(0, requestedIndex),
    Math.max(0, (selectedPage?.count ?? 1) - 1),
  );

  const selectedName =
    view === "inventory"
      ? selectedInventory?.name || selectedInventory?.id || "Inventory item"
      : selectedFamily?.component || "Source family";
  const activeKey = selectionKey(view, selectedInventory, selectedFamily);
  const isCustomDemo = view === "inventory" && binding.type === "demo";
  const viewportOption = VIEWPORTS.find((option) => option.value === viewport) ?? VIEWPORTS[0];
  const renderedViewport = viewport === "fit"
    ? VIEWPORTS.find((option) => option.value === "desktop")!
    : viewportOption;
  const renderedScale = viewport === "fit" ? fitScale : 1;

  const previewUrl = useMemo(() => {
    const params = new URLSearchParams();
    params.set("view", view);
    if (view === "inventory" && selectedInventory) params.set("id", selectedInventory.id);
    if (view === "source" && selectedFamily) params.set("family", selectedFamily.component);
    params.set("theme", theme);
    if (view === "source") params.set("mode", isolated ? "isolated" : "context");
    if (selectedPage && (view === "source" || binding.type === "source" && !binding.selector)) {
      params.set("page", selectedPage.file);
      params.set("index", String(selectedIndex));
    }
    return `/library/preview/?${params.toString()}`;
  }, [binding, selectedFamily, selectedIndex, selectedInventory, selectedPage, theme, view, isolated]);

  const previewKey = `${previewUrl}:${reloadToken}:${view === "source" && !isolated ? viewport : ""}`;
  const inspector = useFrameControls(frameRef, {}, `${activeKey}:${selectedPage?.file}:${selectedIndex}`);
  const previewStatus = previewState?.key === previewKey ? previewState.status : "loading";
  const attachPreviewFrame = useCallback((frame: HTMLIFrameElement | null) => {
    frameRef.current = frame;
    if (!frame || frame.contentDocument?.readyState !== "complete") return;
    requestAnimationFrame(() => setPreviewState({ key: previewKey, status: "ready" }));
  }, [previewKey]);

  const currentQueryParams = () =>
    typeof window === "undefined"
      ? new URLSearchParams(searchParams.toString())
      : new URLSearchParams(window.location.search);

  const writeBrowserUrl = (method: "pushState" | "replaceState", params: URLSearchParams) => {
    const href = `${pathname}?${params.toString()}`;
    History.prototype[method].call(window.history, window.history.state, "", href);
  };

  const replaceQueryValue = (key: string, value: string, defaultValue = "") => {
    const params = currentQueryParams();
    if (!value || value === defaultValue) params.delete(key);
    else params.set(key, value);
    if (key === "group" || key === "level" || key === "q") {
      params.delete("page");
      params.delete("index");
      setRequestedPageParam(null);
      setRequestedIndexParam(null);
      const nextGroup = key === "group" ? value || "all" : group;
      const nextLevel = key === "level" ? value || "all" : level;
      const nextQuery = key === "q" ? value : query;
      if (view === "inventory") {
        const candidates = inventory.filter((entry) =>
          inventoryMatchesFilters(entry, nextGroup, nextLevel, nextQuery));
        if (candidates.length && !candidates.some((entry) => entry.id === requestedInventoryId)) {
          setRequestedInventoryId(candidates[0].id);
          params.set("id", candidates[0].id);
        }
      } else {
        const candidates = families.filter((family) =>
          familyMatchesFilters(family, nextGroup, nextQuery));
        if (candidates.length && !candidates.some((family) => family.component === requestedFamily)) {
          setRequestedFamily(candidates[0].component);
          params.set("family", candidates[0].component);
        }
      }
    }
    // Next patches the history instance to trigger a route render. Browser
    // controls are local state, so use the native method and keep the isolated
    // preview mounted while someone rapidly compares specimens and viewports.
    writeBrowserUrl("replaceState", params);
  };

  const switchView = (nextView: BrowserView) => {
    const params = currentQueryParams();
    params.set("view", nextView);
    params.delete("page");
    params.delete("index");
    params.delete("mode");
    setRequestedMode(null);
    params.delete("group");
    params.delete("level");
    params.delete("q");
    setQuery("");
    setView(nextView);
    setGroup("all");
    setLevel("all");
    setRequestedPageParam(null);
    setRequestedIndexParam(null);
    if (nextView === "inventory") {
      params.delete("family");
      if (!params.has("id")) params.set("id", inventory[0].id);
      setRequestedFamily(null);
      setRequestedInventoryId(params.get("id"));
    } else {
      params.delete("id");
      if (!params.has("family")) params.set("family", families[0].component);
      setRequestedInventoryId(null);
      setRequestedFamily(params.get("family"));
    }
    writeBrowserUrl("pushState", params);
  };

  const selectPage = (file: string) => {
    const params = currentQueryParams();
    params.set("page", file);
    params.set("index", "0");
    setRequestedPageParam(file);
    setRequestedIndexParam("0");
    writeBrowserUrl("replaceState", params);
  };

  const selectIndex = (index: number) => {
    setRequestedIndexParam(String(index));
    replaceQueryValue("index", String(index));
  };

  const selectResult = (nextView: BrowserView, key: string, href: string) => {
    setRequestedPageParam(null);
    setRequestedIndexParam(null);
    setRequestedMode(null);
    if (nextView === "inventory") setRequestedInventoryId(key);
    else setRequestedFamily(key);
    const url = new URL(href, window.location.href);
    writeBrowserUrl("pushState", url.searchParams);
  };

  const selectViewport = (nextViewport: ViewportPreset) => {
    // The preview sizes are intentionally exact. Commit before returning from
    // the control event so measurements, screenshots and keyboard comparisons
    // cannot observe the previous preset for one frame.
    flushSync(() => setViewport(nextViewport));
    replaceQueryValue("viewport", nextViewport);
  };

  const selectTheme = (nextTheme: PreviewTheme) => {
    saveTheme(nextTheme);
    setRequestedTheme(nextTheme);
    replaceQueryValue("theme", nextTheme);
  };

  const onResultListKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;
    const anchors = [
      ...(resultListRef.current?.querySelectorAll<HTMLAnchorElement>("[data-browser-result]") ?? []),
    ];
    if (anchors.length === 0) return;
    const currentIndex = anchors.indexOf(document.activeElement as HTMLAnchorElement);
    let nextIndex = currentIndex;
    if (event.key === "Home") nextIndex = 0;
    else if (event.key === "End") nextIndex = anchors.length - 1;
    else if (event.key === "ArrowDown") nextIndex = Math.min(anchors.length - 1, currentIndex + 1);
    else if (event.key === "ArrowUp") nextIndex = currentIndex <= 0 ? 0 : currentIndex - 1;
    event.preventDefault();
    anchors[nextIndex]?.focus();
  };

  const onViewTabKeyDown = (event: KeyboardEvent<HTMLButtonElement>) => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const nextView = event.key === "ArrowLeft" || event.key === "Home" ? "inventory" : "source";
    switchView(nextView);
    requestAnimationFrame(() => {
      document.querySelector<HTMLButtonElement>(`[data-browser-view="${nextView}"]`)?.focus();
    });
  };

  const resultCount = view === "inventory" ? filteredInventory.length : filteredFamilies.length;
  const availableGroups = view === "inventory" ? inventoryGroups : sourceGroups;

  if ((requestedInventoryId !== null && selectedInventory.id !== requestedInventoryId) ||
      (requestedFamily !== null && selectedFamily.component !== requestedFamily) ||
      (requestedPageParam !== null && !selectedPage) ||
      (requestedIndexParam !== null && !requestedIndexParam.trim()) ||
      !Number.isSafeInteger(requestedIndex)) return <Missing />;

  return (
    <main
      className="component-browser"
      data-scheme={theme}
      data-browser-ready={browserReady ? "true" : "false"}
      data-browser-view-current={view}
    >
      <header className="component-browser__masthead">
        <a className="component-browser__brand" href="/library/?view=gallery" aria-label="Return to the component gallery">
          <Pixel size={21} /> <span>Component gallery</span> <Icon name="back" size={14} />
        </a>
        <div className="component-browser__masthead-copy">
          <span>Design system / Reference</span>
          <span>{inventory.length} inventory items · {families.length} source families</span>
        </div>
        <a className="component-browser__site-link" href="/" target="_blank" rel="noreferrer">
          View site <Icon name="arrow" size={14} />
        </a>
      </header>

      <div className="component-browser__workspace">
        <aside className="component-browser__catalog" aria-label="Component catalog">
          <div className="component-browser__tabs" role="tablist" aria-label="Catalog view">
            <button
              aria-controls="component-browser-results"
              aria-selected={view === "inventory"}
              data-browser-view="inventory"
              id="component-browser-tab-inventory"
              onKeyDown={onViewTabKeyDown}
              onClick={() => switchView("inventory")}
              role="tab"
              tabIndex={view === "inventory" ? 0 : -1}
              type="button"
            >
              <span>Inventory</span><span>{inventory.length}</span>
            </button>
            <button
              aria-controls="component-browser-results"
              aria-selected={view === "source"}
              data-browser-view="source"
              id="component-browser-tab-source"
              onKeyDown={onViewTabKeyDown}
              onClick={() => switchView("source")}
              role="tab"
              tabIndex={view === "source" ? 0 : -1}
              type="button"
            >
              <span>Source families</span><span>{families.length}</span>
            </button>
          </div>

          <div className="component-browser__filters">
            <label className="component-browser__search">
              <span>Search components</span>
              <span className="component-browser__search-field">
                <span aria-hidden="true">⌕</span>
                <input
                  data-browser-search
                  onChange={(event) => {
                    const value = event.target.value;
                    setQuery(value);
                    replaceQueryValue("q", value);
                  }}
                  placeholder={view === "inventory" ? "ID, name, class…" : "Family, export, page…"}
                  type="search"
                  value={query}
                />
                {query ? (
                  <button
                    aria-label="Clear search"
                    onClick={() => {
                      setQuery("");
                      replaceQueryValue("q", "");
                    }}
                    type="button"
                  >
                    ×
                  </button>
                ) : null}
              </span>
            </label>

            <div className="component-browser__filter-row">
              <label>
                <span>{view === "inventory" ? "Category" : "Group"}</span>
                <select
                  data-browser-group-filter
                  onChange={(event) => {
                    setGroup(event.target.value);
                    replaceQueryValue("group", event.target.value, "all");
                  }}
                  value={availableGroups.includes(group) ? group : "all"}
                >
                  <option value="all">All</option>
                  {availableGroups.map((option) => <option key={option} value={option}>{option}</option>)}
                </select>
              </label>
              {view === "inventory" ? (
                <label>
                  <span>Level</span>
                  <select
                    data-browser-level-filter
                    onChange={(event) => {
                      setLevel(event.target.value);
                      replaceQueryValue("level", event.target.value, "all");
                    }}
                    value={levels.includes(level) ? level : "all"}
                  >
                    <option value="all">All</option>
                    {levels.map((option) => <option key={option} value={option}>{option}</option>)}
                  </select>
                </label>
              ) : null}
            </div>
          </div>

          <div className="component-browser__result-summary" aria-live="polite">
            <span>{resultCount} result{resultCount === 1 ? "" : "s"}</span>
            {(query || group !== "all" || level !== "all") ? (
              <button
                onClick={() => {
                  setQuery("");
                  setGroup("all");
                  setLevel("all");
                  const params = currentQueryParams();
                  params.delete("q");
                  params.delete("group");
                  params.delete("level");
                  writeBrowserUrl("replaceState", params);
                }}
                type="button"
              >
                Reset
              </button>
            ) : null}
          </div>

          <div
            aria-labelledby={view === "inventory" ? "component-browser-tab-inventory" : "component-browser-tab-source"}
            className="component-browser__results"
            id="component-browser-results"
            ref={resultListRef}
            role="tabpanel"
          >
            {resultCount === 0 ? (
              <div className="component-browser__empty" data-browser-empty>
                <span aria-hidden="true">[ 0 ]</span>
                <strong>No matching pieces</strong>
                <p>Try a broader search or reset the filters.</p>
              </div>
            ) : (
              <ol>
                {view === "inventory"
                  ? filteredInventory.map((entry) => {
                      const selected = entry.id === activeKey;
                      const href = detailHref(pathname, currentQueryParams(), view, entry.id);
                      return (
                        <li key={entry.id}>
                          <a
                            aria-current={selected ? "true" : undefined}
                            data-browser-result
                            data-entry-key={entry.id}
                            data-selected={selected ? "true" : "false"}
                            href={href}
                            onKeyDown={onResultListKeyDown}
                            onClick={(event) => {
                              event.preventDefault();
                              selectResult(view, entry.id, href);
                            }}
                            tabIndex={selected ? 0 : -1}
                          >
                            <span className="component-browser__result-name">{entry.name}</span>
                            <span className="component-browser__result-meta">{entry.groupLabel} · {entry.level}</span>
                            <span className="component-browser__result-arrow" aria-hidden="true">→</span>
                          </a>
                        </li>
                      );
                    })
                  : filteredFamilies.map((family) => {
                      const selected = family.component === activeKey;
                      const href = detailHref(pathname, currentQueryParams(), view, family.component);
                      return (
                        <li key={family.component}>
                          <a
                            aria-current={selected ? "true" : undefined}
                            data-browser-result
                            data-entry-key={family.component}
                            data-selected={selected ? "true" : "false"}
                            href={href}
                            onKeyDown={onResultListKeyDown}
                            onClick={(event) => {
                              event.preventDefault();
                              selectResult(view, family.component, href);
                            }}
                            tabIndex={selected ? 0 : -1}
                          >
                            <span className="component-browser__result-id">{family.group}</span>
                            <span className="component-browser__result-name">{family.component.replace(`${family.group}/`, "")}</span>
                            <span className="component-browser__result-meta">{family.occurrences.toLocaleString()} instances</span>
                            <span className="component-browser__result-arrow" aria-hidden="true">→</span>
                          </a>
                        </li>
                      );
                    })}
              </ol>
            )}
          </div>
        </aside>

        <section className="component-browser__preview-column" aria-labelledby="component-browser-title">
          <header className="component-browser__selection-header">
            <div>
              <span className="component-browser__eyebrow">
                {view === "inventory" ? selectedInventory?.id : selectedFamily?.group}
              </span>
              <h1 id="component-browser-title">{selectedName}</h1>
            </div>
            <div className="component-browser__selection-actions">
              {view === "inventory" && <a href={storyHref(story, selectedInventory.id)}>Playground <Icon name="arrow" size={13} /></a>}
              {supportsIsolation && <button type="button" data-browser-isolate aria-pressed={isolated} onClick={() => {
                const mode = isolated ? "context" : "isolated";
                setRequestedMode(mode);
                replaceQueryValue("mode", mode);
              }}>{isolated ? "In context" : "Isolate"}</button>}
              <a href={withArgs(previewUrl, inspector.overrides)} target="_blank" rel="noreferrer">
                Open preview <span aria-hidden="true">↗</span>
              </a>
              <button
                aria-label="Reload preview"
                onClick={() => setReloadToken((current) => current + 1)}
                type="button"
              >
                Reload
              </button>
            </div>
          </header>

          <div className="component-browser__toolbar" aria-label="Preview controls">
            <div className="component-browser__segmented component-browser__viewport-controls">
              <span className="component-browser__toolbar-label">Viewport</span>
              {VIEWPORTS.map((option) => (
                <button
                  aria-label={`${option.label} viewport, ${option.size}`}
                  aria-pressed={viewport === option.value}
                  data-browser-viewport={option.value}
                  key={option.value}
                  onClick={() => selectViewport(option.value)}
                  title={option.size}
                  type="button"
                >
                  {option.label}
                </button>
              ))}
            </div>

            {isCustomDemo ? (
              <div className="component-browser__demo-preset" data-browser-demo-preset>
                <span>Custom specimen</span>
                <strong>{selectedInventory.name}</strong>
              </div>
            ) : (
              <div className="component-browser__variant-controls">
                <label>
                  <span>Source page</span>
                  <select
                    data-browser-page-select
                    disabled={pageOptions.length <= 1}
                    onChange={(event) => selectPage(event.target.value)}
                    value={selectedPage?.file ?? ""}
                  >
                    {pageOptions.length === 0 ? <option value="">Reference preview</option> : null}
                    {pageOptions.map((page) => (
                      <option key={page.file || page.url} value={page.file}>
                        {sourcePageLabel(page.file)}{page.count > 1 ? ` · ${page.count}` : ""}
                      </option>
                    ))}
                  </select>
                </label>
                <label>
                  <span>Instance</span>
                  <select
                    data-browser-index-select
                    disabled={(selectedPage?.count ?? 1) <= 1}
                    onChange={(event) => selectIndex(Number.parseInt(event.target.value, 10))}
                    value={pageOptions.length === 1 && pageOptions[0].count === 1 ? 0 : selectedIndex}
                  >
                    {Array.from({ length: selectedPage?.count ?? 1 }, (_, index) => (
                      <option key={index} value={index}>#{index + 1}</option>
                    ))}
                  </select>
                </label>
              </div>
            )}

            <div className="component-browser__segmented component-browser__theme-controls">
              <span className="component-browser__toolbar-label">Canvas</span>
              {(["dark", "light"] as const).map((option) => (
                <button
                  aria-pressed={theme === option}
                  data-browser-theme={option}
                  key={option}
                  onClick={() => selectTheme(option)}
                  type="button"
                >
                  {option === "dark" ? "Dark" : "Light"}
                </button>
              ))}
            </div>
          </div>

          <div
            className="component-browser__preview-frame"
            data-browser-preview-frame
            data-theme={theme}
            data-viewport={viewport}
          >
            <div className="component-browser__frame-ruler" aria-hidden="true">
              <span>{viewport === "fit" ? `1440 × 900 · ${Math.round(renderedScale * 100)}%` : viewportOption.size}</span>
              <span>{theme} canvas</span>
            </div>
            <div className="component-browser__preview-scroll" ref={previewScrollRef}>
              <div
                className="component-browser__preview-canvas"
                style={{
                  width: renderedViewport.width! * renderedScale,
                  minWidth: renderedViewport.width! * renderedScale,
                  height: renderedViewport.height! * renderedScale,
                }}
              >
                <div
                  className="component-browser__preview-stage"
                  style={{
                    width: renderedViewport.width,
                    minWidth: renderedViewport.width,
                    height: renderedViewport.height,
                    transform: renderedScale === 1 ? undefined : `scale(${renderedScale})`,
                  }}
                >
                  <iframe
                    data-browser-preview
                    key={previewKey}
                    onError={() => setPreviewState({ key: previewKey, status: "error" })}
                    onLoad={() => setPreviewState({ key: previewKey, status: "ready" })}
                    ref={attachPreviewFrame}
                    src={previewUrl}
                    title={`Preview: ${selectedName}`}
                  />
                </div>
              </div>
            </div>
            <div
              className="component-browser__preview-status"
              data-browser-preview-status={previewStatus}
              role="status"
            >
              <span aria-hidden="true" />
              {previewStatus === "loading" ? "Loading specimen" : previewStatus === "error" ? "Preview failed" : "Preview ready"}
            </div>
          </div>
        </section>

        <aside className="component-browser__inspector" data-browser-inspector aria-label="Component details">
          <header>
            <span>Inspector</span>
            <span>{view === "inventory" ? selectedInventory?.id : selectedFamily?.component}</span>
          </header>

          {view === "inventory" && selectedInventory ? (
            <div className="component-browser__inspector-content">
              <InspectorBlock label="Classification">
                <MetadataRow label="Category" value={selectedInventory.groupLabel} />
                <MetadataRow label="Level" value={selectedInventory.level} />
                <MetadataRow label="Type" value={selectedInventory.type} />
                {selectedInventory.reactExport && <MetadataRow label="React export" value={selectedInventory.reactExport} code />}
                <MetadataRow label="Confidence" value={selectedInventory.confidence} />
                <MetadataRow label="Evidence" value={selectedInventory.classEvidenceStatus} />
              </InspectorBlock>
              <InspectorBlock label="Content">
                <p>{selectedInventory.purpose || "No purpose note recorded."}</p>
              </InspectorBlock>
              <InspectorBlock label="Behavior">
                <p>{selectedInventory.interactions || "Presentational / no authored interaction."}</p>
              </InspectorBlock>
              {selectedInventory.observedTemplates.length ? (
                <InspectorBlock label="Observed templates"><p>{selectedInventory.observedTemplates.join(", ")}</p></InspectorBlock>
              ) : null}
              <InspectorList label="Source families" values={binding.families.length ? binding.families : selectedInventory.runtimeFamilies} />
              <InspectorList label="Project classes" values={selectedInventory.projectClasses} code />
              <InspectorList label="Utility classes" values={selectedInventory.utilityClasses} code />
              <InspectorBlock label="Preview binding">
                <MetadataRow label="Kind" value={binding.type} />
                <MetadataRow label="State" value={bindingState} />
                <MetadataRow label="Selector" value={binding.type === "demo" ? undefined : binding.selector} code />
              </InspectorBlock>
              {selectedInventory.notes ? <InspectorBlock label="Notes"><p>{selectedInventory.notes}</p></InspectorBlock> : null}
              {selectedInventory.representativeUrl ? (
                <a className="component-browser__source-link" href={selectedInventory.representativeUrl} target="_blank" rel="noreferrer">
                  Open representative page <span aria-hidden="true">↗</span>
                </a>
              ) : null}
            </div>
          ) : selectedFamily ? (
            <div className="component-browser__inspector-content">
              <SourceControls {...inspector} />
              <InspectorBlock label="Runtime family">
                <MetadataRow label="Group" value={selectedFamily.group} />
                <MetadataRow label="Wrapper" value={selectedFamily.wrapperExport} code />
                <MetadataRow label="Occurrences" value={selectedFamily.occurrences.toLocaleString()} />
                <MetadataRow label="Source pages" value={selectedFamily.sourcePageCount.toLocaleString()} />
              </InspectorBlock>
              <InspectorBlock label="Inventory coverage">
                <div className="component-browser__related">
                  {selectedFamily.inventoryIds.map((id) => (
                    <a href={storyHref(storyForId.get(id)!, id)} key={id}>{id}</a>
                  ))}
                </div>
              </InspectorBlock>
              <InspectorBlock label="Selected source">
                <MetadataRow label="Page" value={selectedPage && sourcePageLabel(selectedPage.file)} />
                <MetadataRow label="File" value={selectedPage?.file} code />
                <MetadataRow label="Instance" value={`#${selectedIndex + 1}`} />
              </InspectorBlock>
              <p className="component-browser__inspector-note">
                Source families mirror the exact <code>data-component</code> boundaries found in the captured English pages.
              </p>
            </div>
          ) : null}
        </aside>
      </div>
    </main>
  );
}

function SourceControls({ controls, values, update, resetOverrides, issue, fallback }: ReturnType<typeof useFrameControls>) {
  return (
    <InspectorBlock label="Live controls">
      {controls.length ? <>
        <PropFields controls={controls} values={values} update={update} />
        <button type="button" className="component-browser__reset" onClick={resetOverrides}>Reset props</button>
        {fallback && <p className="ds-media-notice" role="status">Posters are shown for unavailable videos.</p>}
      </> : <p role="status">{issue ? "This example is unavailable." : "Reading source…"}</p>}
    </InspectorBlock>
  );
}

function InspectorBlock({ children, label }: { children: ReactNode; label: string }) {
  return (
    <section className="component-browser__inspector-block">
      <h2>{label}</h2>
      {children}
    </section>
  );
}

function InspectorList({ code = false, label, values }: { code?: boolean; label: string; values: string[] }) {
  if (values.length === 0) return null;
  return (
    <InspectorBlock label={label}>
      <ul className={code ? "is-code" : ""}>
        {values.map((value) => <li key={value}>{value}</li>)}
      </ul>
    </InspectorBlock>
  );
}

function MetadataRow({ code = false, label, value }: { code?: boolean; label: string; value?: string }) {
  if (!value) return null;
  return (
    <div className="component-browser__metadata-row">
      <span>{label}</span>
      <span className={code ? "is-code" : ""}>{value}</span>
    </div>
  );
}
