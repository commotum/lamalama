import type { ComponentPropsWithRef, ReactNode } from "react";
import { Text } from "./elements";

type Block = ComponentPropsWithRef<"div">;
type Title = Block & { eyebrow?: string; headline?: ReactNode };

export function HeroStatement({ eyebrow, headline, children, ...props }: Title) {
  return <div {...props} data-ui="Hero Statement">
    {eyebrow && <Text className="ll-part--label ll-add-tag">{eyebrow}</Text>}
    {headline && <Text as="h1" className="ll-heading-1">{headline}</Text>}
    {children}
  </div>;
}

export function SectionHeader({ eyebrow, headline, children, ...props }: Title) {
  return <div {...props} data-ui="Section Header">
    {headline && <Text as="h2" className="ll-heading-2">{headline}</Text>}
    {eyebrow && <Text className="ll-part--label ll-add-tag">{eyebrow}</Text>}
    {children}
  </div>;
}

export function Tag({ as: Item = "span", ...props }: Block & { as?: "span" | "div" }) {
  return <Item className="ll-part--tag-item ll-add-tag" {...props} data-ui="Tag" />;
}

export function Card(props: Block) {
  return <div className="border border-current rounded-lg" {...props} data-ui="Card" />;
}

export function StackingPanel(props: Block) {
  return <div className="js-stacking-card sticky top-0" {...props} data-ui="Stacking Panel" />;
}

export function Backdrop(props: Block) {
  return <div className="ll-block--backdrop-item absolute inset-0 pointer-events-none" aria-hidden="true" {...props} data-ui="Backdrop" />;
}

export function ThumbnailStack(props: Block) {
  return <div className="relative" {...props} data-ui="Thumbnail Stack" />;
}

export function MediaGallery(props: Block) {
  return <div className="flex overflow-x-auto ll-hide-scrollbar" role="group" {...props} data-ui="Media Gallery" />;
}

export function Figure({ caption, children, ...props }: Block & { caption?: ReactNode }) {
  return <div role="figure" {...props} data-ui="Figure">{children}
    {caption && <Text as="div" className="ll-add-tag">{caption}</Text>}
  </div>;
}

export function Callout({ message, children, ...props }: Block & { message?: string }) {
  return <div {...props} data-ui="Callout">
    {message && <Text as="p" className="ll-body-rg">{message}</Text>}
    {children}
  </div>;
}

export function ContactDetails(props: Block) {
  return <div role="group" {...props} data-ui="Contact Details" />;
}

export function ProjectEnquiry({ prompt, children, ...props }: Block & { prompt?: string }) {
  return <div {...props} data-ui="Project Enquiry">
    {prompt && <Text as="p" className="ll-body-md">{prompt}</Text>}
    {children}
  </div>;
}

export function StickyStack(props: Block) {
  return <div className="replica-source-sticky-stack" role="group" {...props} data-ui="Sticky Stack" />;
}
