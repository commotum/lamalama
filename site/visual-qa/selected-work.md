# H2 Selected Work

**Review · 23 December 2026** · [Desktop](http://localhost:3000/library/sections/?section=H2) · [Phone](http://localhost:3000/library/sections/?section=H2&size=phone) · [Style guide](../src/component-browser/sections/STYLE_GUIDE.md)

**The project row is live.** In the desktop viewer, selecting a project name operates the same row as the preview. Use the index toggle to inspect its closed preview separately. On phone, the gallery stays open and the title links to the local case.

## Original review and fixes

| Action | Home page replica | Viewer before the fixes |
| --- | --- | --- |
| Hover Jack & AI on desktop | `( + )` becomes `( View + )`. | The same hover works in the preview. The index calls the mark **Expand (Plus Icon)**. |
| Click that row on desktop | The mark becomes `( − )`. A summary, two links and a horizontal gallery appear. | The row stays closed. Clicking its name in the index pins a spotlight. Expanding its branch reveals only the closed parts. |
| Tap the linked title on a phone | The title area links to `/cases/jack-and-ai/`. Its gallery is already visible. | The tap stays on H2. The index calls the mark **View (Plus Icon)**. |
| Follow **Work** | The sticky desktop link and the inline phone link both lead to `/work/`. | **Work (Link)** correctly opens W1. Its label is listed, but the fixed `( + )` is missing. |

The seven Home rows all have local case pages. Jack & AI, Gardeners, Prazeres United, Home and Ajax also have a website link. Moov and Neurons Lab have only **View Case**. Read the links from each row so the index preserves its actual wording.

## Current structure

Keep **Selected Work** as the section name. **Featured Work** is the text printed beside the introductory heading. **Section Header** groups **Headline (Text)** and **Featured Work (Text)** so they can be isolated together, just as Hero Statement can on Landing.

Use **Featured (Project List)** for **Projects**. Within each row, **Title (Text)** and **Categories** identify the title and the local group of Tags.

```text
H2 Selected Work
  Section Header
    Headline (Text)
    Featured Work (Text)
  Featured (Project List)
    Jack & AI (Project Row)
      Divider
      Title (Text)
      Categories
        Branding (Tag)
        Experience (Tag)
        Portfolio (Tag)
      Plus / Minus (Text)
      Preview (Media Gallery)
        01 (Video)
        02 (Video)
        03 (Image)
        …
        08 (Image)
    Moov (Project Row)
    Gardeners (Project Row)
    Neurons Lab (Project Row)
    Prazeres United (Project Row)
    Home (Project Row)
    Ajax (Project Row)
  Work (Link)
    Work (Text)
    Plus (Text)
```

This shows the first row expanded **in the index** while its desktop preview is closed. The row name, divider, individual tag names and Work link already fit the convention. A number on a media item gives its position in the mixed sequence. The first image in Jack & AI follows two videos, so it is **03 (Image)**.

### What changes in place

- **Desktop hover.** Show **View (Text)** beside **Plus / Minus (Text)** while the word is visible. The project row itself is the button. The plus is text inside it.
- **Desktop open.** Click the row in the preview or its name in the index to open it. Keep the title, categories and **Plus / Minus (Text)** in place. Reveal **Summary (Text)**, **View Case (Link)** and the optional website link. Each link contains its label and **Arrow (Icon)**. They are independent actions. The same media items move from **Preview (Media Gallery)** to **Expanded (Media Gallery)**. Closing reverses the change.
- **Phone.** Use **View Case (Link)** for the linked title area. Include the title, categories, **View (Text)** when present and the fixed **Plus (Text)**. Keep the swipeable **Media Gallery** visible. Omit the desktop disclosure, summary and separate desktop links. Include the closing **Divider** above the full-width Work link.
- **Navigation.** A local case link opens [C1 for the matching example](http://localhost:3000/library/sections/?section=C1&example=jack-and-ai) and preserves the preview size. Leave external websites inspectable and inactive. **Work (Link)** stays a single destination. Its fixed plus never signals expansion.

Keep the index’s branch toggle separate from the row action. Someone should be able to inspect a closed row’s thumbnail strip without opening the gallery.

## Spotlight corrections

| Target | Observed on Jack & AI | Current behavior |
| --- | --- | --- |
| Plus / Minus (Text) | The spotlight covers the single plus glyph. The parentheses fall outside it. | Isolate the complete visible mark, including the parentheses. Follow it through `( + )`, `( View + )` and `( − )`. Use the text bounds inside the column. |
| Preview | In the 1792 px frame, the opening started around x = 899. The first thumbnail started at x = 1130. | Fit the visible thumbnails with even padding. Exclude the empty alignment space at the left of the grid column. |
| Last thumbnail | Inspecting the eighth item translated the strip 1135 px left. The first tile moved over the project title. | Clip the temporary movement to the media column. Restore it on exit. Preserve the phone gallery’s existing scroll restoration. |

## Reuse across pages

| Section | Shared component | Local differences |
| --- | --- | --- |
| [H2 Selected Work](http://localhost:3000/library/sections/?section=H2) | Featured (Project List) | Seven rows, an introductory heading, Featured Work label and Work link. |
| [W2 Work Index](http://localhost:3000/library/sections/?section=W2) | All (Project List) | 37 rows and a floating filter bar. Category filters are buttons. Tags inside project rows describe the work. |
| [S8 Related Projects](http://localhost:3000/library/sections/?section=S8&example=branding) | Related (Project List) | Three or four rows by service, a desktop service heading, Related Work label and View All Work link. |
| [C3 Related Projects](http://localhost:3000/library/sections/?section=C3&example=moov) | Related (Project List) | Three rows, Related Work label and View All Work link. Omit the service heading. |

Use one row definition across all four sections. The [component library](../src/component-browser/stories.ts) already has Project List, Project Row, Tag and Media Gallery. Check the destination against the local case catalog. The Branding list includes D&L – Dorst & Lesser. Its captured link uses `/?post_type=case&p=501` and has no matching local case page.

## Verification

[Project checks](../scripts/project-sections-qa.mjs) exercise row and gallery state, hover, dragging, filters, case navigation, clipping and restoration. They run as part of [the section suite](../scripts/sections-qa.mjs). The [viewer guide](../src/component-browser/sections/README.md) includes the command and the rest of the interaction checks.
