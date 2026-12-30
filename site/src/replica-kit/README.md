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

## Source families

[Source families](http://localhost:3000/library/?view=source) lists the 25 rendered `data-component` families. Open a family to see its exported wrapper and the examples that use it.

Regenerate the catalog after updating captured pages:

```sh
node scripts/generate-replica-kit-catalog.mjs
```

## Standalone browser

Open `/library/` to edit live examples and compare states in isolated iframes. **Code & configuration** includes a React usage example for entries bound directly to a wrapper. The HTML embed preserves preview edits.

The full 204-entry inventory is available at `/library/?view=inventory`. Use `/library/?view=source` to browse the 25 rendered families by English page and occurrence. See the [explorer guide](../../README.md#component-library) for controls and checks.
