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
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { flushSync } from "react-dom";
import {
  getPreviewBinding,
  inventoryEntries,
  sourceFamilies,
  type BrowserView,
} from "@/src/component-browser/catalog";

/*
 * Catalog contract consumed by the browser:
 * - inventoryEntries: the 204 semantic inventory records.
 * - sourceFamilies: the 25 data-component families, each with an optional
 *   pages array of { file, url, label, count } English examples.
 * - getPreviewBinding(entryOrId): an explicit preview binding whose families
 *   array links a semantic entry to runtime source families.
 *
 * The normalizers below intentionally tolerate additive catalog fields. This
 * keeps the browser chrome independent from the extraction/generation layer.
 */

type UnknownRecord = Record<string, unknown>;
type ViewportPreset = "fit" | "wide" | "desktop" | "tablet" | "mobile";
type PreviewTheme = "dark" | "light";

type InventoryItem = {
  id: string;
  name: string;
  category: string;
  level: string;
  purpose: string;
  interaction: string;
  observedTemplates: string;
  projectClasses: string[];
  utilityClasses: string[];
  evidenceStatus: string;
  confidence: string;
  representativeUrl: string;
  notes: string;
  runtimeFamilies: string[];
  raw: unknown;
};

type SourcePageOption = {
  file: string;
  url: string;
  label: string;
  count: number;
};

type SourceFamilyItem = {
  component: string;
  group: string;
  wrapperExport: string;
  occurrences: number;
  sourcePageCount: number;
  exampleFile: string;
  inventoryIds: string[];
  pages: SourcePageOption[];
  raw: unknown;
};

type PreviewBinding = {
  id: string;
  kind: string;
  families: string[];
  sourceFile: string;
  selector: string;
  occurrence: number;
  state: string;
  theme: PreviewTheme | "";
  viewport: ViewportPreset | "";
  renderable: boolean;
  fallbackReason: string;
  raw: unknown;
};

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

function toRecord(value: unknown): UnknownRecord {
  return value && typeof value === "object" ? (value as UnknownRecord) : {};
}

function textValue(record: UnknownRecord, ...keys: string[]) {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return "";
}

function numberValue(record: UnknownRecord, ...keys: string[]) {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === "number" && Number.isFinite(value)) return value;
  }
  return 0;
}

function stringList(record: UnknownRecord, ...keys: string[]) {
  for (const key of keys) {
    const value = record[key];
    if (Array.isArray(value)) {
      return value
        .filter((item): item is string => typeof item === "string")
        .map((item) => item.trim())
        .filter(Boolean);
    }
    if (typeof value === "string" && value.trim()) {
      return value
        .split(/\s*[,;]\s*/)
        .map((item) => item.trim())
        .filter(Boolean);
    }
  }
  return [];
}

function normalizeInventory(value: unknown): InventoryItem {
  const record = toRecord(value);
  return {
    id: textValue(record, "id", "inventoryId"),
    name: textValue(record, "name", "label", "title"),
    category: textValue(record, "category", "section", "groupLabel", "group") || "Uncategorized",
    level: textValue(record, "level", "type") || "Unspecified",
    purpose: textValue(record, "purpose", "description"),
    interaction: textValue(record, "interaction", "interactions", "interactionStates", "states"),
    observedTemplates:
      textValue(record, "observedTemplates", "templates") ||
      stringList(record, "observedTemplates", "templates", "pages").join(", "),
    projectClasses: stringList(record, "projectClasses", "classes"),
    utilityClasses: stringList(record, "utilityClasses", "utilities"),
    evidenceStatus: textValue(record, "evidenceStatus", "classEvidenceStatus", "evidence"),
    confidence: textValue(record, "confidence"),
    representativeUrl: textValue(record, "representativeUrl", "sourceUrl", "url"),
    notes: textValue(record, "notes"),
    runtimeFamilies: stringList(record, "runtimeFamilies", "families", "sourceFamilies"),
    raw: value,
  };
}

function normalizePage(value: unknown, index: number): SourcePageOption {
  if (typeof value === "string") {
    const file = normalizeSourceFile(value);
    return { file, url: `/source-pages/${file}`, label: pageLabel(file), count: 1 };
  }
  const record = toRecord(value);
  const rawFile = textValue(record, "file", "sourceFile", "path", "url");
  const file = normalizeSourceFile(rawFile);
  return {
    file,
    url: textValue(record, "url") || (file ? `/source-pages/${file}` : ""),
    label: textValue(record, "label", "title") || pageLabel(file) || `Example ${index + 1}`,
    count: Math.max(1, numberValue(record, "count", "occurrences")),
  };
}

function normalizeFamily(value: unknown): SourceFamilyItem {
  const record = toRecord(value);
  const exampleFile = textValue(record, "exampleFile", "sourceFile");
  const rawPages = Array.isArray(record.pages) ? record.pages : [];
  const pages = rawPages.map(normalizePage).filter((page) => page.file || page.url);
  if (pages.length === 0 && exampleFile) pages.push(normalizePage(exampleFile, 0));
  return {
    component: textValue(record, "component", "family", "id"),
    group: textValue(record, "group") || "other",
    wrapperExport: textValue(record, "wrapperExport", "exportName"),
    occurrences: numberValue(record, "occurrences", "count"),
    sourcePageCount: numberValue(record, "sourcePageCount", "pageCount"),
    exampleFile,
    inventoryIds: stringList(record, "inventoryIds", "inventory"),
    pages,
    raw: value,
  };
}

function normalizeBinding(value: unknown, fallbackId: string): PreviewBinding {
  const record = toRecord(value);
  const theme = textValue(record, "theme");
  const renderableValue = record.renderable;
  const families = stringList(record, "families", "runtimeFamilies");
  const family = textValue(record, "family", "sourceFamily");
  if (family && !families.includes(family)) families.unshift(family);
  return {
    id: textValue(record, "id", "inventoryId") || fallbackId,
    kind: textValue(record, "kind", "type") || "reference",
    families,
    sourceFile: textValue(record, "sourceFile", "exampleFile", "page"),
    selector: textValue(record, "selector", "highlightSelector"),
    occurrence: Math.max(0, numberValue(record, "occurrence", "selectorOccurrence", "index")),
    state:
      [textValue(record, "demo"), textValue(record, "preset", "state", "initialState")]
        .filter(Boolean)
        .join(" · "),
    theme: theme === "light" || theme === "dark" ? theme : "",
    viewport: ["wide", "desktop", "tablet", "mobile"].includes(textValue(record, "viewport"))
      ? textValue(record, "viewport") as ViewportPreset
      : "",
    renderable: typeof renderableValue === "boolean" ? renderableValue : true,
    fallbackReason: textValue(record, "fallbackReason", "reason"),
    raw: value,
  };
}

function normalizeSourceFile(value: string) {
  return value
    .replace(/^https?:\/\/[^/]+/i, "")
    .replace(/^\/?source-pages\//, "")
    .replace(/^\//, "");
}

function pageLabel(file: string) {
  if (!file) return "";
  const key = file.replace(/\.html$/i, "");
  if (key === "home") return "Home";
  return key
    .replace(/^cases--/, "Case · ")
    .replace(/^services--/, "Service · ")
    .replaceAll("--", " · ")
    .replaceAll("-", " ")
    .replace(/\b\w/g, (character) => character.toUpperCase());
}

function uniqueSorted(values: string[]) {
  return [...new Set(values.filter(Boolean))].sort((left, right) => left.localeCompare(right));
}

function searchable(...values: Array<string | string[]>) {
  return values.flat().join(" ").toLocaleLowerCase();
}

function queryMatches(haystack: string, query: string) {
  const terms = query
    .trim()
    .toLocaleLowerCase()
    .split(/\s+/)
    .filter(Boolean);
  return terms.every((term) => haystack.includes(term));
}

function inventoryMatchesFilters(entry: InventoryItem, group: string, level: string, query: string) {
  return (
    (group === "all" || entry.category === group) &&
    (level === "all" || entry.level === level) &&
    queryMatches(
      searchable(
        entry.id,
        entry.name,
        entry.category,
        entry.level,
        entry.purpose,
        entry.interaction,
        entry.projectClasses,
        entry.runtimeFamilies,
      ),
      query,
    )
  );
}

function familyMatchesFilters(family: SourceFamilyItem, group: string, query: string) {
  return (
    (group === "all" || family.group === group) &&
    queryMatches(
      searchable(
        family.component,
        family.group,
        family.wrapperExport,
        family.inventoryIds,
        family.pages.map((page) => page.label),
      ),
      query,
    )
  );
}

function safePreviewBinding(entry: InventoryItem | null) {
  if (!entry) return normalizeBinding(null, "");
  try {
    return normalizeBinding(getPreviewBinding(entry.id), entry.id);
  } catch {
    return normalizeBinding(null, entry.id);
  }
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
  if (view === "inventory") {
    params.set("id", key);
    params.delete("family");
  } else {
    params.set("family", key);
    params.delete("id");
  }
  return `${pathname}?${params.toString()}`;
}

function selectionKey(view: BrowserView, inventory: InventoryItem | null, family: SourceFamilyItem | null) {
  return view === "inventory" ? inventory?.id ?? "" : family?.component ?? "";
}

export function ComponentBrowser() {
  const pathname = usePathname() || "/library/";
  const searchParams = useSearchParams();
  const [view, setView] = useState<BrowserView>(
    (searchParams.get("view") === "source" ? "source" : "inventory") as BrowserView,
  );
  const [requestedInventoryId, setRequestedInventoryId] = useState(searchParams.get("id") ?? "");
  const [requestedFamily, setRequestedFamily] = useState(searchParams.get("family") ?? "");
  const [requestedPageParam, setRequestedPageParam] = useState(searchParams.get("page") ?? "");
  const [requestedIndexParam, setRequestedIndexParam] = useState(searchParams.get("index") ?? "");

  const inventory = useMemo(
    () => (inventoryEntries as unknown as readonly unknown[]).map(normalizeInventory),
    [],
  );
  const families = useMemo(
    () => (sourceFamilies as unknown as readonly unknown[]).map(normalizeFamily),
    [],
  );

  const [query, setQuery] = useState(searchParams.get("q") ?? "");
  const [group, setGroup] = useState(searchParams.get("group") ?? "all");
  const [level, setLevel] = useState(searchParams.get("level") ?? "all");
  const [viewport, setViewport] = useState<ViewportPreset>(() => {
    const candidate = searchParams.get("viewport");
    return candidate === "wide" || candidate === "desktop" || candidate === "tablet" || candidate === "mobile"
      ? candidate
      : "desktop";
  });
  const [theme, setTheme] = useState<PreviewTheme>(
    searchParams.get("theme") === "light" ? "light" : "dark",
  );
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
  const resultListRef = useRef<HTMLElement>(null);
  const previewScrollRef = useRef<HTMLDivElement>(null);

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

  useEffect(() => {
    const syncFromHistory = () => {
      const params = new URLSearchParams(window.location.search);
      setView((params.get("view") === "source" ? "source" : "inventory") as BrowserView);
      setRequestedInventoryId(params.get("id") ?? "");
      setRequestedFamily(params.get("family") ?? "");
      setRequestedPageParam(params.get("page") ?? "");
      setRequestedIndexParam(params.get("index") ?? "");
      setQuery(params.get("q") ?? "");
      setGroup(params.get("group") ?? "all");
      setLevel(params.get("level") ?? "all");
      const nextViewport = params.get("viewport");
      setViewport(
        nextViewport === "wide" || nextViewport === "desktop" || nextViewport === "tablet" || nextViewport === "mobile"
          ? nextViewport
          : "desktop",
      );
      setTheme(params.get("theme") === "light" ? "light" : "dark");
    };
    window.addEventListener("popstate", syncFromHistory);
    return () => window.removeEventListener("popstate", syncFromHistory);
  }, []);

  const inventoryGroups = useMemo(
    () => uniqueSorted(inventory.map((entry) => entry.category)),
    [inventory],
  );
  const sourceGroups = useMemo(
    () => uniqueSorted(families.map((family) => family.group)),
    [families],
  );
  const levels = useMemo(() => uniqueSorted(inventory.map((entry) => entry.level)), [inventory]);

  const filteredInventory = useMemo(
    () => inventory.filter((entry) => inventoryMatchesFilters(entry, group, level, query)),
    [group, inventory, level, query],
  );

  const filteredFamilies = useMemo(
    () => families.filter((family) => familyMatchesFilters(family, group, query)),
    [families, group, query],
  );

  const selectedInventory =
    inventory.find((entry) => entry.id === requestedInventoryId) ??
    filteredInventory[0] ??
    inventory[0] ??
    null;
  const selectedFamily =
    families.find((family) => family.component === requestedFamily) ??
    filteredFamilies[0] ??
    families[0] ??
    null;
  const binding = useMemo(() => safePreviewBinding(selectedInventory), [selectedInventory]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.has("viewport")) return;
    const frame = requestAnimationFrame(() => setViewport(binding.viewport || "desktop"));
    return () => cancelAnimationFrame(frame);
  }, [binding.id, binding.viewport]);

  const primaryBoundFamily = binding.families[0] || selectedInventory?.runtimeFamilies[0] || "";
  const previewFamily =
    view === "source"
      ? selectedFamily
      : families.find((family) => family.component === primaryBoundFamily) ?? null;

  const pageOptions = useMemo(() => {
    const options = [...(previewFamily?.pages ?? [])];
    const bindingFile = normalizeSourceFile(binding.sourceFile);
    if (bindingFile && !options.some((page) => page.file === bindingFile)) {
      options.unshift(normalizePage(bindingFile, 0));
    }
    return options;
  }, [binding.sourceFile, previewFamily]);

  const requestedPage = normalizeSourceFile(requestedPageParam);
  const selectedPage =
    pageOptions.find((page) => page.file === requestedPage) ??
    pageOptions.find((page) => page.file === normalizeSourceFile(binding.sourceFile)) ??
    pageOptions[0] ??
    null;
  const requestedIndex = Number.parseInt(requestedIndexParam, 10);
  const defaultIndex = view === "inventory" ? binding.occurrence : 0;
  const selectedIndex = Math.min(
    Math.max(0, Number.isFinite(requestedIndex) ? requestedIndex : defaultIndex),
    Math.max(0, (selectedPage?.count ?? 1) - 1),
  );

  const selectedName =
    view === "inventory"
      ? selectedInventory?.name || selectedInventory?.id || "Inventory item"
      : selectedFamily?.component || "Source family";
  const activeKey = selectionKey(view, selectedInventory, selectedFamily);
  const isCustomDemo = view === "inventory" && binding.kind === "demo";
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
    if (selectedPage?.file) params.set("page", selectedPage.file);
    params.set("index", String(selectedIndex));
    return `/library/preview/?${params.toString()}`;
  }, [selectedFamily, selectedIndex, selectedInventory, selectedPage?.file, theme, view]);

  const previewKey = `${previewUrl}:${reloadToken}`;
  const previewStatus = previewState?.key === previewKey ? previewState.status : "loading";
  const attachPreviewFrame = useCallback((frame: HTMLIFrameElement | null) => {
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
    params.delete("group");
    params.delete("level");
    setView(nextView);
    setGroup("all");
    setLevel("all");
    setRequestedPageParam("");
    setRequestedIndexParam("");
    if (nextView === "inventory") {
      params.delete("family");
      if (!params.get("id") && inventory[0]) params.set("id", inventory[0].id);
      setRequestedFamily("");
      setRequestedInventoryId(params.get("id") ?? inventory[0]?.id ?? "");
    } else {
      params.delete("id");
      if (!params.get("family") && families[0]) params.set("family", families[0].component);
      setRequestedInventoryId("");
      setRequestedFamily(params.get("family") ?? families[0]?.component ?? "");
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
    setRequestedPageParam("");
    setRequestedIndexParam("");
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
    replaceQueryValue("viewport", nextViewport, "desktop");
  };

  const selectTheme = (nextTheme: PreviewTheme) => {
    setTheme(nextTheme);
    replaceQueryValue("theme", nextTheme, "dark");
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

  return (
    <main
      className="component-browser"
      data-browser-ready={browserReady ? "true" : "false"}
      data-browser-view-current={view}
    >
      <header className="component-browser__masthead">
        <Link className="component-browser__brand" href="/" aria-label="Back to the Lama Lama website">
          <span aria-hidden="true">LL</span>
          <span>Component system</span>
        </Link>
        <div className="component-browser__masthead-copy">
          <span>Isolated specimen browser</span>
          <span>{inventory.length} inventory items · {families.length} source families</span>
        </div>
        <Link className="component-browser__site-link" href="/">
          View website <span aria-hidden="true">↗</span>
        </Link>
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
              onClick={() => switchView("inventory" as BrowserView)}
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
              onClick={() => switchView("source" as BrowserView)}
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

          <nav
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
                            <span className="component-browser__result-id">{entry.id}</span>
                            <span className="component-browser__result-name">{entry.name}</span>
                            <span className="component-browser__result-meta">{entry.level}</span>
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
          </nav>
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
              <a href={previewUrl} target="_blank" rel="noreferrer">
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
                <strong>{binding.state || selectedInventory?.name}</strong>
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
                        {page.label}{page.count > 1 ? ` · ${page.count}` : ""}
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
                    value={selectedIndex}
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
                <MetadataRow label="Category" value={selectedInventory.category} />
                <MetadataRow label="Level" value={selectedInventory.level} />
                <MetadataRow label="Confidence" value={selectedInventory.confidence} />
                <MetadataRow label="Evidence" value={selectedInventory.evidenceStatus} />
              </InspectorBlock>
              <InspectorBlock label="Purpose">
                <p>{selectedInventory.purpose || "No purpose note recorded."}</p>
              </InspectorBlock>
              <InspectorBlock label="Interaction / states">
                <p>{selectedInventory.interaction || "Presentational / no authored interaction."}</p>
              </InspectorBlock>
              {selectedInventory.observedTemplates ? (
                <InspectorBlock label="Observed templates"><p>{selectedInventory.observedTemplates}</p></InspectorBlock>
              ) : null}
              <InspectorList label="Source families" values={binding.families.length ? binding.families : selectedInventory.runtimeFamilies} />
              <InspectorList label="Project classes" values={selectedInventory.projectClasses} code />
              <InspectorList label="Utility classes" values={selectedInventory.utilityClasses} code />
              <InspectorBlock label="Preview binding">
                <MetadataRow label="Kind" value={binding.kind} />
                <MetadataRow label="State" value={binding.state} />
                <MetadataRow label="Selector" value={binding.selector} code />
                <MetadataRow label="Renderable" value={binding.renderable ? "Yes" : "Reference only"} />
                {binding.fallbackReason ? <p className="component-browser__notice">{binding.fallbackReason}</p> : null}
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
              <InspectorBlock label="Runtime family">
                <MetadataRow label="Group" value={selectedFamily.group} />
                <MetadataRow label="Wrapper" value={selectedFamily.wrapperExport} code />
                <MetadataRow label="Occurrences" value={selectedFamily.occurrences.toLocaleString()} />
                <MetadataRow label="Source pages" value={selectedFamily.sourcePageCount.toLocaleString()} />
              </InspectorBlock>
              <InspectorList label="Inventory coverage" values={selectedFamily.inventoryIds} />
              <InspectorBlock label="Selected source">
                <MetadataRow label="Page" value={selectedPage?.label} />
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
