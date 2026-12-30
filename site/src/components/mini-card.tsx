"use client";

import { type ComponentPropsWithRef, type MouseEventHandler, useLayoutEffect, useRef } from "react";
import { enhanceSourceButtons } from "@/src/replica-kit/enhance-source-buttons";
import { Image, Text } from "./elements";
import { AnimatedLabel } from "./shell-controls";

type PictureCardProps = {
  image: string;
  label: string;
} & (
  | { href: string; onClick?: never; current?: never }
  | { href?: never; onClick: MouseEventHandler<HTMLButtonElement>; current?: boolean }
);

export type MiniCardProps =
  | PictureCardProps
  | ({ as: "a" } & ComponentPropsWithRef<"a">)
  | ({ as: "div" } & ComponentPropsWithRef<"div">);

export function MiniCard(props: MiniCardProps) {
  // The inline and disclosure styles preserve the original content and
  // positions of their child controls.
  if (!("as" in props)) return <PictureCard {...props} />;
  if (props.as === "a") {
    const { as: Anchor, ...attrs } = props;
    return <Anchor {...attrs} data-ui="Mini Card" />;
  }
  const { as: Surface, ...attrs } = props;
  return <Surface {...attrs} data-ui="Mini Card" />;
}

function PictureCard({ image, label, href, onClick, current }: PictureCardProps) {
  const link = href !== undefined;
  const cardRef = useFloatingLink(href, label);
  const thumbnail = (
    <Image
      className={link ? undefined : "ll-part--img !w-7 aspect-square object-cover"}
      src={image}
      alt=""
      width={link ? undefined : "59"}
      height={link ? undefined : "56"}
    />
  );

  if (link) {
    return (
      <a data-ui="Mini Card" aria-label={label} className="replica-contact-card" data-component="blocks/contact_card" href={href} ref={cardRef}>
        <span className="replica-contact-card__backdrop" />
        <span className="replica-contact-card__hover-backdrop js-backdrop" />
        {thumbnail}
        <AnimatedLabel className="replica-contact-card__hover-label js-contact-card-reveal-hover" label={label} />
        <AnimatedLabel className="replica-contact-card__label js-contact-card-reveal" label={label} />
      </a>
    );
  }

  return (
    <button
      data-ui="Mini Card"
      className={`ll-slide-thumbnail js-pitchdeck-thumbnail ${current ? "is-active active" : ""}`}
      aria-current={current ? "true" : undefined}
      onClick={onClick}
      type="button"
    >
      {thumbnail}
      <Text className="whitespace-nowrap">{label}</Text>
    </button>
  );
}

function useFloatingLink(href: string | undefined, label: string) {
  const cardRef = useRef<HTMLAnchorElement>(null);
  useLayoutEffect(() => {
    const card = cardRef.current;
    if (!card) return;
    const cleanupButtons = enhanceSourceButtons(card);
    const previousOpacity = card.style.opacity;
    const previousPointerEvents = card.style.pointerEvents;
    card.style.opacity = "0";
    card.style.pointerEvents = "none";
    let frame = 0;
    let entrance: Animation | null = null;
    const waitForLoader = () => {
      if (document.querySelector(".replica-loader")) {
        frame = requestAnimationFrame(waitForLoader);
        return;
      }
      card.style.pointerEvents = "auto";
      if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        card.style.opacity = "1";
        return;
      }
      entrance = card.animate([{ opacity: 0 }, { opacity: 1 }], {
        duration: 950,
        easing: "cubic-bezier(.165, .84, .44, 1)",
        fill: "both",
      });
      entrance.addEventListener("finish", () => {
        card.style.opacity = "1";
        entrance?.cancel();
        entrance = null;
      }, { once: true });
    };
    frame = requestAnimationFrame(waitForLoader);
    return () => {
      if (frame) cancelAnimationFrame(frame);
      entrance?.cancel();
      card.style.opacity = previousOpacity;
      card.style.pointerEvents = previousPointerEvents;
      cleanupButtons();
    };
  }, [href, label]);
  return cardRef;
}
