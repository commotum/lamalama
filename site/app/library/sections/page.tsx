import type { Metadata } from "next";
import { SectionBrowser } from "@/src/component-browser/sections/browser";
import "./sections.css";

export const metadata: Metadata = { title: "Sections", robots: { index: false, follow: false } };

export default async function SectionIndex({ searchParams }: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(await searchParams)) {
    if (value !== undefined) for (const item of [value].flat()) params.append(key, item);
  }
  return <SectionBrowser initial={params.toString()} />;
}
