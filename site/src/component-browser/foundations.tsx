"use client";

import { useState, type ReactNode } from "react";
import { pixelIcons } from "@/src/data/pixel-icons";
import type { PreviewTheme } from "./catalog";
import { Icon, Pixel, type IconName, pixelSvg } from "./icons";
import { CopyButton, RangeField } from "./inspector";
import { matches } from "./stories";
import { accents, neutrals, palette, roles, round, themes, tokenCSS, tokenReference, typeClass, useTokens, type Token, type TokenSystem } from "./tokens";

export const foundationPages = [
  { key: "colors", label: "Colors", icon: "colors" },
  { key: "typography", label: "Typography", icon: "typography" },
  { key: "spacing", label: "Spacing", icon: "spacing" },
  { key: "grid", label: "Grid", icon: "columns" },
  { key: "icons", label: "Icons", icon: "shapes" },
  { key: "tokens", label: "Design tokens", icon: "stack" },
] as const satisfies readonly {key: string; label: string; icon: IconName}[];

type FoundationPage = typeof foundationPages[number];

function Segments({ label, items, value, change }: {
  label: string; items: string[]; value: string; change: (key: string) => void;
}) {
  return <div className="ds-switch ds-segments" role="group" aria-label={label}>
    {items.map((item) => (
      <button type="button" key={item} aria-pressed={value === item} onClick={() => change(item)}>{item}</button>
    ))}
  </div>;
}

function Band({ title, children }: { title: string; children?: ReactNode }) {
  return <div className="ds-band"><h2>{title}</h2>{children}</div>;
}

function Colors({ tokens, aliases }: TokenSystem) {
  const [format, setFormat] = useState("HEX");
  const colors = tokens.filter(({ group }) => group === "Colors");
  const swatches = (group: Record<string, string>) => Object.keys(group).map((name) => {
    const token = colors.find(({ key }) => key === "--" + name)!;
    const value = format === "HEX" ? token.display : format === "RGB" ? `rgb(${token.value})` : tokenReference(token);
    return (
      <div className="ds-swatch" key={token.key}>
        <div className="ds-color-sample" style={{ background: tokenReference(token) }} />
        <div className="ds-swatch-name"><strong>{token.name}</strong><code>{value}</code></div>
        <CopyButton compact label={`Copy ${token.name} ${format}`} value={value} />
      </div>
    );
  });
  return (
    <>
      <Band title="Neutrals">
        <Segments label="Color format" items={["HEX", "RGB", "CSS"]} value={format} change={setFormat} />
      </Band>
      <div className="ds-color-grid ds-neutrals">{swatches(neutrals)}</div>
      <Band title="Accents" />
      <div className="ds-color-grid ds-accents">{swatches(accents)}</div>
      <Band title="Theme colors" />
      <div className="ds-role-grid">
        {themes.map((theme) => (
          <section key={theme} className={`ds-role-card ll-theme-${theme}`}>
            <h3><Pixel size={36} />{theme}</h3>
            {roles.map((role) => {
              const token = aliases[theme][role];
              return <div className="ds-role" key={role}>
                <i style={{ background: token.hex }} /><code>{token.key}</code><code>{token.display}</code>
                <CopyButton compact label={`Copy ${theme} ${role}`} value={tokenReference(token)} />
              </div>;
            })}
          </section>
        ))}
      </div>
      <Band title="Color pairing" />
      <Pairing colors={colors} />
    </>
  );
}

function luminance(rgb: string) {
  const [r, g, b] = rgb.split(/\s+/).map((v) => {
    const channel = Number(v) / 255;
    return channel <= .04045 ? channel / 12.92 : ((channel + .055) / 1.055) ** 2.4;
  });
  return .2126 * r + .7152 * g + .0722 * b;
}

function Pairing({ colors }: { colors: Token[] }) {
  const [foreground, setForeground] = useState("--offWhite");
  const [background, setBackground] = useState("--dark");
  const [a, b] = [foreground, background].map((key) => luminance(colors.find((value) => value.key === key)!.value));
  const ratio = (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
  const options = colors.map(({ key, name }) => <option key={key} value={key}>{name}</option>);
  return <div className="ds-pairing">
    <div className="ds-pair-sample" style={{ background: `rgb(var(${background}))`, color: `rgb(var(${foreground}))` }}>
      <div className="ll-heading-1">All in or<br />nothing.</div><Pixel name="smile" size={90} />
    </div>
    <div className="ds-fields">
      <label className="ds-field"><span>Text</span><select value={foreground} onChange={(event) => setForeground(event.target.value)}>{options}</select></label>
      <label className="ds-field"><span>Background</span><select value={background} onChange={(event) => setBackground(event.target.value)}>{options}</select></label>
      <div className="ds-pair-ratio">Contrast <output aria-live="polite">{ratio.toFixed(2)}:1</output></div>
    </div>
  </div>;
}

function Typography({ tokens, width }: TokenSystem) {
  const [sample, setSample] = useState("All in or nothing.");
  const [font, setFont] = useState("SuisseBPIntl");
  const [weight, setWeight] = useState(700);
  const [size, setSize] = useState(78);
  const [filter, setFilter] = useState("All styles");
  const types = tokens.filter((item) => item.group === "Typography");
  return <>
    <Band title="Type tester">
      <button type="button" className="ds-inline-btn" onClick={() => {
        setFont("SuisseBPIntl"); setWeight(700); setSize(78); setSample("All in or nothing."); setFilter("All styles");
      }}><Icon name="reset" size={15} />Reset</button>
    </Band>
    <div className="ds-type-tester">
      <div className="ds-type-tools">
        <label className="ds-field"><span>Sample text</span>
          <input type="text" maxLength={140} value={sample} onChange={(event) => setSample(event.target.value)} placeholder="Type something…" />
        </label>
        <label className="ds-field"><span>Font family</span>
          <select value={font} onChange={(event) => {
            setFont(event.target.value);
            if (weight === 300 || weight === 600) setWeight(400);
          }}>
            <option value="SuisseBPIntl">Suisse Intl</option><option value="Sometype">Sometype Mono</option>
          </select>
        </label>
        <label className="ds-field"><span>Weight</span>
          <select value={weight} onChange={(event) => setWeight(Number(event.target.value))}>
            {font === "SuisseBPIntl" && <option value={300}>300 Light</option>}
            <option value={400}>400 Regular</option>
            <option value={500}>500 Medium</option>
            {font === "Sometype" && <option value={600}>600 Semibold</option>}
            <option value={700}>700 Bold</option>
          </select>
        </label>
        <RangeField label="Size" min={10} max={180} value={size} onChange={setSize} />
      </div>
      <div className="ds-type-preview" style={{fontFamily: font, fontWeight: weight, fontSize: size}}>{sample || "Aa"}</div>
      <CopyButton compact label="Copy type settings" value={`font: ${weight} ${size}px/1 "${font}"; letter-spacing: -0.02em;`} />
    </div>
    <Band title="Type scale">
      <span className="ds-mono">[ {width}px viewport ]</span>
      <select aria-label="Filter type styles" value={filter} onChange={(event) => setFilter(event.target.value)}>
        <option>All styles</option><option value="display">Display</option><option value="heading">Headings</option>
        <option value="body">Body</option><option value="add">Components</option><option value="pitchdeck">Pitchdeck</option>
      </select>
    </Band>
    <div className="ds-type-scale">
      {types.filter(({ key }) => filter === "All styles" || key.startsWith(".ll-" + filter)).map((token) => (
        <div className="ds-type-row" key={token.key}>
          <div><strong>{token.name}</strong><code>{token.key}</code><code>{token.display}</code></div>
          <div className="ds-type-sample"><div className={typeClass(token.key.slice(4))}>{sample || "Aa"}</div></div>
          <CopyButton compact label={`Copy ${token.name} class`} value={tokenReference(token)} />
        </div>
      ))}
    </div>
  </>;
}

function Spacing({ tokens, rem, width }: TokenSystem) {
  const [unit, setUnit] = useState("px");
  return <>
    {["Spacing", "Sections"].map((group) => <section key={group}>
      <Band title={group === "Spacing" ? "Component spacing" : "Section spacing"}>
        {group === "Spacing" && <>
          <span className="ds-mono">[ {width}px viewport ]</span>
          <Segments items={["px", "rem"]} label="Spacing units" value={unit} change={setUnit} />
        </>}
      </Band>
      <div className="ds-scale">
        {tokens.filter((item) => item.group === group).map((token) => (
          <div key={token.key} className="ds-scale-row" title={token.value}>
            <code>{token.key}</code>
            <div><i style={{ width: tokenReference(token) }} /></div>
            <code>{unit === "px" ? token.display : round(token.px! / rem) + "rem"}</code>
            <CopyButton compact value={tokenReference(token)} label={`Copy ${token.key}`} />
          </div>
        ))}
      </div>
    </section>)}
    <p className="ds-note">Lengths follow the site’s fluid CSS. At this viewport 1rem is {round(rem)}px.</p>
  </>;
}

function LayoutGrid({ width, tokens }: TokenSystem) {
  const [custom, setCustom] = useState<number | null>(null);
  const size = custom ?? width;
  const desktop = size >= 1000;
  const base = size >= 1600 ? size * .0111111 : 16;
  const value = (key: string) => parseFloat(tokens.find((token) => token.name === `ll-${key}-${desktop ? "desktop" : "mobile"}`)!.value);
  const count = value("cols");
  const gap = value("gutter") * base;
  const margin = value("margin") * base;
  const column = (size - 2 * margin - (count - 1) * gap) / count;
  return <>
    <Band title="Responsive grid">
      <Segments label="Grid viewport" items={["Auto", "390", "834", "1440", "1920"]} value={custom === null ? "Auto" : String(custom)}
        change={(next) => setCustom(next === "Auto" ? null : Number(next))} />
    </Band>
    <div className="ds-grid-panel">
      <RangeField label="Viewport width" min={Math.min(320, width)} max={Math.max(3072, width)} value={size} onChange={setCustom} />
      <div className="ds-grid-diagram" style={{ paddingInline: `${margin / size * 100}%` }}>
        <div style={{ gridTemplateColumns: `repeat(${count}, 1fr)`, columnGap: `${gap / (size - 2 * margin) * 100}%` }}>
          {Array.from({length: count}, (_, i) => <div className="ds-grid-column ds-mono" key={i}>{i + 1}</div>)}
        </div>
      </div>
      <dl>{[["Columns", count], ["Column width", round(column) + "px"], ["Gutter", round(gap) + "px"], ["Margin", round(margin) + "px"]].map(([label, value]) =>
        <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
      )}</dl>
    </div>
    <Band title="Grid tokens" />
    <TokenList tokens={tokens.filter((item) => item.group === "Grid")} />
  </>;
}

function Pixels() {
  const [size, setSize] = useState(84);
  const [background, setBackground] = useState("dark");
  const names = Object.keys(pixelIcons) as (keyof typeof pixelIcons)[];
  return <>
    <Band title="Pixel icons" />
    <div className="ds-icon-options">
      <RangeField label="Icon size" min={12} max={144} step={12} value={size} onChange={setSize} />
      <div className="ds-canvases" role="group" aria-label="Icon background">
        {Object.entries(palette).map(([key, label]) => (
          <button type="button" aria-label={label} title={label} aria-pressed={background === key} key={key}
            style={{ backgroundColor: `rgb(var(--${key}))` }} onClick={() => setBackground(key)} />
        ))}
      </div>
    </div>
    <div className="ds-pixel-grid">
      {names.map((name) => (
        <div className="ds-swatch" key={name}>
          <div className="ds-color-sample" style={{background: `rgb(var(--${background}))`,
            color: ["offBlack", "black", "dark"].includes(background) ? "rgb(var(--offWhite))" : "rgb(var(--offBlack))" }}>
            <Pixel name={name} size={size} frame />
          </div>
          <div className="ds-swatch-name"><strong>{name}</strong><code>12 × 12</code></div>
          <CopyButton compact label={`Copy ${name} SVG`} value={pixelSvg(name, size)} />
        </div>
      ))}
    </div>
  </>;
}

function TokenList({ tokens }: { tokens: Token[] }) {
  return <div className="ds-token-table">
    {tokens.map((token) => (
      <div className="ds-token-row" key={token.key}>
        <div className="ds-token-id">
          {token.hex && <i style={{ background: token.hex }} />}
          <code>{token.key}</code>
        </div>
        <span className="ds-mono">{token.group}</span>
        <div>
          {token.group === "Motion" ? <Motion token={token} /> : <code>{token.display}</code>}
          {token.value !== token.display && token.group !== "Typography" && <code>{token.value}</code>}
        </div>
        <CopyButton compact label={`Copy ${token.key}`} value={tokenReference(token)} />
      </div>
    ))}
  </div>;
}

function Motion({ token }: { token: Token }) {
  return <div className="ds-motion">
    <button type="button" className="ds-icon" aria-label={`Play ${token.name}`} onClick={(event) => {
      const track = event.currentTarget.nextElementSibling!;
      const dot = track.firstElementChild!;
      dot.animate([{ transform: "translateX(0)" }, { transform: `translateX(${track.clientWidth - dot.clientWidth}px)` }],
        { duration: 1200, easing: token.value, direction: "alternate", iterations: 2 });
    }}><Icon name="play" size={16} /></button>
    <div><i /></div><code title={token.value}>{token.value}</code>
  </div>;
}

function TokenBrowser({ system, initial }: { system: TokenSystem; initial: string }) {
  const { width, tokens } = system;
  const [search, setSearch] = useState(initial);
  const [group, setGroup] = useState("All tokens");
  const filtered = tokens.filter((item) => (group === "All tokens" || item.group === group) &&
    matches([item.key, item.group, item.name, item.value, item.display, item.hex].join(" "), search));
  const download = () => {
    const json = Object.fromEntries(filtered.map((item) => [item.key, { value: item.value, group: item.group, resolved: item.display }]));
    const url = URL.createObjectURL(new Blob([JSON.stringify(json, null, 2)], { type: "application/json" }));
    const link = document.createElement("a");
    link.download = "lama-lama-tokens.json";
    link.href = url;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return <>
    <div className="ds-token-tools">
      <label className="ds-field ds-token-search">
        <Icon name="search" size={17} />
        <input type="search" aria-label="Search tokens" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Find a token or value…" />
      </label>
      <label className="ds-field"><select aria-label="Token category" value={group} onChange={(event) => setGroup(event.target.value)}>
        <option>All tokens</option>
        {[...new Set(tokens.map((token) => token.group))].map((name) => <option key={name}>{name}</option>)}
      </select></label>
      {!!filtered.length && <>
        <CopyButton label="Copy CSS" value={() => tokenCSS(filtered)} />
        <button type="button" className="ds-primary" onClick={download}><Icon name="download" size={16} />Export JSON</button>
      </>}
    </div>
    <p className="ds-note">{filtered.length} of {tokens.length} tokens · Values and exports reflect the current theme and {width}px viewport.</p>
    {filtered.length ? <TokenList tokens={filtered} /> :
      <button type="button" className="ds-secondary" onClick={() => { setGroup("All tokens"); setSearch(""); }}>Clear filters</button>}
  </>;
}

export function Foundations({ page, theme, query }: { page: FoundationPage; theme: PreviewTheme; query: string }) {
  const system = useTokens(theme);
  return (
    <div className="ds-foundation" data-page={page.key}>
      <header className="ds-page-title"><h1>{page.label}</h1></header>
      {!system ? <p className="ds-quiet" role="status">Reading site styles…</p> :
        page.key === "colors" ? <Colors {...system} /> :
        page.key === "typography" ? <Typography {...system} /> :
        page.key === "spacing" ? <Spacing {...system} /> :
        page.key === "grid" ? <LayoutGrid {...system} /> :
        page.key === "icons" ? <Pixels /> :
        <TokenBrowser system={system} initial={query} key={query} />}
    </div>
  );
}
