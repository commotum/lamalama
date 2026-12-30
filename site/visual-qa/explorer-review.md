# Lama Lama explorer review

22 December 2026 · [Open the offline visual comparison](explorer-review.html)

The measurements and screenshots record the build on that date. For the current examples, use the [Playground](http://localhost:3000/library/) and [component reference](../src/component-browser/sections/REFERENCE.md).

**The main problem was what fit on the screen.** Five primitives filled the first view, and the Project row used less than half its natural scale on desktop. After the changes you can see nine complete examples on both a 1440 × 900 desktop and a 390 × 844 phone. A row now opens in the Work index, and the index opens in the full Work page.

## Findings by importance

| Priority | What the review found | What changed |
| --- | --- | --- |
| High | The first reusable controls were below the fold. Oversized primitive covers took more space than their content needed. | Five compact primitives share a desktop row. Components use a four-column layout at 1440px. Compositions, sections and pages get more space. |
| High | A fixed desktop frame shrank the Project row to 45% on desktop and 24% on a phone. The first example came from a service page. | The first row comes from Work. It opens collapsed on desktop and displays its media on phones. Fitted previews now use 77% and 100% respectively. |
| High | A shared component could open the wrong placement. A footer jump could detach the filters and site info bar. Top could leave the viewport at the footer. | The tree keeps the selected page and layout. The preview retains the same scroll container through jumps. The browser test filters the list after a round trip. |
| High | The Work page prepared every video and spent over ten seconds recalculating styles. | The page loads media near the viewport. The gallery uses static covers. Hidden menu and camera players wait for interaction. |
| High | On a phone only the first service card was reachable. A 320px viewport clipped several names and the shared footer heading. | The Services row now scrolls independently to its third card. Each card has a service label, a list of capabilities and a detail link. Long headings fit the mobile grid and return to the authored size on wider screens. |
| Medium | Desktop and mobile placed the same controls in different groups. The light Contact preview could have pale text against a pale background. | Switch between Desktop and Mobile in the tree. The preview applies the selected theme before it measures its fixed controls. |
| Medium | The desktop Culture gallery kept all seven photos outside the canvas. The mobile strip overflowed the surrounding page. | The desktop strip moves with vertical scrolling. The phone strip scrolls horizontally within its own bounds. Both have a progress indicator. |
| Medium | The expanded menu was 6.4px too tall. The pitchdeck test queried a retired close-button class. | Removed the extra baseline space and measured the visible button. The geometry tolerance remains 2px. |
| Medium | Browser zoom was locked. Some breadcrumbs had low contrast, sticky headings obscured links, and the inventory used an invalid ARIA role. | Restored browser zoom, corrected text contrast and roles, and kept whole links below sticky headings. |

## Measured proportions

The gallery figures use the top of the first item in Components and count complete examples visible without scrolling. Frame scale describes how a specimen fits inside the explorer. It does not resize the underlying design tokens.

| Viewport | First component before → after | Complete examples before → after |
| --- | ---: | ---: |
| 320 × 660 | 1,552 → 529px | 1 → 7 |
| 390 × 844 | 1,718 → 534px | 2 → 9 |
| 1440 × 900 | 1,033 → 521px | 3 → 9 |
| 1792 × 938 | 1,225 → 587px | 3 → 9 |

At 1440px the closed row's canvas is 770 × 253px, the index is 770 × 452px and the full page is 770 × 497px. The smallest examples render at actual size. These heights leave the relevant controls and Anatomy near the preview.

### Work page

The marked screenshot supplied the 1792 × 938 CSS viewport and the regions to inspect. The measurements below come from the full, unscaled replica and the [public Work page](https://lamalama.com/work/). The marked image is excluded from the report.

| Landmark at the footer | Position from top left | Size |
| --- | ---: | ---: |
| Floating menu | 623.5, 19.9 | 545.1 × 62.2 |
| Navigation contact card | 1573.0, 19.9 | 199.1 × 62.2 |
| Direct contact group | 49.8, 340.9 | 687.8 × 398.3 |
| Telephone contact card | 49.8, 559.9 | 210.7 × 62.2 |
| Project enquiry group | 881.0, 340.9 | 544.2 × 398.3 |
| Floating filter bar | 570.8, 786.2 | 650.3 × 62.2 |
| Site info bar, inner rule and content | 49.8, 865.8 | 1692.5 × 42.3 |

I compared visible bounding rectangles at the top and bottom. Across 68 observations the largest difference in position or size was 0.30px at 1792 × 938, 0.00px at 1440 × 900 and 0.03px at 390 × 844. The measurements include the header, hero, filter container, contact actions and site info bar. They exclude changing labels, animated count digits and unmatched projects.

The capture has 37 projects. The reference had 42 at review time. I kept the local list and derived totals from its filters. Matching by project name, all 37 shared rows were within 0.2px in height at desktop and phone sizes. The public page can change its first project and category labels independently.

## How to read the current hierarchy

- **Gallery** starts with Elements, followed by Components, Sections and Pages. Components are grouped by family. [Image](http://localhost:3000/library/?component=image) includes portraits and client artwork.
- **Site** follows placements by page and section. The phone version of Home → Services wraps a titled [List](http://localhost:3000/library/?component=list&example=service-capability-list) and its destination in a Card. Desktop keeps the list.
- **Anatomy** uses **Instance (Component)**. In [Work Index](http://localhost:3000/library/?view=hierarchy&section=W2), expand **Floating (Filter Bar) → Branding (Button) → Branding (Text)**.
- **Used in** opens the immediate parent. **Site hierarchy** shows the other placements. Compare **Contact (Mini Card)** in Global Header with **Telephone (Mini Card)** in **Direct Contact (Callout)**.

## Verification and limits

| Check | Result |
| --- | --- |
| Gallery and inventory | 84 stories, 296 examples, 204 source inventory records, 25 source families. All examples passed in both themes on desktop. |
| Immediate parents | 248 applicable examples checked on each layout. All 250 non-page examples checked in the phone workspace. The other two are top-level layout examples. |
| Page structure | 46 English pages across six templates. 297 desktop and 292 mobile page-to-section links opened visible targets. 57 section jumps passed across both layouts. |
| Responsive fit | 14 gallery sizes between 320 and 3072px. No missing covers, clipped names or horizontal overflow. A separate 183-width sweep checked filter and layout control collisions. |
| Phone pages | All 46 page previews fit at 320px and 390px. The YoungCapital NEXT page went from 72px of overflow to zero at 320px. The last service card was reachable at 320, 390, 740 and 999px. |
| Foundations | Compared 26 type samples, 17 spacing values and the grid at 12 widths. Type labels matched rendered values. The largest grid rounding difference was under 0.02px. |
| Interaction geometry | 30 of 30 desktop and phone states passed against the [public homepage](https://lamalama.com/). The largest measured delta was 0.1px. |
| Accessibility | Automated checks covered the explorer, navigation and foundations. In preview frames the scan covered contrast, button and link names, alternative text and allowed ARIA attributes. Manual assistive technology testing remains open. |
| Performance | Full Work preview readiness fell from 11.50–11.77s in two baseline runs to 1.06–1.53s in four subsequent runs. Initial project clip requests fell from 80 to 7. These are local Chromium samples at 1440 × 900 with remote video blocked. Network performance can vary. |
| Engineering | The production build, all 12 test files, lint and frontend type check passed. Plain repository-wide TypeScript still lacks the Cloudflare declarations for `cloudflare:workers`, `Fetcher` and `D1Database`. A separate worker check passed with generated runtime types and an optional DB binding. |

**Visual limits.** Geometry passes do not establish pixel identity. The 30 state pairs had 0.48–55.43% raw pixel mismatch. The [homepage](https://lamalama.com/) contains moving and substitute media, a loader, rotating words and marquees. I rechecked both closed-menu views after the loader cleared. The [About gallery](https://lamalama.com/about-us/) and [Contact page](https://lamalama.com/contact/) approximate the live dotted WebGL treatment. The camera action is a simulation that never requests device access. Missing video playback uses corresponding local posters. The tests used Chrome and emulated phone viewports. Physical devices and other browser engines remain unverified.

## Recheck locally

Use the release build in a separate directory if a running service is serving the current `dist`. With a local server on port 3000, run the following from the site directory.

```sh
npm run lint
npm run qa:design-system -- --all --dark
npm run qa:design-system -- --all
npm run qa:component-browser
npm run qa:interactions -- --local-base=http://127.0.0.1:3000 --settle-ms=1600
```

The interaction command requires access to the public reference. The counts above include the additional viewport, source-file, timing and accessibility checks from this review.
