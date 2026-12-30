import { Missing } from "@/src/component-browser/missing";
import { lookupSection } from "@/src/component-browser/sections/catalog";
import { SectionFrame } from "@/src/component-browser/sections/frame";
import "../../preview/preview.css";
import "./frame.css";

export default async function Frame({ searchParams }: {
  searchParams: Promise<{ section?: string; example?: string }>;
}) {
  const { section, example } = await searchParams;
  const selected = lookupSection(section, example);
  return selected ? <SectionFrame id={selected.section.id} example={example} /> : <Missing />;
}
