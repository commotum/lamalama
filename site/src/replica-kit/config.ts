import type {
  ReplicaKitConfig,
  ReplicaKitConfigInput,
  ReplicaKitRoutes,
} from "./types";

const englishRoutes: ReplicaKitRoutes = {
  home: "/",
  work: "/work/",
  about: "/about-us/",
  contact: "/contact/",
  services: "/services/",
  cases: "/cases/",
};

const dutchRoutes: ReplicaKitRoutes = {
  home: "/nl/",
  work: "/nl/werk/",
  about: "/nl/over-ons/",
  contact: "/nl/contact/",
  services: "/nl/services/",
  cases: "/nl/cases/",
};

export const lamaReplicaConfig: ReplicaKitConfig = {
  assets: {
    baseUrl: "/",
    sourcePagesDirectory: "/source-pages/",
    showreel: "/Showreel.mp4",
    homeHero: "/home-hero.mp4",
    contactPortrait: "/media/lars.jpg",
  },
  calendarUrl: "https://cal.com/lamalama/introduction",
  timeZone: "Europe/Amsterdam",
  locale: "en",
  routes: {
    en: englishRoutes,
    nl: dutchRoutes,
  },
  navigation: {
    en: [
      { label: "Work", href: englishRoutes.work },
      { label: "What we do", href: englishRoutes.services },
      { label: "About us", href: englishRoutes.about },
      { label: "Careers", href: "https://lamalama.homerun.co/", external: true },
      { label: "Contact", href: englishRoutes.contact },
    ],
    nl: [
      { label: "Werk", href: dutchRoutes.work },
      { label: "Wat wij doen", href: dutchRoutes.services },
      { label: "Over ons", href: dutchRoutes.about },
      { label: "Vacatures", href: "https://lamalama.homerun.co/", external: true },
      { label: "Contact", href: dutchRoutes.contact },
    ],
  },
  socialLinks: [
    { label: "Instagram", href: "https://instagram.com/lamalamaNL" },
    { label: "LinkedIn", href: "https://www.linkedin.com/company/lama-lama/" },
  ],
  contact: {
    phone: "+31 20 622 0440",
    phoneHref: "tel:+31206220440",
  },
};

export function mergeReplicaKitConfig(
  input: ReplicaKitConfigInput = {},
  base: ReplicaKitConfig = lamaReplicaConfig,
): ReplicaKitConfig {
  return {
    ...base,
    ...input,
    assets: { ...base.assets, ...input.assets },
    routes: {
      en: { ...base.routes.en, ...input.routes?.en },
      nl: { ...base.routes.nl, ...input.routes?.nl },
    },
    navigation: {
      en: input.navigation?.en ?? base.navigation.en,
      nl: input.navigation?.nl ?? base.navigation.nl,
    },
    contact: { ...base.contact, ...input.contact },
  };
}

const HAS_SCHEME = /^[a-z][a-z\d+.-]*:/i;

export function resolveAssetUrl(path: string, baseUrl = lamaReplicaConfig.assets.baseUrl): string {
  if (!path || path.startsWith("#") || path.startsWith("//") || HAS_SCHEME.test(path)) return path;

  const cleanPath = path.replace(/^\/+/, "");
  if (HAS_SCHEME.test(baseUrl)) {
    const normalizedBase = baseUrl.endsWith("/") ? baseUrl : `${baseUrl}/`;
    return new URL(cleanPath, normalizedBase).toString();
  }

  const cleanBase = baseUrl === "/" ? "" : baseUrl.replace(/^\/+|\/+$/g, "");
  return `/${[cleanBase, cleanPath].filter(Boolean).join("/")}`;
}

export function createAssetResolver(config: Pick<ReplicaKitConfig, "assets">) {
  return (path: string) => resolveAssetUrl(path, config.assets.baseUrl);
}

export function sourcePageKey(route: string) {
  const normalized = route.replace(/^\/+|\/+$/g, "");
  return normalized ? normalized.replaceAll("/", "--") : "home";
}

export function resolveSourcePageUrl(route: string, config: ReplicaKitConfig = lamaReplicaConfig) {
  const directory = config.assets.sourcePagesDirectory.replace(/\/+$/, "");
  return resolveAssetUrl(`${directory}/${sourcePageKey(route)}.html`, config.assets.baseUrl);
}
