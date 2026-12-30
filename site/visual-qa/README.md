# Visual QA

## Sections viewer

The [style guide](../src/component-browser/sections/STYLE_GUIDE.md) defines what earns a type and how instances are named. Use the [component reference](../src/component-browser/sections/REFERENCE.md) for current names and the [browser checks](../README.md#check-the-playground) for the running build.

[Selected Work review](selected-work.md) compares Home, Work, Services and Cases with the [Sections style guide](../src/component-browser/sections/STYLE_GUIDE.md). It covers project rows on desktop and phone.

## Explorer review

[Review the findings](explorer-review.md) or [compare the screenshots](explorer-review.html). The interactive review opens offline. Use the browser checks in the [explorer guide](../README.md#check-the-playground) to retest the gallery and tree.

To share this dated review with a private build, copy `explorer-review.html` and `explorer-review.md` into the staging directory’s `public/library/` before building. Vinext records the available paths during the build. The browser opens the comparison at `/library/explorer-review.html`. The screenshots are embedded and add no weight to the gallery.

## Interaction gate

The interaction runner compares the production homepage and local replica at the
required `1440x900` and `390x844` viewports. It captures the closed menu, open
menu, expanded Services menu, project brief step one, visible showreel controls,
and all ten pitchdeck slides. Every state gets a production screenshot, local
screenshot, Pixelmatch diff, computed landmark geometry, and request-failure log.

Start the local site, then run:

```sh
npm run qa:interactions
```

Useful focused runs:

```sh
npm run qa:interactions -- --state 'menu|services|brief'
npm run qa:interactions -- --state '^pitch-' --viewport mobile
npm run qa:interactions -- --local-base http://localhost:3002/
```

The default geometry tolerance is 2px. A missing landmark or larger geometry
delta exits non-zero. Use `--max-geometry-delta 1` to tighten it, or
`--allow-fail` while deliberately collecting an in-progress diagnostic. Pixel
mismatch remains informational because `/Showreel.mp4` is an approved substitute
for production media and the live source frame is not deterministic.

Generated files live under `visual-qa/artifacts/interactions/`, which is ignored
by Git and excluded from publishing. The reusable capture contract and latest
human-reviewed findings are recorded in `visual-qa/interaction-audit.md`.

The primary QA command is the top/middle/bottom viewport matrix described below.
It avoids treating the production site's fixed internal scroller as a normal long
document.

## Full-page diagnostic

The harness captures the public Lama Lama page and the local implementation with
the same browser, viewport, device scale, color scheme, and motion preference. It
waits for the visible loader to finish, loads lazy media by scrolling the complete
page, waits for fonts and images, pauses videos at one second for repeatable frames,
returns to the top, and then takes full-page screenshots. It does not hide page
content, sticky controls, or overlays.

The production site uses a fixed Lenis scroll container, so the harness detects
that container, scrolls it to activate lazy media and entrance states, and captures
its complete `.js-scroll-content` element. Ordinary pages use Chrome's document
full-page bounds. Tall pages are captured in 6,000-pixel tiles and stitched into a
single PNG to avoid Chrome's maximum-surface limit.

## Run

Start the local site on port 3000, then run the optional flattened-page diagnostic:

```sh
npm run qa:visual:full -- --route / --name home
```

Optional flags:

- `--reference-base https://lamalama.com/`
- `--local-base http://localhost:3000/`
- `--settle-ms 1500`
- `--chrome /usr/bin/google-chrome`
- `--out visual-qa/artifacts/home`

The default run captures desktop `1440x900` and mobile `390x844`. Each viewport
directory contains `reference.png`, `local.png`, `diff.png`, and `metrics.json`.
The route directory also contains `summary.json`.

Metrics include full-canvas Pixelmatch mismatch percentage, overlap-only mismatch
percentage, normalized overlap RGB mean absolute error, source dimensions, and the
page-height delta. Pixelmatch uses a `0.1` threshold and excludes detected
anti-alias-only changes.

## Route matrix

For iterative literal-reproduction work, viewport captures are more useful than a
single flattened image. The matrix runner compares the top, middle, and bottom
rendered viewport states at `1219x998`, `1440x900`, and `390x844`. It understands
the source site's fixed `.ll-scroller` and scrolls that element; normal pages use
the document scroller. Lazy media is activated first, videos are paused at one
second, and browser animations are settled or paused before capture.

Run just the homepage across the full viewport matrix:

```sh
npm run qa:visual -- --route home
```

Run all 90 public English/Dutch routes in `visual-qa/routes.json`:

```sh
npm run qa:visual:matrix -- --manifest visual-qa/routes.json
```

The runner is deliberately sequential so live video/loading state is not distorted
by concurrent tabs. A full 90-route, three-viewport pass can take several hours;
use route or viewport filters during iteration.

Useful focused runs:

```sh
npm run qa:visual:matrix -- --match '^service-' --viewport desktop-1219x998
npm run qa:visual:matrix -- --match '^case-' --limit 3
```

The matrix is written to `visual-qa/artifacts/matrix/<route>/<viewport>/<position>/`.
Each position contains `reference.png`, `local.png`, `diff.png`, and `metrics.json`.
Route-level and batch-level `summary.json` files make regressions script-readable.
