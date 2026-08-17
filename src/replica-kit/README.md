# Lama Lama replica kit

This directory is an additive portability boundary for the exact captured Lama Lama markup. It does not replace or modify the route renderer in `src/components/source-page.tsx`.

## What is portable today

- `ReplicaKitProvider` supplies typed routes, navigation, social/contact values, asset locations, locale, timezone, and calendar configuration. `lamaReplicaConfig` preserves the clone's current values.
- `resolveAssetUrl`, `createAssetResolver`, and `resolveSourcePageUrl` remove the assumption that media and page fragments live at the host root.
- `SourceFragment` mounts trusted captured HTML and enhances only nodes below its own ref. It reports overlay, header, bottom-rail, calendar, and ready events through typed callbacks instead of global document events.
- `CaseItemBlockFragment` includes the source desktop expand/collapse transition, media FLIP, independent multi-open state, hover/keyboard controls, free horizontal slider, and the permanently expanded mobile layout. No page-level controller is required.
- `catalog.generated.tsx` exports one named wrapper for every distinct rendered `data-component` family. `sourceComponentWrappers` supports data-driven lookup.
- `extractSourceComponentMarkup` can extract an exact family instance from a captured page without changing its DOM or class signature.

Only pass trusted, build-time HTML to `SourceFragment`; it intentionally uses `dangerouslySetInnerHTML` to retain the exact source DOM.

```tsx
import {
  CaseItemBlockFragment,
  ReplicaKitProvider,
  extractSourceComponentMarkup,
} from "@/src/replica-kit";

const [caseItemHtml] = extractSourceComponentMarkup(pageHtml, "blocks/case_item");

<ReplicaKitProvider config={{ assets: { baseUrl: "/my-project/" } }}>
  <CaseItemBlockFragment
    html={caseItemHtml}
    onOpenOverlay={(overlay) => openOverlay(overlay)}
  />
</ReplicaKitProvider>;
```

Use `mode="page"` only for a complete captured `<main>`; it intentionally enables the fixed full-page rules used by the clone. The default `mode="block"` permits multiple fragment instances in one React tree.

## CSS and isolation requirement

Import `src/replica-kit/styles.css` to get the exact stylesheet order. This is deliberately opt-in: `app/source.css` is the original, unscoped Tailwind output and includes global preflight/reset selectors. Until that stylesheet has been mechanically scoped and re-verified at every reference viewport, use the kit in an isolated route, iframe, or host application that intentionally adopts those global styles. Importing it into an unrelated design system may alter host elements. Font and media files under `public/` must travel with the kit or be served from the configured `assets.baseUrl`.

The captured English work/case fragments keep their exact Lama Lama video masters and browser-native 720p MP4 URLs. `public/source-media/video-manifest.json` is the portable source map for all 80 unique videos; regenerate it with `npm run sync:video-manifest` after refreshing page fragments.

## Inventory crosswalk

The written inventory contains 204 semantic entries. The rendered pages expose 25 concrete `data-component` families; semantic entries are composed from, or are variants of, these runtime families rather than 204 unique DOM component names.

| Rendered family | Exported wrapper | Inventory coverage |
|---|---|---|
| `blocks/backdrop_theme` | `BackdropThemeBlockFragment` | G02, H01-H05, C03, S01-S09, P14 |
| `blocks/case_highlighted` | `CaseHighlightedBlockFragment` | H06-H20, C10-C12, S25-S27 |
| `blocks/case_item` | `CaseItemBlockFragment` | H09-H19, W04-W05, C11, S26, P07 |
| `blocks/contact_card` | `ContactCardBlockFragment` | G43-G47, H27, H35-H36, C13, S28, T02-T10 |
| `blocks/footer` | `FooterBlockFragment` | G47, H36, W06, C13, S28, T10 |
| `blocks/mobile_gallery_images` | `MobileGalleryImagesBlockFragment` | H17-H19, C09, P01-P03 |
| `blocks/process_item` | `ProcessItemBlockFragment` | S17-S23 |
| `blocks/stacking_cards` | `StackingCardsBlockFragment` | A09-A15, P07, P10 |
| `blocks/team_member_list` | `TeamMemberListBlockFragment` | A24-A28 |
| `blocks/testimonial_card` | `TestimonialCardBlockFragment` | S09-S11, P07 |
| `blocks/video/autoplay` | `VideoAutoplayBlockFragment` | G24-G29, H05, H19, H31, A04, P02 |
| `parts/buttons/button` | `ButtonsButtonPartFragment` | G10, G13-G14, G18, G20, G25, G28-G45, G49-G50, P09-P11 |
| `parts/img` | `ImgPartFragment` | H18, A26, C09, P01 |
| `parts/lang_switch` | `LangSwitchPartFragment` | G06-G08, G17, L01-L04 |
| `parts/mono_text_reveal` | `MonoTextRevealPartFragment` | G49, H02, H07, P08, P14 |
| `parts/text_reveal` | `TextRevealPartFragment` | H03-H04, H10, H16, S03, S06, S09-S11, S21, S23, P09 |
| `parts/webgl_image` | `WebglImagePartFragment` | H18, H33, A07, A26, C09, S07, S15, S26, P01 |
| `parts/webgl_video` | `WebglVideoPartFragment` | H05, H19, H31, A04, A26, C09, S07, P02 |
| `sections/awards` | `AwardsSectionFragment` | A16-A18 |
| `sections/contact` | `ContactSectionFragment` | T01-T17 |
| `sections/gallery` | `GallerySectionFragment` | H17-H19, A07, C09, P03-P04 |
| `sections/hero_extended` | `HeroExtendedSectionFragment` | H01-H05, S02-S08 |
| `sections/logos` | `LogosSectionFragment` | H28-H30, S14, A19-A20, P06 |
| `sections/services` | `ServicesSectionFragment` | H21-H26, S01-S34 |
| `sections/team` | `TeamSectionFragment` | A24-A28 |

Regenerate the catalog after updating captured pages:

```sh
node scripts/generate-replica-kit-catalog.mjs
```

## Standalone browser

The application exposes the portable boundary at `/library/`. It presents the complete 204-entry semantic inventory and all 25 exact runtime families as one-at-a-time, iframe-isolated specimens. Use the inventory view for human-friendly components and subcomponents; use Source families to select any captured English page and occurrence of an exact `data-component` wrapper.
