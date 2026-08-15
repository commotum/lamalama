import type { Metadata } from "next";
import { HomePageTemplate } from "@/src/components/templates";

export const metadata: Metadata = { title: "Creatief digitaal bureau" };

export default function DutchHomePage() {
  return <HomePageTemplate dutch />;
}
