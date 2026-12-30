import type { Metadata } from "next";
import { HomePageTemplate } from "@/src/components/templates";

export const metadata: Metadata = {
  title: "Creative digital agency",
  description:
    "We craft brands, products and experiences that hit harder, work smarter and connect deeper.",
};

export default function Home() {
  return <HomePageTemplate />;
}
