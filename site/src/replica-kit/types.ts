import type { ReactNode } from "react";

export type ReplicaLocale = "en" | "nl";
export type ReplicaTheme = "dark" | "light";
export type ReplicaOverlay = "brief" | "pitchdeck" | "reel";
export type ReplicaHeaderIcon = "logo" | "stars" | "star" | "smile" | "checker" | "heart";

export type ReplicaHeaderChrome = {
  label: string;
  icon: ReplicaHeaderIcon;
  theme: ReplicaTheme;
};

export type ReplicaNavigationItem = {
  label: string;
  href: string;
  external?: boolean;
};

export type ReplicaSocialLink = {
  label: string;
  href: string;
};

export type ReplicaKitAssets = {
  baseUrl: string;
  sourcePagesDirectory: string;
  showreel: string;
  homeHero: string;
  contactPortrait: string;
};

export type ReplicaKitRoutes = {
  home: string;
  work: string;
  about: string;
  contact: string;
  services: string;
  cases: string;
};

export type ReplicaKitConfig = {
  assets: ReplicaKitAssets;
  calendarUrl: string;
  timeZone: string;
  locale: ReplicaLocale;
  routes: Record<ReplicaLocale, ReplicaKitRoutes>;
  navigation: Record<ReplicaLocale, readonly ReplicaNavigationItem[]>;
  socialLinks: readonly ReplicaSocialLink[];
  contact: {
    phone: string;
    phoneHref: string;
  };
};

export type ReplicaKitConfigInput = Omit<Partial<ReplicaKitConfig>, "assets" | "routes" | "navigation" | "contact"> & {
  assets?: Partial<ReplicaKitAssets>;
  routes?: Partial<Record<ReplicaLocale, Partial<ReplicaKitRoutes>>>;
  navigation?: Partial<Record<ReplicaLocale, readonly ReplicaNavigationItem[]>>;
  contact?: Partial<ReplicaKitConfig["contact"]>;
};

export type ReplicaFragmentCallbacks = {
  onReady?: (root: HTMLElement) => void;
  onOpenOverlay?: (overlay: ReplicaOverlay) => void;
  onHeaderChrome?: (chrome: ReplicaHeaderChrome) => void;
  onBottomRailChange?: (visible: boolean) => void;
  onCalendarRequest?: (url: string) => void;
};

export type ReplicaKitProviderProps = {
  children: ReactNode;
  config?: ReplicaKitConfigInput;
};
