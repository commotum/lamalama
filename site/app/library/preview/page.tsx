import type { Metadata } from "next";
import { ComponentPreview } from "@/src/component-browser/preview";

export const metadata: Metadata = {
  title: "Component specimen",
  robots: { index: false, follow: false },
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

function first(value: string | string[] | undefined) {
  return Array.isArray(value) ? value[0] : value;
}

export default async function ComponentPreviewPage({ searchParams }: { searchParams: SearchParams }) {
  const params = await searchParams;
  const view = first(params.view) === "source" ? "source" : "inventory";
  const indexValue = first(params.index);
  const parsedIndex = indexValue === undefined ? undefined : Number(indexValue);
  return (
    <ComponentPreview
      family={first(params.family)}
      id={first(params.id)}
      index={parsedIndex === undefined || !Number.isFinite(parsedIndex) ? undefined : parsedIndex}
      page={first(params.page)}
      theme={first(params.theme) === "light" ? "light" : "dark"}
      view={view}
    />
  );
}
