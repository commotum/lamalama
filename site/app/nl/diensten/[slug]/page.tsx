import { redirect } from "next/navigation";

export default async function DutchServicePage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  redirect(`/nl/services/${slug}/`);
}
