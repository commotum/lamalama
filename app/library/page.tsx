import type { Metadata } from "next";
import { ComponentLibraryTemplate } from "@/src/components/templates";

export const metadata: Metadata = { title: "Component library" };

export default function ComponentLibraryPage() {
  return <ComponentLibraryTemplate />;
}
