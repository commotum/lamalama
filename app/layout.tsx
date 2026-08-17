import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import { SiteShell } from "@/src/components/site-shell";
import "./source.css";
import "./replica-global.css";
import "./replica-page.css";

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  themeColor: "#000000",
};

export async function generateMetadata(): Promise<Metadata> {
  const requestHeaders = await headers();
  const host = requestHeaders.get("x-forwarded-host") ?? requestHeaders.get("host") ?? "localhost:3000";
  const protocol = requestHeaders.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  const origin = `${protocol}://${host}`;

  return {
    metadataBase: new URL(origin),
    title: {
      default: "Lama Lama — Creative digital agency",
      template: "%s — Lama Lama",
    },
    description:
      "A reusable reconstruction of Lama Lama’s expressive digital agency website and component system.",
    icons: {
      icon: [
        { url: "/favicon.ico", sizes: "48x48" },
        { url: "/favicon.svg", type: "image/svg+xml" },
      ],
      shortcut: "/favicon.ico",
    },
    openGraph: {
      title: "Lama Lama — All in or nothing",
      description: "Brands, products and experiences that hit harder, work smarter and connect deeper.",
      type: "website",
      images: [{ url: `${origin}/og.png`, width: 1732, height: 908, alt: "Lama Lama — All in or nothing" }],
    },
    twitter: {
      card: "summary_large_image",
      title: "Lama Lama — All in or nothing",
      description: "Brands, products and experiences that hit harder, work smarter and connect deeper.",
      images: [`${origin}/og.png`],
    },
    other: { "msapplication-TileColor": "#000000" },
  };
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en-US">
      <head>
        <link rel="preload" href="/fonts/SuisseBPIntl-Light.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        <link rel="preload" href="/fonts/SuisseBPIntl-Regular.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        <link rel="preload" href="/fonts/SuisseBPIntl-Medium.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        <link rel="preload" href="/fonts/SuisseBPIntl-Bold.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        <link rel="preload" href="/fonts/Sometype-Mono.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
      </head>
      <body><SiteShell>{children}</SiteShell></body>
    </html>
  );
}
