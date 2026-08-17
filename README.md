# Lama Lama reusable site system

A component-first React reconstruction of the public Lama Lama website. The implementation uses vinext/React, keeps page data separate from presentation, and includes a `/library/` route for reviewing reusable building blocks.

## Run it

```bash
npm install
npm run dev
npm run build
npm run lint
```

Node.js 22.13 or newer is required.

## Structure

- `app/` — English and Dutch route templates, metadata, and global CSS.
- `src/components/primitives.tsx` — container, media, tags, labels, links, marquee, and contact primitives.
- `src/components/sections.tsx` — reusable homepage/about/contact sections.
- `src/components/work.tsx` and `work-archive.tsx` — project cards, galleries, related work, and filterable archive.
- `src/components/service-page.tsx` — one data-driven service-page template for all four services.
- `src/components/site-shell.tsx` — loader, sticky controls, navigation, pitch deck, showreel, and five-step project brief.
- `src/components/dna-camera.tsx` — camera permission and grid-effect state machine.
- `src/components/templates.tsx` — composable page templates.
- `src/component-browser/` — the standalone 204-item semantic catalog, 25 exact source-family index, explicit preview bindings, and isolated specimen renderer.
- `src/replica-kit/` — portable wrappers and enhancement code for captured `data-component` fragments.
- `src/data/site.ts` — typed content and route data.
- `src/data/archive-projects.json` — audited 37-project archive inventory.
- `public/media/` — localized reference artwork used by the clone.

Import reusable pieces from the barrel:

```tsx
import { ProjectCard, ServicePageTemplate, Tags } from "@/src/components";
```

## Routes

The clone includes the English and Dutch core pages, four service routes per locale, all 37 English case-study slugs, their Dutch counterparts, and `/library/`. The legacy `/nl/diensten/:slug` path redirects to the canonical `/nl/services/:slug` route.

## Component browser

Open `/library/` to inspect one reusable piece at a time without the public website shell. The inventory view includes all 204 curated components and subcomponents with the inventory workbook's full metadata. The source-family view exposes the 25 exact `data-component` boundaries found across 46 English captures, including every source page and occurrence.

Each specimen renders in its own iframe so fixed positioning, global source styles, and interactions cannot leak into the browser chrome. Search, category/level filters, durable deep links, dark/light canvases, captured variants, and Fit, mobile, tablet, desktop, and 3072×1920 viewport presets are included.

```bash
npm run sync:component-browser
npm run qa:component-browser -- --base=http://127.0.0.1:3000
```

The sync command reads the authoritative inventory files from the parent workspace and regenerates the committed browser manifest and bindings. The browser uses English fixtures only; the Dutch captures are not needed to cover the 25 runtime families.

## Adapting it for another project

1. Replace the records in `src/data/site.ts` and `src/data/archive-projects.json`.
2. Swap the media in `public/media/` while keeping paths stable, or update the data paths.
3. Adjust design tokens and the 6/12-column responsive grid at the top of `app/globals.css`.
4. Compose existing sections in `src/components/templates.tsx`, or import them directly from `src/components/index.ts`.

The brief form is an interaction-complete front-end demo and intentionally does not send data. Connect its final submit branch to your own endpoint before production use. The camera module requires user permission and a secure origin in production.

## Asset note

The repository contains reference imagery and Suisse font files supplied with the source capture. Confirm that you have redistribution rights before reusing or publishing those assets in another project. Sometype Mono is included under its OFL terms.
