import type { Metadata } from "next";
import "./library.css";

export const metadata: Metadata = {
  title: "Component browser",
  description: "An isolated browser for the Lama Lama component inventory and captured source families.",
  robots: { index: false, follow: false },
};

export default function ComponentBrowserLayout({ children }: { children: React.ReactNode }) {
  return <div className="component-browser-route">{children}</div>;
}
