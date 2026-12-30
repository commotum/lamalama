import type { Metadata } from "next";
import { WorkPageTemplate } from "@/src/components/templates";

export const metadata: Metadata = {
  title: "Work",
  description: "Selected branding, digital product and campaign work by Lama Lama.",
};

export default function WorkPage() {
  return <WorkPageTemplate />;
}
