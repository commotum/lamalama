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
- `src/data/site.ts` — typed content and route data.
- `src/data/archive-projects.json` — audited 37-project archive inventory.
- `public/media/` — localized reference artwork used by the clone.

Import reusable pieces from the barrel:

```tsx
import { ProjectCard, ServicePageTemplate, Tags } from "@/src/components";
```

## Routes

The clone includes the English and Dutch core pages, four service routes per locale, all 37 English case-study slugs, their Dutch counterparts, and `/library/`. The legacy `/nl/diensten/:slug` path redirects to the canonical `/nl/services/:slug` route.

## Adapting it for another project

1. Replace the records in `src/data/site.ts` and `src/data/archive-projects.json`.
2. Swap the media in `public/media/` while keeping paths stable, or update the data paths.
3. Adjust design tokens and the 6/12-column responsive grid at the top of `app/globals.css`.
4. Compose existing sections in `src/components/templates.tsx`, or import them directly from `src/components/index.ts`.

The brief form is an interaction-complete front-end demo and intentionally does not send data. Connect its final submit branch to your own endpoint before production use. The camera module requires user permission and a secure origin in production.

## Asset note

The repository contains reference imagery and Suisse font files supplied with the source capture. Confirm that you have redistribution rights before reusing or publishing those assets in another project. Sometype Mono is included under its OFL terms.
