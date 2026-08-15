import type { Metadata } from "next";
import { WorkPageTemplate } from "@/src/components/templates";

export const metadata: Metadata = { title: "Werk" };

export default function DutchWorkPage() {
  return <WorkPageTemplate dutch />;
}
