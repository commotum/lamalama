import type { Metadata } from "next";
import { ContactPageTemplate } from "@/src/components/templates";

export const metadata: Metadata = { title: "Contact" };

export default function DutchContactPage() {
  return <ContactPageTemplate dutch />;
}
