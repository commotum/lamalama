"use client";

import { Children, cloneElement, isValidElement, type ComponentPropsWithRef, type ReactNode, useLayoutEffect, useRef } from "react";
import { enhanceCaseItems } from "@/src/replica-kit/enhance-case-items";
import { Button } from "./shell-controls";
import { Text } from "./elements";

type Block = ComponentPropsWithRef<"div">;
type Sequence = Block & { label?: string };

export function List({ label, items, children, ...props }: Sequence & { items?: readonly string[] }) {
  return <div {...props} data-ui="List">
    {label && <Text as="div" className="ll-part--label ll-add-tag">{label}</Text>}
    {items && <div className="ll-body-md" role="list">{items.map((item, index) =>
      <Text key={index} as="div" role="listitem">{item}</Text>)}</div>}
    {children}
  </div>;
}

export function ListGroup(props: Block) {
  return <div className="ll-grid" {...props} data-ui="List Group" />;
}

export function DetailRow({ fields, children, ...props }: Block & { fields?: readonly ReactNode[] }) {
  return <div className="flex justify-between ll-body-sm" {...props} data-ui="Detail Row">
    {fields?.map((value, i) => <Text key={i}>{value}</Text>)}{children}
  </div>;
}

export function DetailList({ label, children, ...props }: Sequence) {
  return <div {...props} data-ui="Detail List">
    {label && <Text as="div" className="ll-part--label ll-add-tag">{label}</Text>}
    {children}
  </div>;
}

// Row actions move the same media from the thumbnail strip into the gallery.
// Bind to this collection so a second list can mount and unmount independently.
export function ProjectList(props: ComponentPropsWithRef<"div">) {
  const root = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const list = root.current!;
    const scroller = list.closest(".ll-scroller");
    return enhanceCaseItems(list, {
      onLayoutChange: () => scroller?.dispatchEvent(new Event("scroll")),
    });
  }, [props.children]);
  return <div className="js-cases-list" {...props} ref={root} data-ui="Project List" />;
}

export function ProjectRow(props: ComponentPropsWithRef<"button">) {
  return <button type="button" className="js-case-item" {...props} data-ui="Project Row" />;
}

export function TeamList(props: Block) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const roster = ref.current!;
    const rows = Array.from(roster.children);
    const scroller = roster.closest(".ll-scroller") || window;
    let hovered: Element | null = null;
    let frame = 0;
    function update() {
      frame = 0;
      const rect = scroller instanceof Element ? scroller.getBoundingClientRect() : null;
      const middle = rect ? rect.top + rect.height / 2 : window.innerHeight / 2;
      const active = hovered ?? rows.find(row => {
        const bounds = row.getBoundingClientRect();
        return bounds.top <= middle && middle < bounds.bottom;
      });
      for (const row of rows) row.classList.toggle("is-replica-active", row === active);
    }
    const schedule = () => { if (!frame) frame = requestAnimationFrame(update); };
    const enter = (event: Event) => { hovered = event.currentTarget as Element; schedule(); };
    const leave = () => { hovered = null; schedule(); };
    for (const row of rows) row.addEventListener("mouseenter", enter);
    roster.addEventListener("mouseleave", leave);
    scroller.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    schedule();
    return () => {
      if (frame) cancelAnimationFrame(frame);
      for (const row of rows) row.removeEventListener("mouseenter", enter);
      roster.removeEventListener("mouseleave", leave);
      scroller.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
    };
  }, [props.children]);
  return <div {...props} ref={ref} data-ui="Team List" />;
}

export function ToggleGroup({ children, onChange, ...props }: Omit<Block, "onChange"> & { onChange?: (value: string) => void }) {
  return <div role="group" {...props} data-ui="Toggle Group">
    {Children.map(children, child => {
      if (!isValidElement<ComponentPropsWithRef<"button">>(child) || (child.type !== Button && child.type !== "button")) return child;
      return cloneElement(child, {
        onClick: event => {
          child.props.onClick?.(event);
          const choice = event.currentTarget;
          if (event.defaultPrevented) return;
          for (const option of choice.parentElement!.querySelectorAll("button")) {
            option.setAttribute("aria-pressed", String(option === choice));
          }
          onChange?.(choice.value || choice.textContent?.trim() || "");
        },
      });
    })}
  </div>;
}
