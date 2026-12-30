"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import { readValues, type Control, type Value, type Values } from "./controls";
import { Icon } from "./icons";
import { copyText } from "./navigation";

export function useFrameControls(frame: RefObject<HTMLIFrameElement | null>, initial: Values, instance = "") {
  const [controls, setControls] = useState<Control[]>([]);
  const [overrides, setOverrides] = useState<Values>(initial);
  const [issue, setIssue] = useState(false);
  const [fallback, setFallback] = useState(false);
  // The source browser keeps its inspector mounted across different captures.
  // Reset per instance, retaining edits across theme and viewport changes.
  const [previousInstance, setPreviousInstance] = useState(instance);
  if (previousInstance !== instance) {
    setPreviousInstance(instance);
    setOverrides(initial);
    setControls([]);
    setIssue(false);
    setFallback(false);
  }
  useEffect(() => {
    let schema: Control[] = [];
    const receive = (event: MessageEvent) => {
      if (event.source !== frame.current?.contentWindow || event.origin !== location.origin) return;
      if (event.data?.type === "library:controls" && Array.isArray(event.data.controls)) {
        schema = event.data.controls;
        setControls(schema);
      }
      if (event.data?.type === "library:failed") setIssue(true);
      if (event.data?.type === "library:fallback") setFallback(event.data.active === true);
      if (event.data?.type === "library:change-prop") {
        const { key, value } = event.data;
        const field = schema.find((item) => item.key === key);
        // Only enumerated states, switches and sliders can report user
        // interaction back to the inspector. Form input stays in the frame.
        if (field && !["textarea", "text"].includes(field.type) && readValues([field], { [key]: value })[key] === value) {
          setOverrides((current) => ({ ...current, [key]: value }));
        }
      }
    };
    window.addEventListener("message", receive);
    frame.current?.contentWindow?.postMessage({ type: "library:discover" }, location.origin);
    return () => window.removeEventListener("message", receive);
  }, [frame]);

  useEffect(() => {
    if (controls.length) frame.current?.contentWindow?.postMessage({ type: "library:props", args: overrides }, location.origin);
  }, [controls, overrides, frame]);

  const values = readValues(controls, overrides);
  const update = (key: string, value: Value) => {
    setOverrides((current) => {
      const next = { ...current, [key]: value };
      if (key === "progress") next.animate = false;
      if (key === "placeholder") next.state = "Empty";
      if (key === "value") next.state = "Filled";
      if (key === "error") next.state = "Error";
      if (["name", "email", "message", "company"].includes(key)) next.prefill = true;
      if (key === "step") next.prefill = !["Project type", "Error"].includes(String(value));
      if (key === "slide" || key === "thumbnails") next.opened = true;
      if (key === "position") next.playing = false;
      if (key === "grid" || key === "appearance") {
        next.camera = "Active";
        next.settings = true;
      }
      return next;
    });
  };
  return { controls, values, overrides, update, issue, setIssue, fallback, resetOverrides: () => setOverrides({}) };
}

export function RangeField({ label, control, value, unit = "px", min, max, step = 1, onChange }: {
  label: string; control?: string; value: number; unit?: string;
  min: number; max: number; step?: number; onChange: (value: number) => void;
}) {
  const reading = value + unit;
  return (
    <label className="ds-field" data-control={control}>
      <span>{label}<span aria-hidden="true" className={control ? "ds-mono" : undefined}>{reading}</span></span>
      <input type="range" min={min} max={max} step={step} value={value}
        aria-valuetext={unit === "×" ? `${value} times` : reading}
        onChange={(event) => onChange(event.target.valueAsNumber)} />
    </label>
  );
}

export function PropFields({ controls, values, update }: {
  controls: Control[]; values: Values; update: (key: string, value: Value) => void;
}) {
  return <div className="ds-fields">{controls.map((control) => {
    const { key, label } = control;
    const value = values[key];
    if (control.type === "range") return (
      <RangeField key={key} control={key} label={label} min={control.min} max={control.max} step={control.step}
        value={Number(value)} unit={key === "speed" ? "×" : key === "grid" ? "" : "%"} onChange={(next) => update(key, next)} />
    );
    if (control.type === "toggle") return (
      <label className="ds-check" key={key} data-control={key}>
        {label}
        <input type="checkbox" role="switch" checked={Boolean(value)} onChange={(event) => update(key, event.target.checked)} />
      </label>
    );
    return (
      <label className="ds-field" key={key} data-control={key}>
        <span>{label}</span>
        {control.type === "select" ? (
          <select value={String(value)} onChange={(event) => update(key, event.target.value)}>
            {control.options.map((option) => <option key={option}>{option}</option>)}
          </select>
        ) : control.type === "textarea" ? (
          <textarea rows={3} value={String(value)} maxLength={1800} onChange={(event) => update(key, event.target.value)} />
        ) : (
          <input type="text" value={String(value)} maxLength={160} onChange={(event) => update(key, event.target.value)} />
        )}
      </label>
    );
  })}</div>;
}

export function CopyButton({ value, label = "Copy", icon = "copy", compact = false }: {
  value: string | (() => string); label?: string; icon?: "link" | "copy"; compact?: boolean;
}) {
  const [status, setStatus] = useState("");
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(timer.current), []);
  return (
    <button className={compact ? "ds-icon ds-copy" : "ds-secondary ds-copy"} type="button" title={label} aria-label={label} data-copied={status === "Copied"}
      onClick={async () => {
        const success = await copyText(typeof value === "function" ? value() : value);
        setStatus(success ? "Copied" : "Copy failed");
        window.clearTimeout(timer.current);
        timer.current = window.setTimeout(() => setStatus(""), 1600);
      }}>
      <Icon name={status === "Copied" ? "check" : icon} size={16} />
      {!compact && (status || label)}
      <span className={compact && status ? "ds-copy-message" : "ds-sr"} role="status">{status}</span>
    </button>
  );
}
