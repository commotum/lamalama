"use client";

import NextLink from "next/link";
import { type ComponentPropsWithRef, type ReactNode, Fragment, useEffect, useState } from "react";
import { Icon, Text } from "./elements";

// A single accessible string survives the character-by-character animation.
export function AnimatedLabel({ className = "", label }: { className?: string; label: string }) {
  return (
    <Text className={`replica-shell-mono relative ll-part--mono-text-reveal js-mono-text-reveal ${className}`}>
      <span className="js-animation-target absolute left-0 right-0 js-text-container" aria-hidden="true">{label}</span>
      <span className="opacity-0 js-text-container">{label}</span>
    </Text>
  );
}

type Treatment = {
  className?: string;
} & (
  | { variant: "filled" | "outlined"; children: string }
  | { variant?: undefined; children?: ReactNode }
);

// A link and a button can share the same moving label and background.
function treatment({ className = "", variant, children }: { className?: string; variant?: Treatment["variant"]; children?: ReactNode }) {
  if (!variant || typeof children !== "string") return { className, children };
  const surface = variant === "filled" ? "replica-solid-button" : "replica-outline-button";
  return {
    className: `${surface} replica-shell-motion-button ll-part--buttons-button ${className}`.trim(),
    "data-component": "parts/buttons/button",
    "data-replica-shell-button": "true",
    children: <>
      <span className="replica-shell-motion-button__hover-backdrop js-backdrop-hover" />
      <span className="replica-shell-motion-button__inner js-inner">
        <span className="replica-shell-motion-button__backdrop js-backdrop" />
        <AnimatedLabel className="js-text" label={children} />
      </span>
      <span className="replica-shell-motion-button__hover js-hover-inner" aria-hidden="true">
        <AnimatedLabel className="js-text-hover opacity-0" label={children} />
      </span>
    </>,
  };
}

type ButtonProps = Omit<ComponentPropsWithRef<"button">, "children"> & Treatment;

// The archived project CTA is selected by its href in the source workbook.
// Preserve the anchor for those captures and give the command button semantics.
export function Button(input: ButtonProps | ({ as: "a" } & ComponentPropsWithRef<"a">)) {
  if ("as" in input) {
    const { as: Anchor, ...attributes } = input;
    return <Anchor {...attributes} data-ui="Button" role="button" onKeyDown={event => {
      attributes.onKeyDown?.(event);
      if (!event.defaultPrevented && event.key === " ") {
        event.preventDefault();
        event.currentTarget.click();
      }
    }} />;
  }
  const { type = "button", variant, children, className, ...props } = input;
  return <button type={type} data-ui="Button" {...props} {...treatment({ variant, children, className })} />;
}

type LinkProps = Omit<ComponentPropsWithRef<"a">, "children"> & Treatment & { href: string; clientRoute?: boolean };

export function Link({ clientRoute, variant, children, className, ...props }: LinkProps) {
  const { children: content, ...label } = treatment({ variant, children, className });
  return clientRoute
    ? <NextLink prefetch={false} data-ui="Link" {...props} {...label}>{content}</NextLink>
    : <a data-ui="Link" {...props} {...label}>{content}</a>;
}

type SwitchOption = { label: string; name: string; href: string };
type SwitchProps = { label: string; options: readonly [SwitchOption, SwitchOption]; active: 0 | 1 };

// A Switch describes the two-position shape. Its labels and thumb follow
// destinations, so preserve their native link behavior and current position.
export function Switch(props: SwitchProps | ({ as: "div" } & ComponentPropsWithRef<"div">)) {
  if ("as" in props) {
    const { as: Container, ...attrs } = props;
    return <Container {...attrs} data-ui="Switch" />;
  }
  const { label, options, active } = props;
  const other = options[active === 0 ? 1 : 0];
  const option = (index: 0 | 1) => (
    <Link className={active === index ? "" : "is-muted"} href={options[index].href}
      aria-label={options[index].name} aria-current={active === index ? "page" : undefined}>
      <AnimatedLabel className={index === 0 ? "js-first-label" : "js-second-label"} label={options[index].label} />
    </Link>
  );
  return (
    <span className="replica-language-switch ll-part--lang-switch" data-ui="Switch" data-component="parts/lang_switch"
      role="group" aria-label={label}>
      {option(0)}
      <Link className="replica-language-switch__toggle js-lang-switch-toggle" href={other.href} aria-label={"Switch to " + other.name}>
        <i className={active === 1 ? "is-right" : ""} />
      </Link>
      {option(1)}
    </span>
  );
}

export function ActionGroup(props: ComponentPropsWithRef<"div">) {
  return <div data-ui="Action Group" role="group" {...props} />;
}

type DisclosureProps = {
  expanded: boolean;
  onExpandedChange: (open: boolean) => void;
  trigger: ReactNode;
  triggerClassName?: string;
  triggerStyle?: ComponentPropsWithRef<"button">["style"];
  className?: string;
  children: ReactNode;
};

export function Disclosure({ expanded, onExpandedChange, trigger, triggerClassName, triggerStyle, className, children }: DisclosureProps) {
  return (
    <div className={className} data-ui="Disclosure">
      <button type="button" className={triggerClassName} style={triggerStyle} aria-expanded={expanded} onClick={() => onExpandedChange(!expanded)}>
        {trigger}
      </button>
      {children}
    </div>
  );
}

export function LabelContents({ label, plus = true }: { label: string; plus?: boolean }) {
  return (
    <span className="replica-shell-label-contents">
      <span className="replica-shell-label-copy">
        <AnimatedLabel className="js-mono-text-reveal-text" label={label} />
        <AnimatedLabel className="js-mono-text-reveal-hover" label={label} />
      </span>
      {plus && <Icon className="replica-shell-label-plus js-plus" aria-hidden="true">
        <svg viewBox="0 0 7 7" width="7" height="7">
          <path fill="currentColor" d="M3 0h1v7H3z" />
          <path fill="currentColor" d="M7 3v1H0V3z" />
        </svg>
      </Icon>}
    </span>
  );
}

export function formatTime(seconds: number) {
  if (!Number.isFinite(seconds)) return "0:00";
  const whole = Math.max(0, Math.floor(seconds));
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
}

function LocalTime({ timeZone }: { timeZone: string }) {
  const [time, setTime] = useState(["--", "--", "--"]);
  useEffect(() => {
    const clock = new Intl.DateTimeFormat("en-GB", {
      hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false, timeZone,
    });
    const update = () => setTime(clock.format(new Date()).split(":"));
    update();
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, [timeZone]);
  return (
    <span data-ui="Clock" className="replica-bottom-rail__clock">
      <span className="replica-bottom-rail__clock-part">[</span>{" "}
      <span className="replica-bottom-rail__clock-dot" aria-hidden="true"><i /></span>{" "}
      {time.map((value, index) => (
        <Fragment key={index}>
          {index > 0 && <>{" "}<span className="replica-bottom-rail__clock-part">:</span>{" "}</>}
          <Text className="replica-bottom-rail__clock-part">{value}</Text>
        </Fragment>
      ))}{" "}
      <span className="replica-bottom-rail__clock-part">]</span>
    </span>
  );
}

export function Clock(props: { timeZone?: string } | { elapsed: number; duration: number }) {
  if ("elapsed" in props) {
    return <span data-ui="Clock">[ <i /> {formatTime(props.elapsed)} ] {formatTime(props.duration)}</span>;
  }
  return <LocalTime timeZone={props.timeZone ?? "Europe/Amsterdam"} />;
}

type SliderProps = {
  variant?: "range" | "timeline";
  className?: string;
  label: string;
  value: number;
  max: number;
  step?: number;
  valueText?: string;
  onValueChange: (next: number) => void;
};

export function Slider(props: SliderProps | ({ as: "input" } & ComponentPropsWithRef<"input">)) {
  if ("as" in props) {
    const { as: Range, ...attrs } = props;
    return <Range {...attrs} type="range" data-ui="Slider" />;
  }
  const { className, label, value, max, step = 1, valueText, onValueChange } = props;
  const limit = Number.isFinite(max) && max > 0 ? max : 0;
  const clamp = (next: number) => Math.min(limit, Math.max(0, next));
  const current = clamp(value);
  if (props.variant !== "timeline") {
    return <input data-ui="Slider" className={className} type="range" aria-label={label}
      aria-valuetext={valueText} min={0} max={limit} step={step} value={current}
      onChange={(event) => onValueChange(event.currentTarget.valueAsNumber)} />;
  }
  return (
    <button type="button" data-ui="Slider" className={className} role="slider" aria-label={label}
      aria-valuemin={0} aria-valuemax={limit} aria-valuenow={current} aria-valuetext={valueText}
      onClick={(event) => {
        // Keyboard operation is handled below. A synthetic click has no pointer coordinate.
        if (!event.detail || !limit) return;
        const { left, width } = event.currentTarget.getBoundingClientRect();
        if (width) onValueChange(clamp((event.clientX - left) / width * limit));
      }}
      onKeyDown={(event) => {
        if (!limit) return;
        let next;
        switch (event.key) {
          case "ArrowLeft": case "ArrowDown": next = current - step; break;
          case "ArrowRight": case "ArrowUp": next = current + step; break;
          case "Home": next = 0; break;
          case "End": next = limit; break;
          default: return;
        }
        event.preventDefault();
        onValueChange(clamp(next));
      }}>
      <i style={{ transform: `scaleX(${limit ? current / limit : 0})` }} />
    </button>
  );
}

export function OverlayClose({ onClick, label }: { onClick: () => void; label: string }) {
  return (
    <Button className="replica-overlay-close replica-icon-button" data-replica-icon-button onClick={onClick} aria-label={label}>
      <span className="replica-icon-button__backdrop js-backdrop" />
      <span className="replica-icon-button__backdrop-hover js-backdrop-hover" />
      <Icon className="replica-icon-button__icon js-icon"><i /><i /></Icon>
      <Icon className="replica-icon-button__icon replica-icon-button__icon--hover js-icon-hover"><i /><i /></Icon>
    </Button>
  );
}
