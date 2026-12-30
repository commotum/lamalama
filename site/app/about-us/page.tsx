import type { Metadata } from "next";
import { AboutPageTemplate } from "@/src/components/templates";

export const metadata: Metadata = {
  title: "About us",
  description: "Small team. Big energy. No fluff. Meet Lama Lama.",
};

export default function AboutPage() {
  return <AboutPageTemplate />;
}
