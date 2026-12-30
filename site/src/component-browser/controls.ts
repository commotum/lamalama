import { slideLabels } from "../data/deck-tabs";

export type Value = string | number | boolean;
export type Values = Record<string, Value>;
export type Control = { key: string; label: string } & (
  | { type: "text" | "textarea"; initial: string }
  | { type: "select"; initial: string; options: string[] }
  | { type: "toggle"; initial: boolean }
  | { type: "range"; initial: number; min: number; max: number; step: number }
);

export function text(key: string, label: string, initial: string, multiline = false): Control {
  return { key, label, initial, type: multiline ? "textarea" : "text" };
}
export function choice(key: string, label: string, options: string[], initial = options[0]): Control {
  return { key, label, initial, type: "select", options };
}
export function toggle(key: string, label: string, initial: boolean): Control {
  return { key, label, initial, type: "toggle" };
}
export function range(key: string, label: string, initial: number, min: number, max: number, step = 1): Control {
  return { key, label, initial, min, max, step, type: "range" };
}

export function withArgs(url: string, overrides: Values) {
  return Object.keys(overrides).length ? `${url}&args=${encodeURIComponent(JSON.stringify(overrides))}` : url;
}

export function parseArgs(raw: string | null): Values {
  if (!raw || raw.length > 24000) return {};
  try {
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) return parsed;
  } catch { /* A malformed shared URL still opens the default variant. */ }
  return {};
}

// A shared URL may set declared controls only. In particular, selectors, source
// paths, HTML and style property names never come from the editable values.
export function readValues(controls: Control[], args: Values): Values {
  return Object.fromEntries(controls.map((field) => {
    const raw = args[field.key];
    let value: Value = field.initial;
    if (field.type === "range" && typeof raw === "number" && Number.isFinite(raw)) {
      value = Math.min(field.max, Math.max(field.min, raw));
    } else if (field.type === "select" && typeof raw === "string" && field.options.includes(raw)) {
      value = raw;
    } else if (field.type === "toggle" && typeof raw === "boolean") {
      value = raw;
    } else if ((field.type === "text" || field.type === "textarea") && typeof raw === "string") {
      value = raw.slice(0, field.type === "text" ? 160 : 1800);
    }
    return [field.key, value];
  }));
}

export const actionStates = ["Default", "Hover", "Focus", "Pressed", "Disabled"];
export function categoryLabel(button: HTMLElement) {
  const slug = button.dataset.slug ?? "all";
  return slug.charAt(0).toUpperCase() + slug.slice(1);
}
export const services = ["Branding", "Digital", "Marketing"];
export const videoControls = (playing = true) => [
  toggle("playing", "Playing", playing),
  toggle("muted", "Muted", true),
  range("speed", "Playback speed", 1, .25, 2, .25),
];

export const slides = slideLabels;
const slideByPreset: Record<string, number> = {
  "image-grid": 1, "multi-list": 2, "split-media": 3, belief: 5, work: 6, clients: 8, "client-marquee": 8,
};
export const steps = ["Project type", "Name", "Email", "Company", "Details", "Success", "Error"];
const stepByPreset: Record<string, number> = {
  "name-input": 1, "email-input": 2, "company-input": 3, "details-textarea": 4, "submit-action": 4, success: 5, error: 6,
};
export const iconNames = ["Logo", "Stars", "Star", "Smile", "Checker", "Heart"];

export const fields = [
  { key: "projectTypes", label: "What kind of project?", placeholder: "", value: "" },
  { key: "name", label: "What's your name?", placeholder: "Jane Doe", value: "Jane Doe" },
  { key: "email", label: "Your email", placeholder: "you@company.com", value: "jane@studio.com" },
  { key: "company", label: "What is your company's name? (optional)", placeholder: "Acme Inc.", value: "Studio" },
  { key: "message", label: "What should we know?", placeholder: "Goals, timeline, budget - whatever you've got", value: "A new identity and digital platform." },
];
export const projectTypes = ["Website", "Branding", "E-commerce", "Marketing"];
export function demoPiece(demo: string, preset: string) {
  if (demo === "menu" && preset === "navigation") return "menu-list";
  if (demo === "menu-control" && preset === "close") return "menu-button";
  if (demo === "menu" && preset === "social-links") return "socials";
  if (demo === "menu" && ["menu-link", "menu-actions"].includes(preset)) return preset;
  if (demo === "sticky-bar" && preset === "action") return "social";
  if (demo === "sticky-bar" && preset === "actions-label") return "social-label";
  if (demo === "pitchdeck-control") return preset === "close" ? "deck-close" : "button";
  if (demo === "pitchdeck" && preset.startsWith("thumbnail-")) return preset;
  if (demo === "video-player" && preset === "close") return "reel-close";
  if (demo === "video-player" && preset !== "overlay") return "playback";
  if (["navigation", "home-link", "toggle", "socials", "social", "clock", "studio", "menu-button"].includes(preset)) return preset;
  if (demo === "language") return "language";
  if (demo === "brief-form") {
    if (preset.endsWith("-action")) return "button";
    if (preset.startsWith("project-type")) return "choices";
    if (preset.endsWith("-input") || preset.endsWith("-textarea")) return "field";
  }
  return "";
}

export function demoControls(demo: string, preset: string, isolated = false): Control[] {
  const locale = choice("locale", "Language", ["English", "Dutch"], ["dutch", "translated"].includes(preset) ? "Dutch" : "English");
  const scale = range("scale", "Scale", 100, 50, 200, 5);
  const piece = isolated ? demoPiece(demo, preset) : "";
  if (piece === "home-link") return [locale, choice("icon", "Pixel icon", iconNames), choice("state", "State", actionStates), scale];
  if (piece === "navigation") return [locale, choice("state", "State", actionStates), scale];
  if (piece === "toggle") return [locale, choice("state", "State", ["Default", "Focus", "Disabled"]), scale];
  if (piece === "social") return [choice("state", "State", actionStates), scale];
  if (piece === "menu-button") return [choice("menu", "State", ["Closed", "Open"], preset === "close" ? "Open" : "Closed"), scale];
  if (piece === "menu-list") return [choice("menu", "State", ["Open", "Services"]), locale, scale];
  if (piece === "menu-link" || piece === "menu-actions") return [locale, scale];
  if (piece === "deck-close" || piece === "reel-close") return [choice("state", "State", actionStates), scale];
  if (piece === "social-label") return [scale];
  if (piece === "thumbnail-rail") return [choice("slide", "Slide", slides)];
  if (piece === "thumbnail-item") return [choice("slide", "Slide", slides), toggle("current", "Current slide", true),
    choice("state", "State", actionStates), scale];
  if (piece === "playback") return [...videoControls(false),
    range("position", "Start position", preset === "elapsed" ? 40 : preset === "duration" ? 98 : 0, 0, 100)];
  if (piece === "studio") return [toggle("showClock", "Show time", true), scale];
  if (piece === "clock" || piece === "socials") return [scale];
  if (piece === "language") return [locale, choice("state", "State", ["Default", "Focus", "Disabled"]), scale];
  if (piece === "button") {
    if (demo === "pitchdeck-control") return [choice("state", "State", actionStates),
      choice("variant", "Variant", ["Outline", "Solid"]), text("label", "Label", "Our pitchdeck"), scale];
    const cancel = preset === "cancel-action";
    return [
      choice("state", "State", actionStates),
      choice("variant", "Variant", ["Outline", "Solid"], cancel ? "Outline" : "Solid"),
      text("label", "Label", cancel ? "Cancel" : preset === "submit-action" ? "Submit" : "Next"), scale,
    ];
  }
  if (piece === "field" || piece === "choices") {
    const index = stepByPreset[preset] ?? 0;
    const field = fields[index];
    const states = index > 0 ? ["Empty", "Filled", "Focus", "Inactive", "Error", "Disabled"] :
      ["Default", "Inactive", "Error", "Disabled"];
    return [
      choice("state", "State", states), text("label", "Label", field.label),
      ...(index ? [text("placeholder", "Placeholder", field.placeholder),
        text("value", "Value", field.value, index === 4)] :
        projectTypes.map((label, i) => toggle(`choice${i}`, label, preset === "project-type-option" && i === 1))),
      text("error", "Error message", index ? "This field is required" : "Select at least one option"),
      scale,
    ];
  }
  switch (demo) {
    case "loader":
      return [toggle("animate", "Animate", true), range("progress", "Progress", 50, 0, 100)];
    case "language":
    case "sticky-bar":
      return [locale, toggle("showClock", "Show time", true), toggle("showSocials", "Social links", true)];
    case "pitchdeck":
    case "pitchdeck-control":
      return [
        choice("slide", "Slide", slides, slides[slideByPreset[preset] ?? 0]),
        choice("thumbnails", "Slide index", ["Auto", "Open", "Closed"], preset.startsWith("thumbnail-") ? "Open" : "Auto"),
        toggle("opened", "Open on load", preset !== "trigger"),
      ];
    case "video-player":
      return [
        ...videoControls(!["play-pause", "elapsed", "duration"].includes(preset)),
        range("position", "Start position", preset === "elapsed" ? 40 : preset === "duration" ? 98 : 0, 0, 100),
        toggle("loop", "Loop", false), toggle("controls", "Keep controls visible", true),
      ];
    case "brief-form": {
      const step = stepByPreset[preset] ?? 0;
      return [
        choice("step", "Initial step", steps, steps[step]), locale,
        toggle("prefill", "Prefill fields", step > 0 && step < 6),
        ...fields.slice(1).map((field, i) => text(field.key, steps[i + 1], field.value, i === 3)),
      ];
    }
    default:
      return [
        ...(demo === "site-shell" ? [choice("overlay", "Overlay", ["None", "Loader", "Pitchdeck", "Showreel"])] : []),
        choice("menu", "Initial state", ["Closed", "Open", "Services", "Project brief"], demo === "menu" || preset === "close" ? "Open" : "Closed"),
        text("label", "Message", "You made it"), choice("icon", "Pixel icon", iconNames), locale,
        ...(["header", "site-shell"].includes(demo) ? [toggle("contact", "Mini Card", demo === "header" && preset !== "compact")] : []),
        ...(preset === "social-links" ? [toggle("showSocials", "Social links", true), toggle("showClock", "Show time", true)] : []),
      ];
  }
}

export function briefField(preset: string) {
  return stepByPreset[preset] ?? 0;
}
