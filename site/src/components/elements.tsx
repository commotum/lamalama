import { createElement, type ComponentPropsWithRef, type ReactElement } from "react";

// Keep the native element and its semantics, including a label's htmlFor.
type TextTag = "span" | "div" | "p" | "small" | "strong" | "em" | "label" | "time" | "h1" | "h2" | "h3" | "h4" | "h5" | "h6";
type Native<T extends TextTag | "i" | "svg" | "nav"> = T extends unknown ? { as?: T } & ComponentPropsWithRef<T> : never;

export function Text({ as = "span", ...props }: Native<TextTag>): ReactElement {
  return createElement(as, { ...props, "data-ui": "Text" });
}

export function Icon({ as = "span", ...props }: Native<"span" | "div" | "i" | "svg">): ReactElement {
  return createElement(as, { "aria-hidden": true, ...props, "data-ui": "Icon" });
}

export function Image(props: ComponentPropsWithRef<"img">) {
  return <img alt="" {...props} data-ui="Image" />;
}

export function Video({ captions, children, ...props }: ComponentPropsWithRef<"video"> & {
  captions?: { src: string; srcLang: string; label: string };
}) {
  // Ambient clips start silently. The player owns the sound of its clip.
  if (!captions) return <video muted {...props} data-ui="Video">{children}</video>;
  return <video {...props} data-ui="Video">{children}<track kind="captions" {...captions} /></video>;
}

export function Divider(props: ComponentPropsWithRef<"div">) {
  return <div role="separator" {...props} data-ui="Divider" />;
}

export function LinkGroup({ as = "div", ...props }: Native<"div" | "nav">) {
  return createElement(as, { ...props, "data-ui": "Link Group" });
}
