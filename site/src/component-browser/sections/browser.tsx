"use client";

import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { Icon, Pixel } from "../icons";
import { locate, prepareInstance } from "../kitchen/instance";
import { reference } from "../kitchen/reference";
import { Missing } from "../missing";
import { LocalLink, navigate, useLocationParams } from "../navigation";
import { sectionLink } from "./actions";
import { chapters, sections, lookupSection, sectionDestination, sectionHref, selection, type Section } from "./catalog";
import { collectParts, partName, type Part } from "./parts";
import { spotlight } from "./spotlight";

type Selected = ReturnType<typeof selection>;

function PageNav({ chapter, phone }: Pick<Selected, "chapter"> & { phone: boolean }) {
  const nav = useRef<HTMLElement>(null);
  useEffect(() => {
    nav.current?.querySelector("[aria-current]")?.scrollIntoView({ inline: "nearest", block: "nearest" });
  }, [chapter]);
  return <header className="ks-header">
    <a className="ks-logo" href="/library/" aria-label="Back to Gallery">
      <Pixel size={23} />Gallery
    </a>
    <nav ref={nav} aria-label="Pages">
      {chapters.map((item) => <LocalLink key={item.label} href={sectionHref(item.sections[0], undefined, phone)}
        aria-current={item === chapter ? "page" : undefined}>{item.label}</LocalLink>)}
    </nav>
    <div className="ks-index-label">Sections <span>[ {String(chapter.sections.length).padStart(2, "0")} ]</span></div>
  </header>;
}

type Focus = {
  active: Part | null;
  pinned: Part | null;
  hover: (part: Part) => void;
  leave: (part: Part) => void;
  collapse: (part: Part) => void;
  pin: (part: Part) => void;
  activate: (part: Part) => void;
  editHref?: (path: string[]) => string;
};

function containsChild(parent: Part, part: Part): boolean {
  return parent.children.some((child) => child === part || containsChild(child, part));
}

function PartRow({ part, focus, open, parents = [] }: { part: Part; focus: Focus; open?: boolean; parents?: string[] }) {
  const path = [...parents, partName(part)];
  const note = part.component ? reference[part.component] : undefined;
  const description = useId();
  // A newly opened project reveals its branch and the parent list. The
  // index toggle can still hide it without closing the project itself.
  const opened = part.liveOpen ? partName(part) : part.children.filter((child) => child.liveOpen).map(partName).join("\n");
  const [branch, setBranch] = useState({ opened, unfolded: !!opened || (part.expanded ?? open ?? false) });
  if (branch.opened !== opened) setBranch({ opened, unfolded: !!opened || branch.unfolded });
  const expanded = part.disclosed ?? branch.unfolded;
  const nested = part.disclosed !== undefined || part.children.length > 0;
  const pinned = focus.pinned === part;
  return <li>
    <div className="ks-part" data-active={focus.active === part || undefined}
      onPointerEnter={(event) => { if (event.pointerType !== "touch") focus.hover(part); }}
      onPointerLeave={() => focus.leave(part)}
      onFocus={(event) => {
        if (!event.target.matches(":focus-visible")) return;
        event.currentTarget.scrollIntoView({ block: "nearest", inline: "nearest" });
        focus.hover(part);
      }}
      onBlur={() => focus.leave(part)}>
      <button type="button" data-option={part.pressed !== undefined || undefined} aria-pressed={part.activate ? part.pressed : pinned}
        aria-expanded={part.disclosed ?? part.liveOpen} aria-current={part.current ? "step" : undefined}
        className="ks-name" aria-describedby={note && description} onClick={() => part.activate ? focus.activate(part) : focus.pin(part)}>
        <span>{part.instance ? <>{part.instance} <span className="ks-component">({part.component})</span></> : partName(part)}</span>
        {(pinned || part.current || part.pressed) && <span className="ks-pin" aria-hidden="true" />}
      </button>
      {part.component && focus.editHref && <LocalLink className="ds-edit-part" href={focus.editHref(path)}
        aria-label={"Edit " + partName(part)} title={"Edit " + partName(part)}><Icon name="arrow" size={15} /></LocalLink>}
      {nested && <button type="button" className="ks-toggle" aria-expanded={expanded}
        aria-label={(expanded ? "Collapse " : "Expand ") + partName(part)}
        onClick={() => {
          if (part.disclosed !== undefined) return focus.activate(part);
          if (expanded) focus.collapse(part);
          setBranch({ opened, unfolded: !expanded });
        }}>{expanded ? "−" : "+"}</button>}
      {note && <span id={description} hidden>{note.appearance} {note.behavior} {note.content}</span>}
    </div>
    {nested && expanded && <ul>{part.children.map((child, index) =>
      <PartRow key={child.component === "Project Row" ? partName(child) : index + partName(child)} part={child} parents={path} focus={focus} />)}</ul>}
  </li>;
}

export function Parts({ doc, section, target, editHref }: { doc: Document; section: Section; target: string; editHref?: Focus["editHref"] }) {
  const list = useRef<HTMLUListElement>(null);
  const [missing, setMissing] = useState(false);
  const [items, setItems] = useState<Part[]>([]);
  const [hovered, hover] = useState<Part | null>(null);
  const [pinned, pin] = useState<Part | null>(null);
  const active = hovered ?? pinned;
  useLayoutEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams(target);
    const state = params.get("state");
    let path = params.getAll("part");
    let preparing = !!state || path.length > 0;
    let raf = 0;
    const refresh = () => {
      if (raf || preparing || controller.signal.aborted) return;
      raf = requestAnimationFrame(() => {
        raf = 0;
        const parts = collectParts(doc, section);
        const branch = locate(parts, path);
        if (path.length && !branch.length) setMissing(true);
        for (const ancestor of branch.slice(0, -1)) ancestor.expanded = true;
        path = [];
        hover(null);
        pin(branch.at(-1) ?? null);
        setItems(parts);
      });
    };
    if (preparing) {
      void prepareInstance(doc, section, state, controller.signal, path).then(() => {
        preparing = false;
        refresh();
      });
    } else refresh();
    // Limit observation to state changes. Repeated text animations, clocks,
    // video time updates and the spotlight itself must never rebuild the tree.
    const observer = new MutationObserver((records) => {
      if (records.some((change) => change.type === "attributes" ||
          (change.target as Element).matches(".replica-menu__scroll, .replica-video-controls, .replica-video-controls__left"))) refresh();
    });
    const menu = doc.querySelector(".replica-menu");
    if (menu) observer.observe(menu, {
      subtree: true, childList: true, attributes: true, attributeFilter: ["aria-expanded", "aria-valuenow"],
    });
    const controls = [
      ".js-sticky-item", ".js-settings-container", ".js-sticky-video-room", ".ll-section--contact",
      ".js-mobile-toggle-button", ".js-toggle-thumbnails", ".js-case-item", ".js-work-categories .js-tag-item",
      ".replica-video-controls", ".replica-video-controls__left", ".js-dark", ".js-light",
    ];
    for (const node of doc.querySelectorAll(controls.join(", "))) {
      observer.observe(node, {
        childList: node.matches(".replica-video-controls, .replica-video-controls__left"),
        attributeFilter: ["data-replica-collapsed", "data-replica-camera-active", "aria-expanded", "aria-pressed", "data-replica-case-state"],
      });
    }
    // The hover label animates one character at a time. Only the first and
    // last change affect which parts exist.
    const visible = new Set<Element>();
    const labels = new ResizeObserver((entries) => {
      for (const { target, contentRect } of entries) {
        const shown = contentRect.width > 0;
        if (shown === visible.has(target)) continue;
        if (shown) visible.add(target);
        else visible.delete(target);
        refresh();
      }
    });
    for (const node of doc.querySelectorAll(".ll-block--case-item-title .js-view-hover")) labels.observe(node);
    return () => { controller.abort(); labels.disconnect(); observer.disconnect(); cancelAnimationFrame(raf); };
  }, [doc, section, target]);
  useLayoutEffect(() => {
    const root = list.current;
    // Follow taps in the preview on short screens. Keep the index steady
    // when a visitor is using its own Next and Back controls repeatedly.
    if (!root || root.contains(document.activeElement)) return;
    const selected = root.querySelector(".ks-part[data-active]");
    const step = root.querySelector('[aria-current="step"]');
    const services = root.querySelector('.ks-name[aria-expanded="true"]')?.closest("li");
    (selected ?? step ?? services)?.scrollIntoView({ block: "nearest" });
  }, [items]);
  useLayoutEffect(() => {
    if (active) return spotlight(active);
  }, [active]);
  useEffect(() => {
    const clear = () => { hover(null); pin(null); };
    const escape = (event: KeyboardEvent) => { if (event.key === "Escape") clear(); };
    document.addEventListener("keydown", escape);
    doc.addEventListener("keydown", escape);
    doc.addEventListener("pointerdown", clear);
    return () => {
      document.removeEventListener("keydown", escape);
      doc.removeEventListener("keydown", escape);
      doc.removeEventListener("pointerdown", clear);
    };
  }, [doc]);
  if (missing) return <Missing />;
  const focus: Focus = {
    active, pinned, hover, editHref,
    activate: (part) => {
      // Finish any temporary scroll before the action picks its own position.
      flushSync(() => { hover(null); pin(null); });
      if (part.liveOpen !== undefined) {
        part.nodes[0].scrollIntoView({ block: "center", inline: "nearest" });
      }
      part.activate?.();
    },
    // A click moves focus after the pointer has already entered the next row.
    // Blurring the previous toggle must only clear its own highlight.
    leave: (part) => hover((current) => current === part ? null : current),
    collapse: (part) => {
      if (pinned && containsChild(part, pinned)) pin(null);
    },
    pin: (part) => {
      hover(null);
      pin(part === pinned ? null : part);
    },
  };
  return <ul ref={list} className="ks-parts" data-inspecting={!!active || undefined} aria-label={section.label + " parts"}>
    {items.map((part, index) => <PartRow key={index + partName(part)} part={part} focus={focus}
      open={items.length === 1 && part.children.length < 8} />)}
  </ul>;
}

function Index({ chapter, example, section, phone, doc, target }: Selected & { phone: boolean; doc?: Document; target: string }) {
  const index = useRef<HTMLElement>(null);
  const [collapsed, collapse] = useState(false);
  const [initialTarget, setTarget] = useState(target);
  useLayoutEffect(() => {
    const panel = index.current!;
    const row = panel.querySelector<HTMLElement>("[aria-current=location]")!;
    if (row.offsetTop < panel.scrollTop || row.offsetTop + 240 > panel.scrollTop + panel.clientHeight) {
      panel.scrollTop = row.offsetTop;
    }
  }, [chapter, section]);
  return <nav ref={index} className="ks-index" aria-label={chapter.label + " sections"}>
    {chapter.examples && <label className="ks-example">
      <select aria-label={chapter.label === "Cases" ? "Project" : "Service"} value={example?.slug}
        onChange={(event) => navigate(sectionHref(section, event.target.value, phone))}>
        {chapter.examples.map((item) => <option key={item.slug} value={item.slug}>{item.title}</option>)}
      </select>
      <Icon name="down" size={15} />
    </label>}
    {chapter.sections.map((item) => <div key={item.id} className="ks-entry">
      <LocalLink className="ks-section" aria-current={item === section ? "location" : undefined}
        aria-expanded={item === section && !collapsed} href={sectionHref(item, example?.slug, phone)}
        onClick={(event) => {
          if (item !== section || event.ctrlKey || event.metaKey || event.shiftKey) return;
          event.preventDefault();
          if (doc) setTarget("");
          collapse(!collapsed);
        }}>
        <span className="ks-id">{item.id}</span><span>{item.label}</span>
        <span className="ks-fold" aria-hidden="true">{item === section && !collapsed ? "( − )" : "( + )"}</span>
      </LocalLink>
      {item === section && !collapsed && doc && <Parts key={item.id} section={item} doc={doc} target={initialTarget} />}
    </div>)}
  </nav>;
}

export function Stage({ href, title, phone, ready }: {
  href: string; title: string; phone: boolean; ready: (doc: Document) => void;
}) {
  const wrapper = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const [status, setStatus] = useState("loading");
  const [retry, setRetry] = useState(0);
  const w = phone ? 390 : 1792;
  const h = phone ? 844 : 1063;

  useLayoutEffect(() => {
    const area = wrapper.current!;
    const iframe = frame.current!;
    const position = () => {
      const scale = Math.min(area.clientWidth / w, area.clientHeight / h);
      iframe.style.transform = "translate(-50%, -50%) scale(" + scale + ")";
    };
    const observer = new ResizeObserver(position);
    observer.observe(area);
    position();
    return () => observer.disconnect();
  }, [w, h, retry]);

  useEffect(() => {
    const iframe = frame.current!;
    let observer: MutationObserver | undefined;
    const timeout = window.setTimeout(() => setStatus("failed"), 16000);
    const read = () => {
      const doc = iframe.contentDocument;
      if (!doc) return;
      const check = () => {
        const status = doc.querySelector<HTMLElement>(".section-frame")?.dataset.sectionReady;
        if (status !== "true" && status !== "failed") return;
        observer?.disconnect();
        clearTimeout(timeout);
        if (status === "true") ready(doc);
        setStatus(status);
      };
      observer?.disconnect();
      observer = new MutationObserver(check);
      observer.observe(doc, { subtree: true, attributes: true, attributeFilter: ["data-section-ready"], childList: true });
      check();
    };
    iframe.addEventListener("load", read);
    read();
    return () => {
      clearTimeout(timeout);
      observer?.disconnect();
      iframe.removeEventListener("load", read);
    };
  }, [ready, retry]);

  return <div className="ks-stage" ref={wrapper} data-status={status}>
    <iframe ref={frame} key={retry} title={title} src={href} width={w} height={h} />
    {status === "loading" && <span role="status" className="ks-loading">Loading…</span>}
    {status === "failed" && <button type="button" className="ks-retry" onClick={() => {
      setStatus("loading"); setRetry((n) => n + 1);
    }}>Reload section</button>}
  </div>;
}

function Workspace({ selected, phone, back, target, inspectHref }: {
  selected: Selected; phone: boolean; back: () => string; target: string; inspectHref: string;
}) {
  const { example, section } = selected;
  const [doc, ready] = useState<Document>();
  const desktopOnly = section.key === "next-service";
  const [expanded, expand] = useState(false);
  const previous = sections.indexOf(section);
  const jump = useCallback((delta: number) => {
    const next = sections[(previous + delta + sections.length) % sections.length];
    navigate(sectionHref(next, next.id[0] === section.id[0] ? example?.slug : undefined, phone));
  }, [previous, section, example, phone]);

  useEffect(() => {
    const visit = (event: Event) => {
      const path = (event as CustomEvent<string>).detail;
      const href = path === "#back" ? back() : sectionDestination(path, phone);
      if (!href) return;
      if (href === sectionHref(section, example?.slug, phone)) {
        doc?.querySelector<HTMLButtonElement>(".replica-menu.is-open .replica-hamburger")?.click();
      } else navigate(href, path === "#back");
    };
    const keypress = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        const menu = doc?.querySelector(".replica-menu.is-open");
        if (menu) {
          event.stopPropagation();
          const close = menu.querySelector<HTMLButtonElement>('.replica-menu-services > [aria-expanded="true"]')
            ?? menu.querySelector<HTMLButtonElement>(".replica-hamburger");
          close?.click();
          return;
        }
        if (!expanded && !doc?.querySelector(".section-spotlight, [data-spot-layer]")) {
          const contents = doc?.querySelector<HTMLButtonElement>('.js-toggle-thumbnails[aria-expanded="true"]');
          if (contents && section.key === "slide") contents.click();
          else if (["contents", "slide", "showreel"].includes(section.key)) navigate(back(), true);
        }
        expand(false);
      }
      if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey ||
        (event.target as Element)?.closest?.('select,input,textarea,[role="slider"]')) return;
      if (doc?.querySelector(".replica-pitchdeck") && event.key.startsWith("Arrow")) event.stopPropagation();
      if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
        event.preventDefault();
        jump(event.key === "ArrowRight" ? 1 : -1);
      }
    };
    document.addEventListener("keydown", keypress);
    doc?.addEventListener("keydown", keypress, true);
    doc?.addEventListener(sectionLink, visit);
    return () => {
      document.removeEventListener("keydown", keypress);
      doc?.removeEventListener("keydown", keypress, true);
      doc?.removeEventListener(sectionLink, visit);
    };
  }, [doc, jump, phone, section, example, back, expanded]);

  const frameUrl = "/library/sections/frame/?section=" + section.id +
    (example ? "&example=" + encodeURIComponent(example.slug) : "");
  return <div className="ks-workspace" data-expanded={expanded || undefined} data-phone={phone || undefined}>
    <div className="ks-preview">
      <Stage href={frameUrl} title={selected.chapter.label + " · " + section.label} phone={phone && !desktopOnly} ready={ready} />
      <div className="ks-controls">
        <button type="button" onClick={() => jump(-1)} aria-label="Previous section"><Icon name="left" /></button>
        <span>{section.id}</span>
        <button type="button" onClick={() => jump(1)} aria-label="Next section"><Icon name="right" /></button>
        {expanded ? <a className="ks-inspect" href="/library/" aria-label="Back to Gallery">
          <Icon name="left" size={14} /> Gallery
        </a> : <a className="ks-inspect" href={inspectHref} title="Inspect this section in the Playground">
          Inspect <Icon name="arrow" size={13} />
        </a>}
        <div className="ks-views">
          {desktopOnly ? <span className="ks-desktop-only">Desktop only</span> : <>
            <LocalLink href={sectionHref(section, example?.slug)} aria-label="Desktop" aria-current={!phone ? "true" : undefined}><Icon name="monitor" /></LocalLink>
            <LocalLink href={sectionHref(section, example?.slug, true)} aria-label="Phone" aria-current={phone ? "true" : undefined}><Icon name="phone" /></LocalLink>
          </>}
          <button type="button" aria-label={expanded ? "Show sections" : "Expand preview"} onClick={() => expand(!expanded)}>
            <Icon name={expanded ? "shrink" : "expand"} />
          </button>
        </div>
      </div>
    </div>
    <Index key={section.id} {...selected} phone={phone} doc={doc} target={target} />
  </div>;
}

export function SectionBrowser({ initial }: { initial: string }) {
  const params = useLocationParams(initial);
  const selected = lookupSection(params.get("section"), params.get("example"));
  if (!selected || [...params.keys()].some(key => !["section", "size", "part", "example", "state"].includes(key)
      || (key !== "part" && params.getAll(key).length > 1)) ||
      (params.has("size") && params.get("size") !== "phone")) return <Missing />;
  return <SectionView params={params} selected={selected} />;
}

function SectionView({ params, selected }: { params: URLSearchParams; selected: Selected }) {
  const phone = params.get("size") === "phone";
  const target = params.has("part") || params.has("state") ? params.toString() : "";
  const origin = useRef({ section: sections[0], slug: undefined as string | undefined });
  useEffect(() => {
    if (!["contents", "slide", "showreel"].includes(selected.section.key)) {
      origin.current = { section: selected.section, slug: selected.example?.slug };
    }
  }, [selected.section, selected.example]);
  const back = useCallback(() => sectionHref(origin.current.section, origin.current.slug, phone), [phone]);
  const playground = new URLSearchParams({ view: "hierarchy", section: selected.section.id });
  if (phone && selected.section.key !== "next-service") playground.set("size", "Mobile");
  if (selected.example && selected.example !== selection(selected.section.id).example) playground.set("slug", selected.example.slug);
  if (params.has("state")) playground.set("state", params.get("state")!);
  for (const name of params.getAll("part")) playground.append("path", name);
  const frameKey = selected.section.id + selected.route + phone + target;
  return <main className="ks">
    <PageNav chapter={selected.chapter} phone={phone} />
    <Workspace key={frameKey} selected={selected} phone={phone} target={target}
      back={back} inspectHref={"/library/?" + playground} />
  </main>;
}
