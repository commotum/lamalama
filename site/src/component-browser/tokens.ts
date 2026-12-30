import { useEffect, useState } from "react";
import type { PreviewTheme } from "./catalog";

export const neutrals = {
  dark: "Dark", offBlack: "Off black", black: "Black", offWhite: "Off white", white: "White",
};

export const accents = {
  green: "Green", pink: "Pink", blue: "Blue", red: "Red",
};

export const palette = { ...neutrals, ...accents };

export const roles = ["bgPrimary", "bgSecondary", "textPrimary", "textSecondary", "signal"];
export const themes = ["dark", "light", "pink"] as const;

export const typeScale = {
  "display-rg": "Display", "display-sm": "Display small",
  "heading-1": "Heading 1", "heading-2": "Heading 2", "heading-3": "Heading 3",
  "heading-4": "Heading 4", "heading-6": "Heading 6",
  "body-lg": "Body large", "body-md": "Body medium", "body-rg": "Body regular", "body-sm": "Body small",
  "add-tag": "Tag", "add-button": "Button", "add-number": "Number",
  "add-navItem": "Navigation", "add-navItemChild": "Child navigation",
  "add-stackingCard": "Stacking panel", "add-stackingCardDescription": "Panel description",
  "pitchdeck-display--xl": "Deck display XL", "pitchdeck-display--md": "Deck display M",
  "pitchdeck-body--xl": "Deck body XL", "pitchdeck-body--lg": "Deck body L",
  "pitchdeck-body--md": "Deck body M", "pitchdeck-body--sm": "Deck body S",
  "pitchdeck-label": "Deck label", "pitchdeck-label--xs": "Deck label XS",
};

const dimensions = {
  Spacing: ["xs", "sm", "md", "lg", "xl", "2xl", "hero"].map((size) => `spacing-${size}`),
  Sections: ["3xs", "2xs", "xs", "sm", "md", "lg", "xl", "2xl", "3xl", "4xl"].map((size) => `section-${size}`),
  Grid: [
    "ll-col-count", "ll-grid-gap", "ll-grid-margin", "ll-margin-desktop", "ll-gutter-desktop", "ll-cols-desktop",
    "ll-margin-mobile", "ll-gutter-mobile", "ll-cols-mobile", "content-inline", "content-boxed", "content-spacing",
  ],
};
const eases = ["ease-out", "ease-in-out", "menu-expo-out", "menu-power4-out", "menu-power4-in-out"];

export type Token = {
  key: string; name: string; group: string; value: string; display: string; hex?: string; px?: number;
};

type System = {
  width: number; rem: number; tokens: Token[];
  aliases: Record<string, Record<string, Token>>;
};

export const round = (size: number) => Math.round(size * 100) / 100;

function hex(rgb: string) {
  return "#" + rgb.split(/\s+/).map((channel) => Number(channel).toString(16).padStart(2, "0")).join("").toUpperCase();
}

export function typeClass(key: string) {
  if (key.startsWith("pitchdeck-display--")) return "ll-pitchdeck-display ll-" + key;
  if (key.startsWith("pitchdeck-body--")) return "ll-pitchdeck-body ll-" + key;
  return "ll-" + key;
}

// Read the same cascade the site uses. The browser evaluates the fluid units,
// theme aliases and container-relative type, including changes at breakpoints.
function measure(theme: PreviewTheme): System {
  const root = getComputedStyle(document.documentElement);
  const rem = parseFloat(root.fontSize);
  const variable = (name: string) => root.getPropertyValue("--" + name).trim();
  const colors = Object.entries(palette).map(([key, name]) => {
    const value = variable(key);
    return { key: "--" + key, name, group: "Colors", value, display: hex(value), hex: hex(value) };
  });

  const probe = document.createElement("div");
  probe.style.cssText = "position:fixed;inset:0;visibility:hidden;pointer-events:none;overflow:hidden;line-height:1;letter-spacing:0";
  const create = (className: string) => {
    const item = document.createElement("div");
    item.className = className;
    probe.appendChild(item);
    return item;
  };
  const modes = themes.map((name) => ({ name, item: create("ll-theme-" + name) }));
  const lengths = Object.entries(dimensions).flatMap(([group, keys]) => keys.map((name) => {
    const item = create("");
    item.style.width = `var(--${name})`;
    return { item, name, group };
  }));
  const specimens = Object.entries(typeScale).map(([key, name]) => ({ item: create(typeClass(key)), key, name }));
  document.body.append(probe);
  try {
    const aliases = Object.fromEntries(modes.map(({ name, item }) => {
      const style = getComputedStyle(item);
      const values = roles.map((role) => {
        const key = "--" + role;
        const value = style.getPropertyValue(key).trim();
        const match = colors.find((color) => color.value === value);
        return [role, { key, group: "Theme", name: role, value: match ? `var(${match.key})` : value,
          display: match?.key ?? value, hex: hex(value) }] as const;
      });
      return [name, Object.fromEntries(values)];
    }));
    const sizes = lengths.map(({ item, name, group }) => {
      const key = "--" + name;
      const value = variable(name);
      const px = name.includes("ll-col") ? undefined : round(parseFloat(getComputedStyle(item).width));
      return { key, name, group, value, px, display: px === undefined ? value : px + "px" };
    });
    const type = specimens.map(({ item, key, name }) => {
      const { fontFamily, fontSize, fontWeight, lineHeight, letterSpacing, textTransform } = getComputedStyle(item);
      const value = `font: ${fontWeight} ${fontSize}/${lineHeight} ${fontFamily}; letter-spacing: ${letterSpacing}; text-transform: ${textTransform};`;
      const px = round(parseFloat(fontSize));
      const display = [fontFamily.split(",")[0], fontWeight, px + "px / " + round(parseFloat(lineHeight)) + "px"].join(" · ");
      return { key: ".ll-" + key, group: "Typography", name, value, px, display };
    });
    const motion = eases.map((name) => {
      const value = variable("replica-" + name);
      return { key: "--replica-" + name, group: "Motion", name, value, display: value };
    });
    const tokens = [...colors, ...Object.values(aliases[theme]), ...sizes, ...type, ...motion];
    return { width: window.innerWidth, rem, tokens, aliases };
  } finally {
    probe.remove();
  }
}

export function useTokens(theme: PreviewTheme) {
  const [system, setSystem] = useState<System | null>(null);
  useEffect(() => {
    let frame = 0;
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => setSystem(measure(theme)));
    };
    update();
    window.addEventListener("resize", update);
    return () => {
      window.removeEventListener("resize", update);
      cancelAnimationFrame(frame);
    };
  }, [theme]);
  return system;
}

export type TokenSystem = System;

export function tokenCSS(tokens: Token[]) {
  const variables = tokens.filter((token) => token.key.startsWith("--"));
  const type = tokens.filter((token) => token.key.startsWith("."));
  const rules = type.map(({ key, value }) => `${key} { ${value} }`);
  if (variables.length) rules.unshift([":root {", ...variables.map(({ key, value }) => `  ${key}: ${value};`), "}"].join("\n"));
  return rules.join("\n");
}

export function tokenReference(token: Token) {
  if (token.key.startsWith(".ll-")) return typeClass(token.key.slice(4));
  if (token.key.startsWith(".")) return token.key.slice(1);
  return token.hex ? `rgb(var(${token.key}))` : `var(${token.key})`;
}
