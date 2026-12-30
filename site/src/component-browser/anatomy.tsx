"use client";

import { useState } from "react";
import { Branch, PartName } from "./kitchen/browser";
import { definitions, matchesExample, matchingPlace, partHref, samples, sectionUrl, storyType, type Node, type Place } from "./kitchen/catalog";
import { tagRowSections } from "./specimens";
import { exampleFor, pageExample } from "./kitchen/bindings";
import { selection } from "./sections/catalog";
import { placementHref, type Placement } from "./composition";
import { Icon } from "./icons";
import { LocalLink, navigate } from "./navigation";
import { stories, storyForId, storyHref, type Story } from "./stories";

function pageSections(id: string, mobile: boolean) {
  return samples.filter(s => !!s.phone === mobile && !s.state && pageExample(s.section, s.example) === id);
}

function PageTree({ story, id, mobile, site }: { story: Story; id: string; mobile: boolean; site?: boolean }) {
  const sections = pageSections(id, mobile);
  const [all, expand] = useState(false);
  const [open, setOpen] = useState<string[]>([]);
  const { route } = selection(sections[0]?.section, sections[0]?.example);
  return <section>
    <div className="ds-band">
      <h2>{site ? story.name : "Sections"}</h2>
      <button className="ds-inline-btn" type="button" onClick={() => {
        setOpen(all ? [] : sections.map(s => s.section));
        expand(!all);
      }}>{all ? "Collapse all" : "Expand all"} <Icon name={all ? "shrink" : "expand"} size={14} /></button>
    </div>
    <div className="ds-anatomy">
      {site && <LocalLink className="ds-tree-root" href={storyHref(story, id) + (mobile ? "&size=Mobile" : "")}>
        <Icon name="library" size={16} /><code>{route}</code>
        <span>Open preview <Icon name="arrow" size={14} /></span>
      </LocalLink>}
      <ul>{sections.map(sample => {
        const { section } = selection(sample.section);
        const active = open.includes(section.id);
        return <li key={section.id}>
          <div className="ds-branch">
            <button type="button" aria-label={(active ? "Collapse " : "Expand ") + section.label} aria-expanded={active}
              onClick={() => setOpen(active ? open.filter(id => id !== section.id) : [...open, section.id])}>
              <Icon name={active ? "down" : "next"} size={14} />
            </button>
            <LocalLink href={sectionUrl(sample)}>{section.label}<Icon name="arrow" size={14} /></LocalLink>
          </div>
          {active && <Branch key={String(all)} nodes={sample.parts} sample={sample} path={[]} unfold={all} />}
        </li>;
      })}</ul>
    </div>
  </section>;
}

type AnatomyProps = {
  story: Story; id: string; parents: Placement[]; state?: string; mobile: boolean; current?: Place;
  playing: boolean; muted: boolean;
};

// Resolve a workbook example to the same tree used by the section inspector.
// A visual state may change the descendants without changing the root type.
function placement({ story, id, current, mobile, state, playing }: AnatomyProps): Place | undefined {
  const type = storyType(story, id);
  const definition = definitions.get(type);
  const prefer = (places: Place[]) => places.find(p => !!p.sample.phone === mobile) ?? places[0];
  const section = (key: string, variant?: string) => {
    const sample = samples.find(s => s.section === key && !s.example && s.state === variant && !!s.phone === mobile);
    return sample && { sample, children: sample.parts, path: [] };
  };
  if (story.key === "menu" && (state ? state !== "Closed" : id === "centered-floating-navigation-menu")) {
    return section("G2", state === "Project brief" ? "brief" : state === "Services" ? "services" : undefined);
  }
  if (story.key === "multi-step-form") {
    const step = state === "Success" || (!state && id === "form-success-state") ? "confirmation" :
      state === "Details" ? "message" : "brief";
    return definition?.places.find(p => p.sample.state === step && !!p.sample.phone === mobile);
  }
  if (type === "Video Player") {
    return prefer(definition!.places.filter(p => !!p.sample.state === !playing));
  }
  if (type === "Project Row") {
    const options = definition!.places.filter(p => matchesExample(p, id));
    const expanded = !mobile && state === "Expanded";
    const candidate = prefer(options.filter(p => expanded ? p.children.some(([name]) => name === "Summary (Text)") : !p.sample.state));
    if (candidate) return candidate;
  }
  if (current) return current;
  if (!definition) {
    const region = samples.find(s => !s.example && !s.state && exampleFor(s.section, []) === id);
    if (region) return section(region.section) ?? { sample: region, path: [], children: region.parts };
    return;
  }
  const matching = definition.places.filter(p => matchesExample(p, id));
  const place = prefer(matching.length ? matching : definition.places);
  // A workbook specimen can crop to a single roster row or show a run of
  // tags. Keep that local scope in Anatomy without giving it a new type.
  if (tagRowSections(id)) return matchingPlace(place.sample, place.path.slice(0, -1));
  if (story.key === "team-list" && id !== "team-roster-section" && place.children.length) {
    return matchingPlace(place.sample, [...place.path, place.children[0][0]]);
  }
  return place;
}

function visibleChildren(place: Place, { state, story, muted, id }: AnatomyProps): Node[] {
  if (id === "studio") {
    return place.children.filter(([name]) => ["Team Size (Text)", "Location (Text)", "Local Time (Clock)"].includes(name));
  }
  if (story.key === "disclosure" && state === "Collapsed") {
    return place.children.filter(([name]) => name === "View Our Awards (Text)" || name === "Plus / Minus (Text)");
  }
  if (story.key === "mini-card" && place.path[0] === "Sticky Stack" && state === "Collapsed") {
    return place.children.slice(0, 1);
  }
  if (place.sample.section === "G4" && !muted) {
    const sound = ([name, children, kind]: Node): Node => [name.replace(/^Unmute /, "Mute "), children.map(sound), kind];
    return place.children.map(sound);
  }
  return place.children;
}

export function Anatomy(props: AnatomyProps) {
  const { story, id, mobile, parents } = props;
  if (story.category === "Pages") return <PageTree key={id + mobile} {...{ story, id, mobile }} />;
  const type = storyType(story, id);
  const definition = definitions.get(type);
  const primary = placement(props);
  const sample = primary?.sample;
  const path = primary?.path ?? [];
  const heading = path.at(-1) ?? (sample && selection(sample.section).section.label) ?? type;
  const parent = path.slice(0, -1);
  const section = sample && selection(sample.section).section;
  return <div className="ds-relations">
    <section>
      <div className="ds-band"><h2>Anatomy</h2></div>
      <div className="ds-anatomy">
        <strong><Icon name="box" size={16} /><PartName name={heading} />
          <small>{primary?.local ? "Local part" : path.length ? definition?.level : sample ? "Sections" : story.category}</small></strong>
        {primary?.children.length ? <Branch key={heading + id} sample={primary.sample} nodes={visibleChildren(primary, props)} path={path}/> :
          <p className="ds-quiet">{definition?.level === "Elements" ? "No nested parts" : "No visible child parts in this state"}</p>}
      </div>
    </section>
    <section>
      <div className="ds-band"><h2>Used in</h2></div>
      {sample && section ? <ul className="ds-parents">
        <li><LocalLink href={parent.length ? partHref(sample, parent) : sectionUrl(sample)}>
          <PartName name={parent.at(-1) ?? section.label} /><Icon name="arrow" size={15}/></LocalLink></li>
      </ul> : parents.length ? <ul className="ds-parents">
        {parents.map(p => <li key={p.example + p.role}>
          <LocalLink href={placementHref(p, mobile)}>{storyType(p.story, p.example)}<Icon name="arrow" size={15} /></LocalLink>
        </li>)}
      </ul> : <p className="ds-quiet">Site layout</p>}
    </section>
  </div>;
}

const pageTypes = stories.filter(item => item.category === "Pages");
export const pageCount = pageTypes.reduce((sum, item) => sum + item.examples.length, 0);
export function SiteTree({ page, mobile }: { page: string | null; mobile: boolean }) {
  const treeHref = (id: string, phone = mobile) => "/library/?view=tree&page=" + encodeURIComponent(id) + (phone ? "&device=mobile" : "");
  const story = page === null ? pageTypes[0] : storyForId.get(page)!;
  const id = page ?? story.examples[0].id;
  return <>
    <header className="ds-page-title"><h1>Site tree</h1><span className="ds-mono">[ {pageCount} pages ]</span></header>
    <div className="ds-site-tree">
      <div>
        <div className="ds-switch ds-tree-device" role="group" aria-label="Page layout">
          {(["Desktop", "Mobile"] as const).map(label => (
            <button key={label} type="button" aria-pressed={mobile === (label === "Mobile")}
              onClick={() => { if (mobile !== (label === "Mobile")) navigate(treeHref(id, !mobile)); }}>
              <Icon name={label === "Mobile" ? "phone" : "monitor"} size={15} /> {label}
            </button>
          ))}
        </div>
        <nav aria-label="Page templates" className="ds-template-links">
          {pageTypes.map(item => <LocalLink key={item.key} href={treeHref(item.examples[0].id)}
            aria-current={item === story ? "page" : undefined}>
            {item.name}<small className="ds-mono">{item.examples.length}</small>
          </LocalLink>)}
        </nav>
        {story.examples.length > 1 && <label className="ds-field">
          <span>{story.key === "case-page" ? "Project" : "Service"}</span>
          <select value={id} onChange={event => navigate(treeHref(event.target.value))}>
            {story.examples.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
        </label>}
        <p className="ds-quiet">Use the arrows to expand a group. Select a name to preview it.</p>
      </div>
      <PageTree key={id + mobile} story={story} id={id} site mobile={mobile} />
    </div>
  </>;
}
