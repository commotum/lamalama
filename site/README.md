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

## Home backdrops

The two Home gradients are small transparent strips. Scrolling moves them across the fixed videos. Run `node scripts/backdrop-gradients.mjs` after changing the contours or the charcoal background. Run `node scripts/home-layout-qa.mjs` against the running site to check edge positions and playback in both languages.

Services plays a silent monochrome version of the showreel. To update it after replacing the original, run the following command from this directory.

```bash
ffmpeg -i public/Showreel.mp4 -an -sn -vf 'scale=480:-2:flags=area,hue=s=0' -c:v libx264 -preset slow -crf 32 -pix_fmt yuv420p -movflags +faststart -map_metadata -1 public/services-mono.mp4
```

## Structure

- `app/` — English and Dutch route templates, metadata, and global CSS.
- [React components](src/components/index.ts) — public exports use the same words as the Gallery, in PascalCase. For instance, Text Area has the export `TextArea` and renders a native `<textarea>`.
- [Style guide](src/component-browser/sections/STYLE_GUIDE.md) — how to distinguish an element, component, style, state and local part.
- `src/components/source-page.tsx` — loads the page captures and coordinates scrolling, media and interaction.
- `src/components/service-page.tsx` — one data-driven service-page template for all four services.
- `src/components/site-shell.tsx` — loader, sticky controls, navigation, pitch deck, showreel, and five-step project brief.
- `src/components/templates.tsx` — composable page templates.
- `src/component-browser/` — design system gallery, interactive previews, foundation measurements and catalog bindings.
- `app/library/` — explorer routes and scoped styles. The public pages keep their own shell.
- `src/replica-kit/` — portable wrappers and enhancement code for captured `data-component` fragments.
- `src/data/site.ts` — typed content and route data.
- `src/data/archive-projects.json` — audited 37-project archive inventory.
- `public/media/` — localized reference artwork used by the clone.

Import each reusable type by its React name. The same public components render the site, the live editor and the section previews. For instance, [Text Area](http://localhost:3000/library/?part=Text+Area) renders a native multiline control inside [Field](http://localhost:3000/library/?component=field).

```tsx
import { Field, TextArea } from "@/src/components";

export function Message() {
  return (
    <Field label="What should we know?">
      <TextArea name="message" rows={4} />
    </Field>
  );
}
```

## Routes

The clone includes the English and Dutch core pages, four service routes per locale, all 37 English case-study slugs, their Dutch counterparts, and `/library/`. The legacy `/nl/diensten/:slug` path redirects to the canonical `/nl/services/:slug` route.

## Component library

Run `npm run dev` and open the [Playground](http://localhost:3000/library/). It opens on the full Gallery. The first three sidebar links are **Site**, **Gallery** and **[Sections Viewer](http://localhost:3000/library/sections/)**. Use **Gallery** to return from any editor or the Sections Viewer. Use **Inspect** in the Sections viewer to open the current section in the Playground. Press `/`, `Ctrl+K` or `⌘K` to search.

- **[Site](http://localhost:3000/library/?view=hierarchy)** opens each page and section as an expandable tree. Components, elements and local parts appear in context. Try **Home → Landing → Global Header → Contact (Mini Card) → Lars (Image)**. The breadcrumbs take you back up the same path.
- **Responsive** fits a whole desktop page into the available preview at a minimum internal width of 1440 px. Phone windows keep their native layout. **Fluid** uses the panel’s actual dimensions. Use Mobile, Tablet, Laptop, Desktop or Wide to check a specific viewport.
- Use **Pages** for a whole page or **Sections** for a single region. Choose Desktop or Mobile, then pick a state where available. In **Anatomy**, hover or focus a name to spotlight it, click the name to operate or pin it, use **+** to reveal children and follow the arrow to edit a part.
- **[Elements](http://localhost:3000/library/?category=Elements)** contains Text, Image, Video and Icon. **[Components](http://localhost:3000/library/?category=Components)** groups reusable designs by family. Track, Fill, Thumb and other local parts stay in the tree. **Site hierarchy** shows where it appears. The [Sections viewer](http://localhost:3000/library/sections/) shares the same names and live controls.
- See the [component reference](src/component-browser/sections/REFERENCE.md) for guidance on when to use each type, its appearance, behavior, content and shadcn/ui comparison. The [style guide](src/component-browser/sections/STYLE_GUIDE.md) explains how to classify a part. Search by family, such as **Media**, or by type.
- Open [Showreel](http://localhost:3000/library/?view=hierarchy&section=G4) and expand **Playback**. The **Video Player** owns the film, playback controls and close action. The **Video** element is the clip. Under Seek (Slider), select Track or Fill to inspect it in place.
- **[Gallery](http://localhost:3000/library/?view=gallery)** shows live examples. Interact with a preview directly or select its caption to open the editor.

### Compare styles and inspect instances

1. Open [Button](http://localhost:3000/library/?component=button) or [Link](http://localhost:3000/library/?component=link). Choose a **Style** or use **Compare styles** to try treatments side by side. A compact filter, a wide filled button and a wide outlined button have different styles. Changing a label or hover state keeps the same style.
2. Open **Instances** to select a particular use of a style. For example, **Next** and **Submit** both use the wide filled treatment. **In context** shows the surrounding layout. **Anatomy** opens children and **Used in** links to parents.
3. Use **Controls** to edit the preview, **Details** to inspect dimensions and CSS, and **Actions** to see recent interactions. Parts without a dedicated editor use their live section with zoom, opacity and content controls where available.
4. **Reset** restores the example. **Copy link** shares the selected view. Use sample data for edited form fields. The viewer keeps form submissions local and simulates the camera.

The [Field editor](http://localhost:3000/library/?component=field) offers single-line and multiline responses. Open the [Project Brief](http://localhost:3000/library/?view=hierarchy&section=G2&state=brief) to inspect the label and control within each field. The same Multi-step Form owns its confirmation state.

The [List editor](http://localhost:3000/library/?component=list) has two styles. **Plain** shows the phrases in a process step. **[Titled](http://localhost:3000/library/?component=list&example=service-capability-list)** adds a label, as in Branding. Both use Text for every entry. On phones, a Card encloses the titled list.

The [Card editor](http://localhost:3000/library/?component=card) has one outlined style. Open **Instances** to switch between Branding, Digital, Marketing and Testimonial. Each has its own children in **Anatomy**.

The [Mini Card editor](http://localhost:3000/library/?component=mini-card) includes three action styles and a disclosure. **Floating** opens Contact from the header. **Inline** displays a telephone link. **Slide** selects a pitchdeck slide. **Disclosure** opens and closes an item in the Sticky Stack. The [style guide](src/component-browser/sections/STYLE_GUIDE.md) explains how to name groups, components and their sub-components.

### Inspect foundations

[Colors](http://localhost:3000/library/?view=colors) includes swatches, theme aliases and contrast checks. [Typography](http://localhost:3000/library/?view=typography) pairs a live type tester with the 26 captured text styles. Spacing, grid and icon pages show the responsive scales, column presets and pixel artwork. [Design tokens](http://localhost:3000/library/?view=tokens) exposes 74 values, with filtering, CSS copy and JSON export. Measurements reflect the current viewport and selected theme.

### Maintain the catalog

The [public exports](src/components/index.ts) and [reference](src/component-browser/kitchen/reference.ts) have one entry per reusable type. Use the React example for an import or the Source example to reproduce the original capture. Original page identifiers are preserved in the capture files. They identify document fragments, including the same component in different places.

- Give each React root a `data-ui` value equal to its Gallery name. Use [page-markup.tsx](src/components/page-markup.tsx) to bind archived content to the component while keeping its native elements, responsive branches and motion hooks. The shell and form components also render directly from JSX.
- Keep section templates and local parts out of the public exports. Test an import with the same children shown in the [Playground](http://localhost:3000/library/). The [component checks](scripts/components-qa.mjs) visit live routes, overlays and form states to ensure every public type mounts.

- [Inventory](http://localhost:3000/library/?view=inventory) and [Source families](http://localhost:3000/library/?view=source) use named specimen keys. Inventory uses the current type and level for each example. Reusable types share their content and behavior notes with the editors. The workbook supplies the original source records and capture locations. Run `npm run sync:component-browser` when the source inventory changes.
- [Stories](src/component-browser/stories.ts) group editable examples. The [style catalog](src/component-browser/kitchen/styles.ts) assigns one representative per treatment and lists the other instances. The [binding map](src/component-browser/kitchen/bindings.ts) connects live section paths to those editors.
- After changing a section’s parts, layout or supported states, run `LOCAL_BASE_URL=http://127.0.0.1:3000 npm run sync:library` against a running build. This updates [the hierarchy](src/component-browser/kitchen/parts.generated.json) and the reference. Edit [the type definitions](src/component-browser/kitchen/reference.ts) to change the description or family. Run `node scripts/library-reference.mjs` to refresh the documentation alone. Previews render the site directly.

### Check the Playground

Run `npm test` and `npm run lint` from the site directory. The tests rebuild the reference in memory and fail if its checked-in text differs. For browser checks, serve the resulting build with `npm run start` and run these commands in another terminal. Set `CHROME_PATH` if Chrome is outside `/usr/bin/google-chrome`.

```bash
export LOCAL_BASE_URL=http://127.0.0.1:3000
node scripts/components-qa.mjs
node scripts/home-layout-qa.mjs
node scripts/layout-qa.mjs --all
node scripts/library-parts.mjs --check
npm run qa:library -- --all
node scripts/sections-qa.mjs --smoke
npm run qa:design-system -- --base="$LOCAL_BASE_URL"
npm run qa:component-browser -- --base="$LOCAL_BASE_URL" --total-timeout=520000
```

Omit `--smoke` to inspect the full section index. Add `--all` to the design system check for every example.

## Adapting it for another project

1. Replace the records in `src/data/site.ts` and `src/data/archive-projects.json`.
2. Swap the media in `public/media/` while keeping paths stable, or update the data paths.
3. Review the captured tokens in `app/source.css` and the responsive overrides in `app/replica-page.css`. Verify changes on the foundations pages and the public routes.
4. Compose new sections from the public components in `src/components/index.ts`. Route templates live in `src/components/templates.tsx` and `src/components/service-page.tsx`.

The brief form is an interaction-complete front-end demo and intentionally does not send data. Connect its final submit branch to your own endpoint before production use. The Contact camera uses a local video in the replica.

## Asset note

The repository contains reference imagery and Suisse font files supplied with the source capture. Confirm that you have redistribution rights before reusing or publishing those assets in another project. Sometype Mono is included under its OFL terms.
