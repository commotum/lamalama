"use client";

import { useEffect, useLayoutEffect, useState } from "react";
import { componentCode } from "../snippets";
import { Icon } from "../icons";
import { CopyButton } from "../inspector";
import { LocalLink, navigate } from "../navigation";
import { Parts, Stage } from "../sections/browser";
import { chapters, sectionDestination, selection } from "../sections/catalog";
import { sectionLink } from "../sections/actions";
import { collectParts, partName, type Part } from "../sections/parts";
import { spotlight } from "../sections/spotlight";
import { storyForId, storyHref } from "../stories";
import { TypeNotes } from "./notes";
import { exampleFor, pageExample } from "./bindings";
import { Missing } from "../missing";
import { definitions, describe, editors, findSample, homeFor, locations, pageHref, partHref, placeFor, samples,
  sectionFrame, sectionUrl, viewerHref, split, type Definition, type Node, type Place, type Sample } from "./catalog";
import { locate, prepareInstance } from "./instance";
import { families } from "./reference";
import { stylesFor } from "./styles";

export function PartName({ name }: { name: string }) {
  const { instance, type } = split(name);
  return instance ? <>{instance} <span className="ds-kind">({type})</span></> : <>{type}</>;
}

export function Breadcrumbs({ sample, path }: { sample: Sample; path: string[] }) {
  const { chapter, section } = selection(sample.section, sample.example);
  return <>
    <span className="ds-ancestors">
      <LocalLink href="/library/?view=hierarchy">Site</LocalLink> /
      <LocalLink href={pageHref(sample)}>{chapter.label}</LocalLink> /
    </span>
    <LocalLink href={sectionUrl(sample)} className="ds-section-name">{section.label}</LocalLink>
    {path.map((name, i) => <span className="ds-path-step" key={i}> /
      <LocalLink href={partHref(sample, path.slice(0, i + 1))}><PartName name={name} /></LocalLink>
    </span>)}
  </>;
}

export function Branch({ nodes, path, sample, unfold = false }: { nodes: Node[]; path: string[]; sample: Sample; unfold?: boolean }) {
  const [open, setOpen] = useState<string[]>(() => unfold ? nodes.map(([name]) => name) : []);
  return <ul>{nodes.map(([name, children, kind]) => {
    const branch = [...path, name];
    const expanded = open.includes(name);
    return <li key={name}>
      <div className="ds-branch">
        {children.length ? <button type="button" aria-label={(expanded ? "Collapse " : "Expand ") + name}
          aria-expanded={expanded} onClick={() => setOpen(expanded ? open.filter(key => key !== name) : [...open, name])}>
          <Icon name={expanded ? "down" : "next"} size={14} /></button> : <i/>}
        <LocalLink href={kind === "local" ? sectionUrl(sample, branch) : partHref(sample, branch)}>
          <PartName name={name} /><Icon name="arrow" size={14} /></LocalLink>
      </div>
      {expanded && <Branch nodes={children} path={branch} sample={sample} unfold={unfold} />}
    </li>;
  })}</ul>;
}

function LocationLinks({ places }: { places: Place[] }) {
  return <ul className="ds-parents">{places.map(({ sample, path }) =>
    <li key={[sample.section, sample.example, sample.phone, ...path].join("/")}>
      <LocalLink href={sectionUrl(sample, path)}>
        <div>{describe(sample)}<small>{path.join(" / ")}</small></div><Icon name="arrow" size={15} />
      </LocalLink>
    </li>)}</ul>;
}

export function Paths({ definition, id, children }: { definition: Definition; id?: string; children?: React.ReactNode }) {
  const [more, setMore] = useState(false);
  const matches = locations(definition, id);
  const places = matches.length ? matches : locations(definition);
  if (!places.length) return null;
  return <section className="ds-paths">
    <div className="ds-band"><h2>Site hierarchy</h2>{children}</div>
    <LocationLinks places={places.slice(0, 4)} />
    {places.length > 4 && <details onToggle={event => setMore(event.currentTarget.open)}><summary>All {places.length} placements</summary>
      {more && <LocationLinks places={places.slice(4)} />}</details>}
  </section>;
}

// Keep all levels in the live editor, including controls inside a group.
function describeChildren(part: Part): Node[] {
  return part.children.map(child => [partName(child), describeChildren(child), child.local ? "local" : undefined]);
}

// A live section is the renderer even for parts that have no isolated
// workbook specimen. Fit the real DOM inside the canvas and leave it mounted.
function useFocus(doc: Document | undefined, part: Part | undefined, context: boolean, zoom: number) {
  useLayoutEffect(() => {
    const iframe = doc?.defaultView?.frameElement as HTMLIFrameElement | null;
    const area = iframe?.parentElement;
    if (!part || !doc || !area || !iframe) return;
    const release = spotlight(part);
    if (context) return release;
    const light = doc.querySelector<HTMLElement>(".section-spotlight");
    if (light) light.style.setProperty("opacity", "0", "important");
    const update = () => {
      // The prompt belongs to Field. An isolated response needs the
      // control's own bounds, since the spotlight overlaps its label.
      const response = part.component === "Input" || part.component === "Text Area";
      const rects = !response && light && !light.classList.contains("section-spotlight--split")
        ? [light.getBoundingClientRect()] : part.nodes.map(el => el.getBoundingClientRect());
      const x = Math.max(0, Math.min(...rects.map(r => r.left)));
      const y = Math.max(0, Math.min(...rects.map(r => r.top)));
      const r = Math.min(iframe.clientWidth, Math.max(...rects.map(r => r.right)));
      const b = Math.min(iframe.clientHeight, Math.max(...rects.map(r => r.bottom)));
      if (r <= x || b <= y) return;
      const scale = Math.min(zoom, (area.clientWidth - 24) / (r - x), (area.clientHeight - 24) / (b - y));
      iframe.style.setProperty("clip-path", "inset(" + [y, iframe.clientWidth-r, iframe.clientHeight-b, x].map(v => v + "px").join(" ") + ")");
      iframe.style.setProperty("--part-transform", "scale(" + scale + ") translate(" + (-(x+r)/2) + "px," + (-(y+b)/2) + "px)");
    };
    const observer = new ResizeObserver(update);
    observer.observe(area);
    for (const el of part.nodes) observer.observe(el);
    if (light) observer.observe(light);
    doc.addEventListener("scroll", update, true);
    update();
    return () => {
      doc.removeEventListener("scroll", update, true);
      release();
      observer.disconnect();
      iframe.style.removeProperty("--part-transform");
      iframe.style.removeProperty("clip-path");
    };
  }, [doc, part, context, zoom]);
}

// Only edit text nodes belonging to the specimen. No user text is parsed
// as markup, and the underlying site and form data are never written.
function editableText(part: Part) {
  if (part.component !== "Text" && part.component !== "Tag") return [];
  const el = part.nodes[0];
  const sign = part.instance === "Plus / Minus" && el.querySelector(".js-plus:not(.hidden), .js-minus:not(.hidden)");
  const original = sign || el.querySelector(".js-text-container:not(.js-animation-target)") || el;
  const walker = el.ownerDocument.createTreeWalker(original, NodeFilter.SHOW_TEXT);
  const result: Text[] = [];
  let node;
  while ((node = walker.nextNode())) {
    if (node.textContent?.trim()) result.push(node as Text);
  }
  return result;
}

function InputControls({ field }: { field: HTMLInputElement | HTMLTextAreaElement }) {
  const [value, setValue] = useState(field.value);
  useEffect(() => {
    const sync = () => setValue(field.value);
    field.addEventListener("input", sync);
    return () => field.removeEventListener("input", sync);
  }, [field]);
  const edit = (next: string) => {
    // Use the frame's native setter so the controlled form receives the
    // same input event as an edit made directly in the preview.
    const input = Object.getPrototypeOf(field);
    Object.getOwnPropertyDescriptor(input, "value")!.set!.call(field, next);
    field.dispatchEvent(new Event("input", { bubbles: true }));
  };
  return <>
    <label className="ds-field" data-control="value"><span>Value</span>
      {field.matches("textarea") ? <textarea rows={4} value={value} onChange={event => edit(event.target.value)} /> :
        <input value={value} onChange={event => edit(event.target.value)} />}
    </label>
    <label className="ds-field" data-control="placeholder"><span>Placeholder</span>
      <input defaultValue={field.placeholder} onChange={event => field.setAttribute("placeholder", event.target.value)} />
    </label>
  </>;
}

function LiveControls({ part, sample, path, zoom, setZoom }: {
  part: Part; sample: Sample; path: string[]; zoom: number; setZoom: (n: number) => void;
}) {
  const [fields] = useState(() => editableText(part));
  const video = part.nodes[0].matches("video") && part.nodes[0] as HTMLVideoElement;
  const [value, setValue] = useState(() => fields.map(n => n.data).join(" "));
  const [alpha, opacity] = useState(100);
  return <div className="ds-fields">
    {(part.component === "Input" || part.component === "Text Area") &&
      <InputControls field={part.nodes[0] as HTMLInputElement | HTMLTextAreaElement} />}
    {fields.length > 0 && <label className="ds-field" data-control="content"><span>Content</span>
      <input value={value} maxLength={300} onChange={event => {
        setValue(event.target.value);
        fields.forEach((node, i) => { node.data = i ? "" : event.target.value; });
      }} /></label>}
    {video && <button className="ds-inline-btn" onClick={() => video.paused ? void video.play().catch(() => undefined) : video.pause()}>Play / Pause</button>}
    <label className="ds-field"><span>Zoom <span>{zoom * 100}%</span></span>
      <input type="range" aria-valuetext={zoom * 100 + "%"} min=".5" max="4" step=".25" value={zoom} onChange={e => setZoom(Number(e.target.value))} /></label>
    <label className="ds-field"><span>Opacity <span>{alpha}%</span></span>
      <input type="range" aria-valuetext={alpha + "%"} min="0" max="100" value={alpha} onChange={e => {
        const n = Number(e.target.value);
        opacity(n);
        for (const node of part.nodes) (node as HTMLElement).style.setProperty("opacity", String(n / 100));
      }} /></label>
    {part.children.length > 0 && <div className="ds-anatomy">
      <Branch sample={sample} nodes={describeChildren(part)} path={path} />
    </div>}
  </div>;
}

function useSectionLinks(doc: Document | undefined, sample: Sample) {
  useEffect(() => {
    if (!doc) return;
    const visit = (event: Event) => {
      const next = (event as CustomEvent<string>).detail;
      if (next === "#back") { history.back(); return; }
      const destination = sectionDestination(next, !!sample.phone);
      if (!destination) return;
      const params = new URL(destination, location.href).searchParams;
      const { section } = selection(params.get("section"));
      navigate(sectionUrl({ section: section.id, phone: sample.phone, example: params.get("example") ?? undefined,
        state: params.get("state") ?? undefined, parts: [] }));
    };
    doc.addEventListener(sectionLink, visit);
    return () => doc.removeEventListener(sectionLink, visit);
  }, [doc, sample]);
}

// The editor and the gallery use the same DOM, including the actions needed
// to reveal children of a disclosure or a multi-step form.
function useInstance(sample: Sample, place?: Place) {
  const { section } = selection(sample.section);
  const [doc, ready] = useState<Document>();
  const [part, setPart] = useState<Part>();
  const [failed, fail] = useState(false);
  const path = place?.path;
  useEffect(() => {
    if (!doc || !path) return;
    const controller = new AbortController();
    const load = async () => {
      await prepareInstance(doc, section, sample.state ?? null, controller.signal, path);
      if (controller.signal.aborted) return;
      const result = locate(collectParts(doc, section), path).at(-1);
      if (result) setPart(result);
      else fail(true);
    };
    void load();
    return () => controller.abort();
  }, [doc, path, sample, section]);
  useSectionLinks(doc, sample);
  return { doc, ready, part, setPart, failed, fail };
}

export function SectionCover({ sample, place }: { sample: Sample; place?: Place }) {
  const { doc, ready, part } = useInstance(sample, place);
  useFocus(doc, part, false, 1);
  const name = place?.path.at(-1) || selection(sample.section).section.label;
  return <div className="ds-part-stage" data-crop={!!part || undefined}>
    <Stage href={sectionFrame(sample)} title={name} phone={!!sample.phone} ready={ready} />
  </div>;
}

function PlaceEditor({ place, definition }: { place: Place; definition: Definition }) {
  const { sample, path } = place;
  const { section } = selection(sample.section);
  const { doc, ready, part, setPart, failed, fail } = useInstance(sample, place);
  const [context, toggle] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [revision, restart] = useState(0);
  useFocus(doc, part, context, zoom);
  if (failed) return <Missing />;
  const reset = () => { setPart(undefined); ready(undefined); fail(false); setZoom(1); restart(n => n + 1); };
  const name = path.at(-1)!;
  const editor = storyForId.get(editors[definition.type]);
  const styles = editor && stylesFor(editor);
  return <>
    <header className="ds-story-title"><h1>{definition.type}</h1>
      <CopyButton label="Copy link" value={() => location.href} icon="link" compact /></header>
    <div className="ds-playground" data-size={context ? "large" : "medium"}>
      <div className="ds-preview-panel">
        <div className="ds-preview-tools"><span><PartName name={name} /></span>
          <button className="ds-icon" aria-label="Restart preview" onClick={reset}><Icon name="reset" size={16} /></button></div>
        <div className="ds-part-stage" data-crop={!context && !!part || undefined}>
          <Stage key={revision} href={sectionFrame(sample)} title={name} phone={!!sample.phone} ready={ready} />
        </div>
        <div className="ds-preview-foot">
          <LocalLink href={sectionUrl(sample, path)}>{section.label} <Icon name="arrow" size={13} /></LocalLink>
          <button className="ds-inline-btn" aria-pressed={context} onClick={() => toggle(!context)}>{context ? "Isolate" : "In context"}</button>
        </div>
      </div>
      <aside className="ds-props" aria-label="Inspector">
        <div className="ds-prop-head">Controls<button className="ds-reset" onClick={reset}>Reset</button></div>
        <div className="ds-prop-scroll">
          {part && <LiveControls {...{ part, sample, path, zoom, setZoom }} />}
        </div>
      </aside>
    </div>
    <TypeNotes definition={definition} />
    <Paths definition={definition}>
      {styles && styles.length > 1 && <LocalLink className="ds-inline-btn" href={homeFor(definition.type)}>
        Compare styles <Icon name="arrow" size={14} /></LocalLink>}
    </Paths>
    <details className="ds-config">
      <summary><Icon name="code" /> React <Icon name="down" size={14} /></summary>
      <div>
        <div className="ds-config-tools">
          <CopyButton label="Copy TSX" value={() => componentCode(definition.type)} />
        </div>
        <pre>{componentCode(definition.type)}</pre>
      </div>
    </details>
  </>;
}

function Site({ sample, path }: { sample: Sample; path: string[] }) {
  const { chapter, section, example } = selection(sample.section, sample.example);
  const [doc, ready] = useState<Document>();
  const alternatives = samples.filter(s => s.section === sample.section && !!s.phone === !!sample.phone && !s.example);
  const target = new URLSearchParams();
  if (sample.state) target.set("state", sample.state);
  if (sample.example) target.set("example", sample.example);
  for (const name of path) target.append("part", name);
  useSectionLinks(doc, sample);
  const change = (id: string) => navigate(sectionUrl({ section: id, parts: [], phone: sample.phone, example: sample.example }));
  const bound = section.id === "C1" && sample.parts.some(([name]) => name === "Visit Site (Link)" || name === "Visit Website (Link)") ?
    "case-page-shell" : exampleFor(section.id, []);
  const page = pageExample(section.id, sample.example);
  const editor = bound && storyForId.get(bound);
  const edit = (branch: string[]) => {
    const overlay = doc?.querySelector(".replica-menu.is-open") ? "G2" :
      section.key === "slide" && branch[0] === "Contents (Disclosure)" ? "P0" : undefined;
    // The same form owns all its steps, including the closing message.
    // Preserve that state when entering its editor after a live interaction.
    const state = overlay !== "G2" ? undefined :
      doc?.querySelector(".replica-brief--message") ? "confirmation" :
      doc?.querySelector('.replica-brief__progress[aria-valuenow="5"]') ? "message" :
      doc?.querySelector(".replica-brief") ? "brief" :
      doc?.querySelector('.replica-menu-services > [aria-expanded="true"]') ? "services" : undefined;
    const source = overlay && samples.find(item =>
      item.section === overlay && !!item.phone === !!sample.phone && item.state === state);
    return partHref(source ?? sample, branch);
  };
  return <>
    <header className="ds-story-title"><h1>{section.label}</h1>
      <CopyButton label="Copy link" value={() => location.href} icon="link" compact /></header>
    <div className="ds-site-tools">
      <label className="ds-field"><span>Page</span>
        <select value={chapter.label} onChange={event => navigate(sectionUrl({
          section: chapters.find(c => c.label === event.target.value)!.sections[0].id, parts: [], phone: sample.phone,
        }))}>{chapters.map(c => <option key={c.label}>{c.label}</option>)}</select>
      </label>
      {chapter.examples && <label className="ds-field"><span>{chapter.label === "Cases" ? "Project" : "Service"}</span>
        <select value={example?.slug} onChange={e => navigate(sectionUrl({ ...sample, state: undefined, example: e.target.value }))}>
          {chapter.examples.map(e => <option key={e.slug} value={e.slug}>{e.title}</option>)}
        </select></label>}
      <label className="ds-field"><span>Section</span>
        <select value={section.id} onChange={e => change(e.target.value)}>
          {chapter.sections.map(s => <option key={s.id} value={s.id}>{s.label}</option>)}
        </select></label>
      {(!sample.example || sample.example === selection(section.id).example?.slug) && alternatives.length > 1 && <label className="ds-field"><span>State</span>
        <select value={sample.state || ""} onChange={e => navigate(sectionUrl(alternatives.find(s => (s.state || "") === e.target.value)!))}>
          {alternatives.map(s => <option key={s.state || ""} value={s.state || ""}>{s.state ? describe({ ...s, phone: false }).split(" / ").at(-1) : "Default"}</option>)}
        </select></label>}
    </div>
    <div className="ds-playground ds-section-playground" data-size="large">
      <div className="ds-preview-panel">
        <div className="ds-preview-tools"><div className="ds-toolset">
          {section.key === "next-service" ? "Desktop only" : ["Desktop","Mobile"].map((label,i) => <LocalLink key={label} className="ds-icon" aria-label={label}
            aria-current={!!sample.phone === !!i ? "true" : undefined} href={sectionUrl({ ...sample, state: i && sample.state === "project" ? undefined : sample.state, phone: !!i })}>
            <Icon name={i ? "phone" : "monitor"} size={17} /></LocalLink>)}
        </div>
        <a className="ds-inline-btn" href={viewerHref(sample, path)}>
          Sections <Icon name="arrow" size={14} /></a></div>
        <div className="ds-part-stage"><Stage href={sectionFrame(sample)} title={section.label} phone={!!sample.phone} ready={ready} /></div>
        <div className="ds-preview-foot">
          <LocalLink href={pageHref(sample)}>{chapter.label} <Icon name="arrow" size={14}/></LocalLink>
          {editor && <LocalLink className="ds-inline-btn" href={storyHref(editor, bound) + (page && sample.example ? "&from=" + encodeURIComponent(page) : "")}>Edit section <Icon name="arrow" size={14}/></LocalLink>}
        </div>
      </div>
      <aside className="ds-props" aria-label="Section hierarchy">
        <div className="ds-prop-head">Anatomy</div>
        <div className="ds-prop-scroll ds-parts">
          {doc && <Parts doc={doc} section={section} target={target.toString()} editHref={edit} />}
        </div>
      </aside>
    </div>
  </>;
}

export function Kitchen({ params, definition }: { params: URLSearchParams; definition?: Definition }) {
  if (definition) return <PlaceEditor key={params.toString()} place={placeFor(params, definition)} definition={definition} />;
  return <Site key={params.toString()} sample={findSample(params)} path={params.getAll("path")} />;
}

export function DefinitionLinks({ level, current }: { level: Definition["level"]; current?: string }) {
  const items = [...definitions.values()].filter(item => item.level === level)
    .sort((a, b) => a.type.localeCompare(b.type, "en"));
  const links = (types: Definition[]) => types.map(item =>
    <LocalLink key={item.type} className="ds-child" href={homeFor(item.type)}
      aria-current={current === item.type ? "page" : undefined}>{item.type}</LocalLink>);
  if (level === "Elements") return links(items);
  return Object.keys(families).map(family => {
    const types = items.filter(item => item.family === family);
    return types.length ? <div key={family}>
      <span className="ds-nav-family ds-mono">{family}</span>
      {links(types)}
    </div> : null;
  });
}
