"use client";

import { useEffect, useRef, useState } from "react";
import type { PreviewTheme } from "./catalog";
import { Icon } from "./icons";
import { SectionCover } from "./kitchen/browser";
import { families } from "./kitchen/reference";
import { definitions, galleryItems, type GalleryItem } from "./kitchen/catalog";
import { styleCount } from "./kitchen/styles";
import { LocalLink } from "./navigation";
import { presetFor, previewUrl, ScaledCanvas, supportsIsolation } from "./playground";
import { categories, type Story, type StoryKey } from "./stories";

const coverTones: Partial<Record<StoryKey, "green" | "pink" | "blue" | "red" | "ink">> = {
  text: "ink", icon: "green", divider: "blue", "filter-bar": "blue", callout: "green", "global-header": "pink", button: "green", menu: "pink", "switch": "blue", "mini-card": "red", field: "pink",
  link: "green", choice: "pink", "link-group": "blue", disclosure: "red", loader: "ink",
  "team-list": "pink", tag: "red", "stacking-panel": "blue",
  "contact-info": "blue", card: "ink", "detail-list": "green",
  marquee: "pink", services: "green", list: "blue", "contact-section": "pink", camera: "ink", process: "green",
  footer: "red", shell: "pink",
};

// Keep each example in its own document, just as in the inspector. Release
// offscreen documents, including media and animation callbacks, on scroll.
function LiveCover({ item, theme }: { item: GalleryItem; theme: PreviewTheme }) {
  const tile = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const element = tile.current!;
    let pending: number;
    const observer = new IntersectionObserver(([entry]) => {
      clearTimeout(pending);
      // Don't load every intervening page when jumping between groups.
      if (entry.isIntersecting) pending = window.setTimeout(() => setVisible(true), 65);
      else setVisible(false);
    }, { root: element.closest(".ds-workspace"), rootMargin: "50px 0px" });
    observer.observe(element);
    return () => { clearTimeout(pending); observer.disconnect(); };
  }, []);

  const { story, sample, place } = item;
  return (
    <div ref={tile} className="ds-cover" data-story={item.key} data-tone={story && coverTones[story.key]}>
      <div className="ds-live">
        {visible && story && <StoryCover story={story} theme={theme} />}
        {visible && sample && <SectionCover sample={sample} place={place} />}
      </div>
    </div>
  );
}

function StoryCover({ story, theme }: { story: Story; theme: PreviewTheme }) {
  const entry = story.examples[0];
  const isolated = supportsIsolation(entry);
  const preset = presetFor(entry, isolated);
  const viewport = preset === "Responsive" || story.key === "multi-step-form" || story.key === "filter-bar" ? "Laptop" : preset;
  return (
    <ScaledCanvas story={story} viewport={viewport} zoom={0}>
      <iframe title={story.name + " preview"} src={previewUrl(entry.id, theme, "Auto", isolated)}
        onLoad={event => {
          const frame = event.currentTarget;
          const cover = frame.closest(".ds-cover");
          const specimen = frame.contentDocument?.querySelector<HTMLElement>(".component-preview");
          if (specimen && cover && (isolated || story.category === "Elements")) {
            specimen.style.setProperty("--preview-bg", getComputedStyle(cover).backgroundColor);
          }
        }} />
    </ScaledCanvas>
  );
}

function Count({ story }: { story: Story }) {
  const styles = styleCount(story);
  const count = styles ?? story.examples.length;
  return <span className="ds-card-count ds-mono" data-styles={styles}>{count} {styles === undefined ? "example" : "style"}{count === 1 ? "" : "s"}</span>;
}

type GalleryProps = {
  theme: PreviewTheme;
  layout: string;
  setLayout: (layout: string) => void;
  filter: string;
};

export function Gallery({ theme, layout, setLayout, filter }: GalleryProps) {
  const items = galleryItems.filter(item => !filter || item.level === filter);
  return (
    <>
      <header className="ds-page-title">
        <h1>{filter || "Gallery"}</h1>
        <span className="ds-mono">[ {String(items.length).padStart(2, "0")} ]</span>
      </header>
      <div className="ds-gallery-tools">
        <nav className="ds-filters" aria-label="Filter components">
          {["All", ...categories].map((label) => (
            <LocalLink
              href={label === "All" ? "/library/?view=gallery" : `/library/?category=${encodeURIComponent(label)}`}
              key={label} aria-current={(filter || "All") === label ? "true" : undefined}
            >{label}</LocalLink>
          ))}
        </nav>
        <div className="ds-switch" role="group" aria-label="Gallery layout">
          {(["grid", "list"] as const).map((type) => (
            <button key={type} aria-label={type === "grid" ? "Grid view" : "List view"} title={type === "grid" ? "Grid view" : "List view"}
              onClick={() => setLayout(type)} aria-pressed={layout === type} type="button">
              <Icon name={type} size={17} />
            </button>
          ))}
        </div>
      </div>
      {categories.map((category) => {
        const group = items.filter((item) => item.level === category);
        if (!group.length) return null;
        const sections = category === "Components"
          ? Object.keys(families).map(family => ({
            family, tiles: group.filter(item => definitions.get(item.name)?.family === family),
          })).filter(section => section.tiles.length)
          : [{ family: "", tiles: group }];
        return <section className="ds-gallery-section" key={category} aria-label={category}>
          {filter !== category && <div className="ds-level">
            <h2>{category}</h2><span className="ds-mono">[ {String(group.length).padStart(2, "0")} ]</span>
          </div>}
          {sections.map(({ family, tiles }) => <div className="ds-gallery-family" key={family}>
            {family && <h3 className="ds-mono">{family}</h3>}
            <ul className="ds-gallery" data-layout={layout} data-level={category} aria-label={family || category}>
              {tiles.map((item) => {
                const title = item.page ? item.page + " / " + item.name : item.name;
                return (
                  <li key={item.key} className="ds-tile">
                    <LiveCover item={item} theme={theme} />
                    <LocalLink className="ds-card" href={item.href} aria-label={`Explore ${title}`}>
                      <span className="ds-card-name">{item.name}{item.page && <small className="ds-mono"> {item.page}</small>}</span>
                      <span className="ds-card-group">{item.level}</span>
                      {item.story && <Count story={item.story} />}
                      <Icon name="arrow" size={18} />
                    </LocalLink>
                  </li>
                );
              })}
            </ul>
          </div>)}
        </section>;
      })}
    </>
  );
}
