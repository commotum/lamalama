import type { Metadata } from "next";
import { AboutPageTemplate } from "@/src/components/templates";

export const metadata: Metadata = { title: "Over ons" };

export default function DutchAboutPage() {
  return <AboutPageTemplate dutch />;
}
