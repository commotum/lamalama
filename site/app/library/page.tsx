import { ComponentBrowser } from "@/src/component-browser/browser";
import { Explorer } from "@/src/component-browser/explorer";
import { Missing } from "@/src/component-browser/missing";

import "./sections/sections.css";
import "./kitchen.css";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function ComponentLibraryPage({ searchParams }: { searchParams: SearchParams }) {
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(await searchParams)) {
    if (value !== undefined) for (const item of [value].flat()) params.append(key, item);
  }
  const view = params.get("view");
  if (params.getAll("view").length > 1) return <Missing />;
  if (view === "inventory" || view === "source") {
    if (params.has(view === "inventory" ? "family" : "id") ||
        ["id", "family", "page", "index"].some(key => params.getAll(key).length > 1)) return <Missing />;
    return <ComponentBrowser initialView={view} />;
  }
  if (params.has("id") || params.has("family")) return <Missing />;
  return <Explorer initial={params.toString()} />;
}
