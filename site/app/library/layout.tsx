import type { Metadata, Viewport } from "next";
import "./library.css";
import "./explorer.css";
import "./playground.css";
import "./foundations.css";

// The canvas zoom changes a specimen. Keep browser zoom available for
// inspecting the gallery and controls as well.
export const viewport: Viewport = {
  width: "device-width", initialScale: 1, maximumScale: undefined, userScalable: true,
};

export const metadata: Metadata = {
  title: "Design system",
  description: "Explore Lama Lama components, states, colors, spacing, and typography.",
  robots: { index: false, follow: false },
};

export default function ComponentBrowserLayout({ children }: { children: React.ReactNode }) {
  return <div className="component-browser-route">{children}</div>;
}
