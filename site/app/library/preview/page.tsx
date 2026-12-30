import type { Metadata } from "next";
import { Missing } from "@/src/component-browser/missing";
import { ComponentPreview } from "@/src/component-browser/preview";

export const metadata: Metadata = {
  title: "Component specimen",
  robots: { index: false, follow: false },
};

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function ComponentPreviewPage({ searchParams }: { searchParams: SearchParams }) {
  const params: Record<string, string | undefined> = {};
  for (const [key, value] of Object.entries(await searchParams)) {
    if (Array.isArray(value)) return <Missing />;
    if (value !== undefined) params[key] = value;
  }
  const { view, mode, canvas, id, family, page, index, theme, args } = params;
  if (view !== "inventory" && view !== "source") return <Missing />;
  if (view === "inventory" ? !id || family !== undefined : !family || id !== undefined) return <Missing />;
  if (index !== undefined && (!index.trim() || !Number.isSafeInteger(Number(index)))) return <Missing />;
  return (
    <ComponentPreview
      args={args}
      mode={mode === "isolated" || mode === "context" ? mode : undefined}
      canvas={canvas && ["dark", "light", "green", "pink", "blue", "red"].includes(canvas) ? canvas : undefined}
      family={family}
      id={id}
      index={index === undefined ? undefined : Number(index)}
      page={page}
      theme={theme === "light" ? "light" : "dark"}
      view={view}
    />
  );
}
