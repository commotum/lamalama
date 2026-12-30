# Homepage interaction audit

This is the reusable publish gate for Lama Lama's global homepage interactions.
Run `npm run qa:interactions` against a local build before publishing. The runner
must complete all 30 source/local state pairs: 15 states at `1440x900` and
`390x844`.

## Required states

- menu closed, menu open, and Services expanded;
- project brief step one;
- showreel overlay with controls visible;
- pitchdeck slides 1–10, including the auto-collapsed navigation rail on the
  welcome slide and the open thumbnail rail after an explicit slide selection.

## Comparison contract

- Production and local use the same Chrome binary, viewport, device scale,
  color-scheme preference, and motion preference.
- Fonts are awaited, visible media is paused at one second, and transitions are
  paused after each interaction settles.
- Geometry is the automated pass/fail result. The default tolerance is 2px.
- Pixel mismatch is diagnostic. It is not a pass/fail threshold because the
  approved local `/Showreel.mp4` placeholder differs from production video and
  production's live HLS frame is not deterministic in headless Chrome.
- Generated source/local/diff PNGs and JSON/Markdown summaries stay beneath
  `visual-qa/artifacts/`, already excluded by `.gitignore`.

## Last measured global deltas before the final gate

The August 15, 2026 audit found and corrected the navigation panel's 3px bottom
inset, the expanded Services `...` state, desktop sticky-card stacking, transparent
overlay chrome, desktop pitchdeck rail width, the 390px collapsed pitchdeck bars,
and the showreel control/progress geometry. Slide-specific content and media
composition findings remain visible in the generated per-slide report and should
be cleared before release.
