import type { Metadata } from "next";
import { ContactPageTemplate } from "@/src/components/templates";

export const metadata: Metadata = {
  title: "Contact",
  description: "Brief Lama Lama on a brand, website, e-commerce or marketing project.",
};

export default function ContactPage() {
  return <ContactPageTemplate />;
}
