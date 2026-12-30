import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ServicePageTemplate } from "@/src/components/service-page";
import { getService, services } from "@/src/data/site";

type Props = { params: Promise<{ slug: string }> };

const serviceMetadata = {
  branding: {
    title: "Branding - Lama Lama",
    description:
      "Elevate your brand with Lama Lama's expert branding services. Discover innovative strategies to make your brand stand out. Explore our services today.",
    modifiedTime: "2026-05-21T10:01:45+00:00",
  },
  websites: {
    title: "Websites - Lama Lama",
    description:
      "Discover Lama Lama's expert website services, tailored to elevate your online presence. Explore our innovative solutions today and transform your brand.",
    modifiedTime: "2026-05-27T10:54:07+00:00",
  },
  ecommerce: {
    title: "Ecommerce - Lama Lama",
    description:
      "Discover Lama Lama's expert ecommerce services designed to boost your online business. Explore our solutions and elevate your digital presence today!",
    modifiedTime: "2026-05-27T10:56:26+00:00",
  },
  marketing: {
    title: "Marketing - Lama Lama",
    description:
      "Discover innovative marketing solutions with Lama Lama. Elevate your brand's presence and engage your audience. Explore our services today!",
    modifiedTime: "2026-05-27T10:59:11+00:00",
  },
} as const;

export function generateStaticParams() {
  return services.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const seo = serviceMetadata[slug as keyof typeof serviceMetadata];
  if (!seo) return { title: "Service" };

  const canonical = `https://lamalama.com/services/${slug}/`;
  return {
    title: { absolute: seo.title },
    description: seo.description,
    robots: "index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1",
    alternates: { canonical },
    openGraph: {
      type: "article",
      locale: "en_US",
      title: seo.title,
      description: seo.description,
      url: canonical,
      siteName: "Lama Lama",
      modifiedTime: seo.modifiedTime,
      images: [
        {
          url: "https://lamalama.com/wp-content/uploads/2025/12/share_image.jpg",
          width: 1200,
          height: 630,
          type: "image/jpeg",
        },
      ],
    },
    twitter: { card: "summary_large_image" },
    other: {
      copyright: "Copyright (c) 2026 Lama Lama.",
      "msapplication-TileColor": "#000000",
      "twitter:label1": "Est. reading time",
      "twitter:data1": "6 minutes",
    },
  };
}

export default async function ServicePage({ params }: Props) {
  const { slug } = await params;
  const service = getService(slug);
  if (!service) notFound();
  return <ServicePageTemplate service={service} />;
}
