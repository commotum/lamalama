"use client";

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { sourceFamilies } from "./catalog";
import { Missing } from "./missing";
import { Breadcrumbs, Kitchen, DefinitionLinks } from "./kitchen/browser";
import { definitions, editorTypes, inventoryRecords as inventoryEntries, findSample, galleryItems, homeFor, placeFor, resolveSample, sectionUrl, split, storyType, validEditorTarget } from "./kitchen/catalog";
import { reactName } from "./kitchen/reference";
import { chapters, selection } from "./sections/catalog";
import { Gallery } from "./gallery";
import { SiteTree, pageCount } from "./anatomy";
import { Icon, Pixel, type IconName } from "./icons";
import { LocalLink, navigate, useLibraryTheme, useLocationParams, usePreference } from "./navigation";
import { categories, matches, matchesStory, stories, storyForId, storyHref, type Category } from "./stories";
import { Foundations, foundationPages } from "./foundations";
import { useTokens } from "./tokens";
import { Playground } from "./playground";

const categoryIcons: Record<Category, IconName> = {
  Elements: "shapes", Components: "box", Sections: "rows", Pages: "library",
};

function Search({ close }: { close: () => void }) {
  const [query, setQuery] = useState("");
  const [index, setIndex] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const search = query.trim();
  const [theme] = useLibraryTheme();
  const system = useTokens(theme);
  const allResults = [
    ...search ? [...definitions.values()].filter(item => matches([item.type, reactName(item.type), item.family].join(" "), search))
      .sort((a, b) => Number(b.type.toLowerCase() === search.toLowerCase()) - Number(a.type.toLowerCase() === search.toLowerCase()))
      .map(item => ({
      name: item.type, info: item.family + " / " + item.level, href: homeFor(item.type), icon: "box" as const,
    })) : [],
    ...search ? chapters.flatMap(chapter => chapter.sections.filter(s => matches(chapter.label+" "+s.label, search))
      .map(s => ({ name: s.label, info: chapter.label, icon: "rows" as const, href: sectionUrl({section:s.id,parts:[]}) }))) : [],
    ...matches("Site tree pages hierarchy anatomy", search) ? [{ name: "Site", href: "/library/?view=hierarchy", icon: "tree" as const, info: "Pages" }] : [],
    ...stories.filter((item) => matchesStory(item, search)).map((item) => ({
      name: item.name, info: definitions.get(storyType(item))?.level ?? (item.category === "Pages" ? "Pages" : "Source examples"),
      href: storyHref(item), icon: categoryIcons[item.category],
    })),
    ...foundationPages.filter((item) => matches(item.label, search)).map((item) => ({
      name: item.label, info: "Foundations", href: `/library/?view=${item.key}`, icon: item.icon,
    })),
    ...(system?.tokens ?? []).filter((item) => matches([item.key, item.name, item.display, item.hex].join(" "), search)).map((item) => ({
      name: item.key, info: item.group, href: `/library/?view=tokens&q=${encodeURIComponent(item.key)}`, icon: "stack" as const,
    })),
    ...inventoryEntries.filter((item) => matches([item.id, item.name, item.reactExport, ...item.projectClasses].join(" "), search)).map((item) => ({
      name: item.name, info: item.id, href: storyHref(storyForId.get(item.id)!, item.id), icon: "box" as const,
    })),
    ...sourceFamilies.filter((item) => matches(`${item.component} ${item.wrapperExport}`, search)).map((item) => ({
      name: item.component, info: "Source", href: `/library/?view=source&family=${encodeURIComponent(item.component)}`, icon: "code" as const,
    })),
  ];
  const seen = new Set<string>();
  const results = search ? allResults.filter(item => {
    if (seen.has(item.href)) return false;
    seen.add(item.href);
    return true;
  }).sort((a, b) => {
    const rank = (entry: typeof a) => entry.info === search.toLowerCase() ? 0 : entry.name.toLowerCase().startsWith(search.toLowerCase()) ? 1 : 2;
    return rank(a) - rank(b);
  }) : allResults.slice(0, stories.length + foundationPages.length + 1);

  useEffect(() => {
    const node = dialog.current!;
    node.setAttribute("closedby", "any");
    node.showModal();
    return () => node.close();
  }, []);

  useEffect(() => {
    list.current?.children[index]?.scrollIntoView({ block: "nearest" });
  }, [index, query]);

  return (
    <dialog ref={dialog} aria-label="Search the design system" className="ds-search-dialog" onCancel={close}>
      <div>
        <label className="ds-search-line">
          <Icon name="search" size={22} />
          <input type="search" aria-label="Search design system" placeholder="Search components, tokens, and IDs…" value={query}
            role="combobox" aria-controls="ds-search-results" aria-expanded="true" aria-autocomplete="list"
            aria-activedescendant={results.length ? `ds-hit-${index}` : undefined}
            onKeyDown={(event) => {
              if (!results.length) return;
              if (event.key === "ArrowDown" || event.key === "ArrowUp") {
                event.preventDefault();
                setIndex((i) => (i + (event.key === "ArrowDown" ? 1 : -1) + results.length) % results.length);
              }
              if (event.key === "Enter") {
                event.preventDefault();
                (list.current?.children[index] as HTMLElement | undefined)?.click();
              }
            }}
            onChange={(event) => { setQuery(event.target.value); setIndex(0); }} />
          <button type="button" aria-label="Close search" onClick={close}><kbd>Esc</kbd></button>
        </label>
        <div className="ds-search-results" ref={list} id="ds-search-results" role="listbox" aria-label="Results">
          {results.map((item, i) => {
            const key = item.href + item.info;
            const attributes = {
              id: `ds-hit-${i}`,
              role: "option",
              tabIndex: -1,
              "aria-selected": index === i,
              onMouseMove: () => setIndex(i),
              onClick: close,
              href: item.href,
            };
            const content = <><Icon name={item.icon} /><span>{item.name}</span><small className="ds-mono">{item.info}</small></>;
            return item.info === "Source" ? <a key={key} {...attributes}>{content}</a> : <LocalLink key={key} {...attributes}>{content}</LocalLink>;
          })}
        </div>
        {!results.length && <p className="ds-quiet">No matches for “{search}”. Try a component name or ID.</p>}
      </div>
    </dialog>
  );
}

function NavItem({ href, children, icon, count, current }: {
  href: string; children: ReactNode; icon: IconName; count?: number; current?: boolean;
}) {
  return (
    <LocalLink href={href} className="ds-nav-item" aria-current={current ? "page" : undefined}>
      <Icon name={icon} />{children}
      {count !== undefined && <small className="ds-mono">{count}</small>}
    </LocalLink>
  );
}

export function Explorer({ initial }: { initial: string }) {
  const params = useLocationParams(initial);
  const view = params.get("view");
  const path = params.getAll("path");
  const allowed = new Set(["theme"]);
  const isComponent = params.has("component");
  const isPart = params.has("part");
  if (isComponent) {
    if (!validEditorTarget(params)) return <Missing />;
    for (const key of ["component", "example", "from", "mode", "canvas", "args", "compare", "zoom", "size"]) allowed.add(key);
  } else if (isPart) {
    const type = params.get("part")!;
    if (!definitions.has(type) || (path.length && split(path.at(-1)!).type !== type)) return <Missing />;
    allowed.add("part");
  } else if (params.has("category")) {
    if (!categories.some(level => level === params.get("category"))) return <Missing />;
    allowed.add("category");
  } else if (view !== null) {
    if (!["gallery", "tree", "hierarchy"].includes(view) && !foundationPages.some(p => p.key === view)) return <Missing />;
    allowed.add("view");
    if (view === "tree") {
      if (params.has("page") && storyForId.get(params.get("page")!)?.category !== "Pages") return <Missing />;
      allowed.add("page");
      allowed.add("device");
    }
    if (view === "tokens") allowed.add("q");
  }
  if (view === "hierarchy" || ((isComponent || isPart) && path.length)) {
    if (!resolveSample(params) || (path.length && !params.has("section"))) return <Missing />;
    for (const key of ["section", "state", "size", "slug", "path"]) allowed.add(key);
  }
  for (const key of params.keys()) {
    if (!allowed.has(key) || (key !== "path" && params.getAll(key).length > 1)) return <Missing />;
  }
  return <Workspace params={params} />;
}

function Workspace({ params }: { params: URLSearchParams }) {
  const [savedTheme, setTheme] = useLibraryTheme();
  const linkedTheme = params.get("theme");
  const theme = linkedTheme === "light" || linkedTheme === "dark" ? linkedTheme : savedTheme;
  const example = params.get("example");
  const [layout, setLayout] = usePreference("layout", "grid");
  const [searching, setSearching] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [drawer, setDrawer] = useState(false);
  const workspace = useRef<HTMLDivElement>(null);
  const galleryPositions = useRef(new Map<string, number>());
  const menuButton = useRef<HTMLButtonElement>(null);
  const hierarchy = params.get("view") === "hierarchy";
  const subject = definitions.get(params.get("part") ?? "");
  const requested = params.get("component");
  const selected = stories.find(item => item.key === requested);
  const foundation = foundationPages.find((item) => item.key === params.get("view"));
  const tree = params.get("view") === "tree";
  const filter = params.get("category") ?? "";
  const gallery = selected || foundation || tree || hierarchy || subject ? null : `${layout}/${filter}`;
  const tokenQuery = params.get("q") ?? "";
  const page = subject?.type ?? selected?.key ?? foundation?.key ?? (hierarchy ? "hierarchy" : tree ? "tree" : "home");
  const type = subject?.type ?? (selected ? storyType(selected, example) : undefined);
  const active = subject ?? (type && definitions.get(type) || undefined);
  const activeLevel = hierarchy ? "Sections" : selected?.category === "Pages" ? "Pages" : active?.level;
  const place = subject && placeFor(params, subject);
  const sample = place?.sample ?? findSample(params);
  const section = selection(sample.section).section;
  const title = hierarchy ? section.label : type ?? foundation?.label ?? (tree ? "Site tree" : filter || "Gallery");

  // The workspace scrolls independently of the document, so browser Back
  // cannot restore a gallery position on its own.
  const branch = place?.path.join("/");
  useLayoutEffect(() => {
    workspace.current?.scrollTo({ top: gallery ? galleryPositions.current.get(gallery) ?? 0 : 0 });
  }, [page, example, gallery, tokenQuery, section, branch, sample.example, sample.state]);

  useLayoutEffect(() => {
    const current = document.querySelector<HTMLElement>(hierarchy ? '.ds-page-sections [aria-current="page"]' : '.ds-nav [aria-current="page"]');
    if (hierarchy && section.id === "H1") {
      current?.closest("nav")?.scrollTo({ top: 0 });
      return;
    }
    current?.scrollIntoView({ block: "nearest" });
    // When the active link is aligned to the bottom edge, a sticky category
    // can cover half the top link. Start the visible list at a whole row.
    const group = current?.closest("details[open]");
    const nav = group?.closest("nav");
    const heading = group?.querySelector("summary");
    if (!group || !nav || !heading) return;
    const edge = heading.getBoundingClientRect().bottom;
    for (const item of group.querySelectorAll(".ds-child")) {
      const row = item.getBoundingClientRect();
      if (row.bottom <= edge + 1) continue;
      if (row.top < edge - 1) nav.scrollTop += Math.ceil(row.bottom - edge);
      break;
    }
  }, [page, drawer, collapsed, hierarchy, section]);

  useEffect(() => {
    const desktop = window.matchMedia("(min-width: 961px)");
    const closeDrawer = () => { if (desktop.matches) setDrawer(false); };
    desktop.addEventListener("change", closeDrawer);
    return () => desktop.removeEventListener("change", closeDrawer);
  }, []);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape" && drawer && !searching) {
        setDrawer(false);
        menuButton.current?.focus();
      }
      const field = (event.target as HTMLElement)?.closest("input, select, textarea, [contenteditable]");
      if (event.key.toLowerCase() === "k" && (event.ctrlKey || event.metaKey) || (event.key === "/" && !field)) {
        event.preventDefault();
        setSearching(true);
      }
    };
    const onNavigate = () => { setDrawer(false); setSearching(false); };
    window.addEventListener("keydown", onKey);
    window.addEventListener("popstate", onNavigate);
    window.addEventListener("library:change", onNavigate);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("popstate", onNavigate);
      window.removeEventListener("library:change", onNavigate);
    };
  }, [drawer, searching]);

  return (
    <div className="ds" data-scheme={theme} data-collapsed={collapsed} data-drawer={drawer}>
      <a className="ds-skip" href="#ds-content">Skip to content</a>
      <button type="button" aria-label="Close sidebar" className="ds-scrim" onClick={() => setDrawer(false)} tabIndex={-1} />
      <aside className="ds-side" id="ds-navigation" aria-label="Design system">
        <div className="ds-brand-row">
          <LocalLink href="/library/" className="ds-brand" title="Component gallery"><Pixel />Playground</LocalLink>
          <button type="button" className="ds-icon ds-mobile" aria-label="Close navigation" onClick={() => setDrawer(false)}><Icon name="close" /></button>
        </div>
        <button className="ds-search" type="button" onClick={() => setSearching(true)} aria-keyshortcuts="Control+k Meta+k /">
          <Icon name="search" />Search…<kbd>⌘ K</kbd>
        </button>
        <nav className="ds-nav" aria-label="Library navigation">
          <div className="ds-nav-group">
            <NavItem icon="tree" href="/library/?view=hierarchy" current={hierarchy}>Site</NavItem>
            <NavItem icon="grid" href="/library/?view=gallery" current={page === "home"} count={galleryItems.length}>Gallery</NavItem>
            <a className="ds-nav-item" href="/library/sections/"><Icon name="rows" />Sections Viewer</a>
          </div>
          <div className="ds-nav-group">
            <h2 className="ds-mono">[ Playground ]</h2>
            {categories.map(level =>
              <details key={level} open={activeLevel === level || undefined}>
                <summary className="ds-nav-item"><Icon name={categoryIcons[level]} />{level}<Icon name="next" size={14} /></summary>
                {level === "Pages" ? stories.filter(s => s.category === level).map(item =>
                  <LocalLink className="ds-child" key={item.key} href={storyHref(item)} aria-current={item === selected ? "page" : undefined}>{item.name}</LocalLink>
                ) : level === "Sections" ? chapters.map(chapter =>
                  <details className="ds-page-sections" key={chapter.label} open={hierarchy && chapter.sections.includes(section) || undefined}>
                    <summary className="ds-nav-item">{chapter.label}<Icon name="next" size={14}/></summary>
                    {chapter.sections.map(item =>
                      <LocalLink className="ds-child" key={item.id} href={sectionUrl({ section: item.id, parts: [] })}
                        aria-current={hierarchy && item === section ? "page" : undefined}>{item.label}</LocalLink>)}
                  </details>
                ) : <DefinitionLinks level={level} current={type}/>}
              </details>)}
          </div>
          <div className="ds-nav-group">
            <h2 className="ds-mono">[ Foundations ]</h2>
            {foundationPages.map(({ key, label, icon }) => (
              <NavItem key={key} icon={icon} href={`/library/?view=${key}`} current={page === key}>{label}</NavItem>
            ))}
          </div>
          <div className="ds-nav-group ds-reference">
            <h2 className="ds-mono">[ Reference ]</h2>
            <NavItem icon="tree" href="/library/?view=tree" current={page === "tree"} count={pageCount}>Page templates</NavItem>
            <details>
              <summary className="ds-nav-item"><Icon name="code"/>Source examples<Icon name="next" size={14}/></summary>
              {stories.filter(s => s.category !== "Pages" && !editorTypes.has(s.key)).map(item =>
                <LocalLink className="ds-child" key={item.key} href={storyHref(item)} aria-current={item === selected && !active ? "page" : undefined}>{item.name}</LocalLink>)}
            </details>
            <a className="ds-nav-item" href="/library/?view=inventory"><Icon name="library" />Inventory <small className="ds-mono">{inventoryEntries.length}</small></a>
            <a className="ds-nav-item" href="/library/?view=source"><Icon name="code" />Source families <small className="ds-mono">{sourceFamilies.length}</small></a>
            <a className="ds-nav-item ds-mobile" href="/" target="_blank" rel="noreferrer"><Icon name="arrow" />View site</a>
          </div>
        </nav>
      </aside>
      <div className="ds-workspace" ref={workspace} inert={drawer || undefined}
        onScroll={(event) => { if (gallery) galleryPositions.current.set(gallery, event.currentTarget.scrollTop); }}>
        <header className="ds-bar">
          <button type="button" className="ds-icon ds-desktop" aria-controls="ds-navigation" aria-expanded={!collapsed}
            aria-label={collapsed ? "Show sidebar" : "Hide sidebar"} onClick={() => setCollapsed(!collapsed)}><Icon name="panel" size={19} /></button>
          <button type="button" className="ds-icon ds-mobile" aria-label="Open navigation" aria-controls="ds-navigation" aria-expanded={drawer}
            ref={menuButton} onClick={() => { setDrawer(true); requestAnimationFrame(() => document.querySelector<HTMLAnchorElement>(".ds-brand")?.focus()); }}>
            <Icon name="menu" size={20} />
          </button>
          {(!gallery || filter) && <LocalLink className="ds-home" href="/library/" aria-label="Back to Gallery">
            <Icon name="left" size={15} />Gallery
          </LocalLink>}
          <nav aria-label="Breadcrumb">
            {hierarchy || subject || params.has("path") ?
              <Breadcrumbs sample={sample} path={place?.path ?? params.getAll("path")} /> :
              <>
                {selected && <><LocalLink className="ds-crumb-category" href={"/library/?category=" + encodeURIComponent(active?.level ?? selected.category)}>
                  {active?.level ?? selected.category}</LocalLink><span className="ds-crumb-category" aria-hidden="true">/</span></>}
                {foundation && <><span className="ds-desktop">Foundations</span><span className="ds-desktop" aria-hidden="true">/</span></>}
                <strong>{title}</strong>
              </>}
          </nav>
          <button type="button" className="ds-icon ds-mobile" onClick={() => setSearching(true)} aria-label="Search components"><Icon name="search" size={21} /></button>
          <a href="/" className="ds-site-link ds-desktop" target="_blank" rel="noreferrer">View site <Icon name="arrow" size={14} /></a>
          <div className="ds-switch" role="group" aria-label="Color mode">
            {(["light", "dark"] as const).map((value) => (
              <button key={value} type="button" title={`${value === "light" ? "Light" : "Dark"} mode`}
                aria-label={`${value === "light" ? "Light" : "Dark"} mode`} aria-pressed={theme === value}
                onClick={() => {
                  setTheme(value);
                  if (linkedTheme) {
                    params.delete("theme");
                    navigate(`/library/?${params}`, true);
                  }
                }}><Icon name={value === "light" ? "sun" : "moon"} size={17} /></button>
            ))}
          </div>
        </header>
        <main id="ds-content" tabIndex={-1} className={selected || subject || hierarchy ? "ds-main ds-main--story" : foundation ? "ds-main" : "ds-main ds-main--gallery"}>
          {subject || hierarchy ? <Kitchen params={params} definition={subject} /> : selected ? (
            <Playground story={selected} params={params} key={selected.key} theme={theme} />
          ) : foundation ? (
            <Foundations page={foundation} key={foundation.key} theme={theme} query={tokenQuery} />
          ) : tree ? (
            <SiteTree page={params.get("page")} mobile={params.get("device") === "mobile"} />
          ) : (
            <Gallery theme={theme} layout={layout} setLayout={setLayout} filter={filter} />
          )}
        </main>
      </div>
      {searching && <Search close={() => setSearching(false)} />}
    </div>
  );
}
