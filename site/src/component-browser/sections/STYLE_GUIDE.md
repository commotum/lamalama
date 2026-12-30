# Playground and Sections style guide

[Gallery](http://localhost:3000/library/) · [Component reference](REFERENCE.md) · [Sections viewer](README.md) · [Selected Work](../../../visual-qa/selected-work.md)

**Anything can be inspectable. Only independently useful things deserve a place in the component library.**

A designer can choose a Slider when building a page. Its thumb becomes useful once there’s a track to move along. Let someone inspect both parts in the Slider. Give the Slider one entry in the Gallery.

## Two ways to browse

- **Gallery** answers “What can I use?” Start with Elements, then browse Components by family. Sections and Pages show complete examples.
- **Site** answers “What’s here?” Follow Site → Page → Section. Expand the real composition as far as the design warrants. Local groups, components and elements can sit alongside each other. A single component can contain several other components.
- **Foundations** document shared decisions about color, typography, spacing, grids, iconography and tokens. A type scale describes how text looks. The words themselves belong to an instance.

A family is a way to find a component. A parent is the piece that contains it in one particular layout. For example, find **Slider** under Forms. Find **Seek (Slider)** inside Showreel → Playback.

## Decide what belongs in the Gallery

| Choice | Test | Examples |
| --- | --- | --- |
| Element | What content or graphic would I supply? | Text, Image, Video, Icon |
| Component | What reusable control, arrangement or behavior would I choose for this page? | Input, Divider, Field, Progress Bar, Mini Card, Global Header |
| Local part | Does this piece depend on one owner for its meaning or position? | Thumb, Fill, Dot, Playback |
| Style | Does a different treatment preserve the job? | Icon only on a Link, Titled on a List |
| State | Does this change as someone operates the same object? | Expanded disclosure, selected option, submitted form |
| Instance | Which use of the piece is this? | Lars (Image), Branding (List), Submit (Button) |

Try moving a piece to another page. What would a designer ask for, and what would travel with it? A Divider can separate two areas on its own. A Progress Bar accepts a value and communicates completion. Both are components, even if a given rendering has no inspectable children. A local group can have many children. Depth and child count never assign a type.

A repeated placement is evidence to investigate. Check whether a shared parent explains the repetition. Every name in Team List controls the same preview, so each member stays local to Team List. A Project Row can open its own summary, links and media and can be placed in several different collections. It earns a separate editor.

### Naming

**A component name should communicate its recognizable form, purpose or behavior, with enough specificity to distinguish it from its siblings.** Read the names together. A Global Header persists across pages. A Section Header introduces one collection. A Bottom Rail can remain visible while the Page Footer is still offscreen.

Use title case with spaces in the viewers and documentation. Use the same words in PascalCase for the React export. Preserve the native HTML tag, its behavior and its accessible name.

The page editor’s **Jump to** options and the Sections tree use the same section names. A source file or capture ID identifies the original material. Use the project’s own spelling for its name, and label each example by the instance a person can see.

| Viewer | React | HTML or composition |
| --- | --- | --- |
| Text Area | `TextArea` | `<textarea>` |
| Input | `Input` | `<input>` |
| Field | `Field` | A label, a response control and optional feedback |
| Multi-step Form | `MultiStepForm` | `<form>` with questions, progress, actions and confirmation |
| Switch | `Switch` | Two linked labels and a track with a sliding thumb |
| Global Header | `GlobalHeader` | Menu Bar, optional Contact (Mini Card) and the menu it opens |
| Bottom Rail | `BottomRail` | Studio facts, clock and shortcuts |

Apply these distinctions throughout the library.

- The Main Menu contains Primary Navigation and an Action Group. A Link opens a destination and a Button runs a command. A shared visual style can serve either.
- The Global Header’s Contact (Mini Card) leads to the contact page. Telephone (Mini Card) starts a call. The Slide style selects a page in the deck.
- Team is a section. Team List coordinates its members alongside Team (Backdrop). Each member belongs to the list.
- **Switch** names the two-position control. **Language (Switch)** identifies its use in the Bottom Rail, mobile Page Footer and Contact. Keep EN on the left and NL on the right at every width. The thumb marks the active translation and the center link opens the other translation. Keep the links and their accessible names.
- Showreel (Video Player) presents a Video with playback controls. The overlay describes where the player opens.
- The project brief is one instance of Multi-step Form. Each Field can combine its prompt with Input or Text Area. Progress Bar communicates completion and Slider accepts changes.
- Preserve source identifiers when locating captured markup. Give the site, editor, section hierarchy, and reference the same public component name. Remove obsolete public names and links when a name changes.

Use **Instance (Type)** for reusable items. Use a single name when it already identifies the type, as in Menu Bar, Hero Statement or Divider. Local parts take a plain name such as Track, Fill or Lower Block.

- Use short visible wording for a named action or option. **Start a Project (Button)** contains **Start a Project (Text)**.
- Use a role for long or changing copy. Examples include **Headline (Text)**, **Eyebrow (Text)** and **Result Count (Text)**. Preserve headings, associated form labels and accessible names in the page markup.
- Use a proper name for repeated items. Preserve brand casing and punctuation, as in **Jack & AI (Project Row)**. Title case ordinary names.
- Number mixed gallery media in display order, as in **01 (Video)**, **02 (Video)**, **03 (Image)**. Retain the same numbers when the row opens.
- Keep names and types in separate fields. [The part helpers](parts.ts) give each entry one accessible name, one keyboard target and one spotlight. A local entry has an explicit local name and no public type.

## Resolve common choices

### Text, icons and media

An image can show a portrait, a client mark or a slide preview. A Video can appear on its own or within a player. Use Icon for a designed glyph whose shape is part of the interface. The file extension alone cannot settle the choice.

| Placement | Anatomy | What changes |
| --- | --- | --- |
| Sticky Stack, desktop Project Row, mobile Awards | Plus / Minus (Text) | The parent switches between parenthesized characters. |
| Main Menu → What We Do | Plus / Minus (Icon) | Five drawn pixels rearrange as the disclosure opens. |
| Social link | Plus (Icon) | The SVG accompanies the destination. |
| Work link | Plus (Text) | A fixed character follows the words. |
| Local Time (Clock) | Dot and Time (Text) | The dot belongs to the clock. The digits follow the time source. |

A mark can indicate state to the reader. Describe that behavior on the owner. A change of state alone never creates a type.

### Controls and forms

**Follow the action.** Home (Link) goes to a page. Menu (Button) opens a panel. Both use **Icon only** and need an accessible name. A link can look like a wide button. A control that opens the brief stays a Button even when the captured page uses an anchor.

**Choose the response first.** Use [Input](http://localhost:3000/library/?part=Input) for a single line and [Text Area](http://localhost:3000/library/?part=Text+Area) for several. A [Field](http://localhost:3000/library/?component=field) combines either response with its visible prompt and feedback. Keep a question associated with its control. A Checkbox Group permits several independent answers. A Toggle Group chooses one appearance. [Language (Switch)](http://localhost:3000/library/?component=switch) follows destinations.

**Keep the result in the same form.** In [Main Menu](http://localhost:3000/library/?view=hierarchy&section=G2&state=brief), step through the brief. Its success state replaces the questions with confirmation copy and a close action. The owner remains Project Brief (Multi-step Form).

### Lists, cards and actions

- Use a [Plain List](http://localhost:3000/library/?component=list) for the phrases in a process panel. A [Titled List](http://localhost:3000/library/?component=list&example=service-capability-list) adds a short identifying line. Each line is Text. A List Group coordinates several lists across desktop and phone layouts.
- A Detail Row aligns fields such as name and role, or caption and value. A Detail List coordinates several rows. Credits, Recognition, Awards and Metrics change the content and alignment.
- [Card](http://localhost:3000/library/?component=card) encloses related content. In Home → Services on a phone, Branding (Card) surrounds Branding (List) and Branding (Link). The desktop layout puts the list directly in Capabilities (List Group). Testimonial (Card) encloses Speaker (Image), Role (Text) and Quote (Text).
- [Mini Card](http://localhost:3000/library/?component=mini-card) supplies the compact image-and-text surface. Floating and Inline follow links, Slide selects a deck page, and Disclosure expands a preview or settings. Keep the fold action separate from an action inside the preview. A plain Disclosure needs no card.
- Project Enquiry groups introductory copy and several actions. Callout pairs copy with a single Telephone (Mini Card). Contact Details combines the address with independent links.
- The Sticky Stack adds Mini Cards as sections arrive. A Stacking Panel is a larger scrolling surface used for About values and service steps. Inspect how the surfaces move before choosing between them.

### Media and navigation

- A Backdrop places media behind other content. A Figure pairs an image with a caption. A Marquee moves a sequence continuously. A Media Gallery lets readers browse the sequence.
- Open Pitchdeck (Button) owns the click. Preview (Thumbnail Stack) owns the hover motion of three overlapping Images. Inspecting one image temporarily uncovers it. Slide Navigation selects a page of the deck.
- The Gallery separates a playable Video Player from a Video asset. Playback is a local group of coordinated controls, including a Slider that accepts a new position. A passive completion line uses Progress Bar.

## Example trees

These excerpts describe the desktop [Landing](http://localhost:3000/library/?view=hierarchy&section=H1) and [Showreel](http://localhost:3000/library/?view=hierarchy&section=G4). Local parts and groups can be inspected in their original context.

Group parts that move together. On Landing, **Hero Statement** and **Supporting Copy (Text)** scroll together in the **Lower Block**. The **Bottom Rail** stays at the viewport edge and fades independently, so it sits alongside the Lower Block on both desktop and phone.

```text
H1 Landing
  Global Header
    Menu Bar
      Home (Link)
        Logo (Icon)
      Section Message (Text)
      Menu (Button)
        Menu (Icon)
    Contact (Mini Card)
      Lars (Image)
      Get in Touch (Text)
  Sticky Stack
    Showreel (Mini Card)
      Expand / Collapse (Button)
        This Is Us (Text)
        Plus / Minus (Text)
      Open Showreel (Button)
        Preview (Video)
  Lower Block
    Hero Statement
      Eyebrow (Text)
      Headline (Text)
    Supporting Copy (Text)
  Bottom Rail
    Divider
    Team Size (Text)
    Location (Text)
    Local Time (Clock)
      Dot
      Time (Text)
    Social Links (Link Group)
      Follow Us (Text)
      Instagram (Link)
        Instagram (Text)
        Plus (Icon)
      LinkedIn (Link)
        LinkedIn (Text)
        Plus (Icon)
    Language (Switch)
      English (Link)
        EN (Text)
      Toggle (Link)
        Track
        Thumb
      Dutch (Link)
        NL (Text)
  Showreel (Backdrop)
    Showreel (Video)

G4 Showreel
  Showreel (Video Player)
    Showreel (Video)
    Playback
      Seek (Slider)
        Track
        Fill
      Pause (Button)
        Pause (Text)
      Timecode (Clock)
        Dot
        Time (Text)
      Unmute (Button)
        Unmute (Text)
    Close (Button)
      Close (Icon)
```

## Documenting a type

Write one [reference entry](../kitchen/reference.ts) per Element or Component. The Gallery, editors and written reference share it.

| Question | Record | Example for Checkbox |
| --- | --- | --- |
| Appearance | Visible shape and treatment | A compact label whose background and lettering invert when selected. |
| Behavior | Who acts and what changes | Toggles one project type independently. |
| Content | What can be supplied | Option text and checked state. |
| When to use it | What decision separates the nearest alternatives | Choose Checkbox for independent answers. Choose Tag to display a passive category. |

Compare the job and anatomy to the closest [shadcn/ui component](https://ui.shadcn.com/docs/components). Explain any difference. Leave the comparison links empty for site-specific layouts without a useful equivalent. Record each style once in the [style map](../kitchen/styles.ts), put a representative example first and keep wording changes under Instances.

## Interaction and spotlight

In [Site](http://localhost:3000/library/?view=hierarchy), choose a page and section. In **Anatomy**, the arrow beside a reusable item opens its editor. Local parts stay in their section. **Site hierarchy** returns to the placement.

Hover or keyboard focus isolates a part. Selecting a passive part pins it. Selecting a live control operates the same element as the preview. The index **+ / −** folds or unfolds a branch. When its children are the contents of a live panel, as in What We Do, keep the branch synchronized with that panel.

- Measure the visible content. For example, follow the language switch’s labels and toggle even when its wrapper fills a whole column.
- Keep a consistent margin on all sides. A little overlap with a neighbor is fine. For separate surfaces such as the Menu Bar and Mini Card, use separate openings and leave the space between them dark.
- Bring offscreen content into view for inspection. Restore the previous scroll position and any temporary translation when inspection ends. Preserve deliberate changes such as opening a panel.
- Keep supported destinations in the viewer. External links remain inspectable. Sample forms stay local. [`actions.ts`](actions.ts) defines the shared behavior for the index and preview.

### Project rows and filters

- Use the same **Project Row** in Featured, All and Related lists. On desktop its name opens the real row. Its index **+** can also expose the closed preview for inspection. Keep both actions available.
- On phone, place the title, categories and fixed mark inside **View Case (Link)**. The swipeable gallery is its sibling. Omit desktop-only summary actions.
- A category that filters results is a **Button**. A category describing a project is a **Tag**. Keep the selected button and the result count synchronized with the visible rows.
- The parenthesized mark in a project disclosure is a **Plus / Minus (Text)**. Include the complete mark in its spotlight. A fixed plus on the Work link is **Plus (Text)**. A phone title may also have a fixed plus.

## Visual reference

Keep the replica’s typography, spacing, media and motion inside the preview. These measurements describe the **viewer** around it.

| Element | Current treatment |
| --- | --- |
| Parts list | SuisseBPIntl, 15 px at the top level and 14 px for nested parts. The component suffix uses 63% opacity. |
| Navigation and controls | Sometype Mono, 11 px, weight 500. Thin rules use the off-white color at 20% opacity. |
| Color | Dark `#1A1C1C`, off-white `#F9F4EB`, black `#000000`. A red dot `#E75D60` marks the current section, step or selected option. A small square marks a pin. |
| Spotlight | Black at 81% opacity with a `0.25rem` corner radius. Panels use `0.5rem` padding. Ordinary targets use 8% of their height, bounded to 5–22 px inside the frame. |

Check the [viewer CSS](../../../app/library/sections/sections.css), [frame CSS](../../../app/library/sections/frame/frame.css), [spotlight geometry](spotlight.ts), [replica colors](../../../app/replica-global.css) and [fonts](../../../app/replica-page.css) when those values change.

## Review before adding a part

1. Find the same job elsewhere. Can an existing component and its children describe it?
2. Check the action in the replica. Which element owns the click, and which pieces only communicate its purpose or state?
3. Inspect the default, hover, open and phone states. Does the list follow what is visible? Can someone reach the same state from the index and preview?
4. Check the spotlight on the first and last repeated items. Try keyboard focus and touch. Check that moving away restores the composition.
5. Compare styles in the live Playground. Try a second instance and follow its placement back to the same section, layout and state. After a hierarchy change, [refresh the index and run the browser checks](../../../README.md#maintain-the-catalog).

## Refresh the reference

Treat a rename or consolidation as one change. Update the live tree, catalog, editor keys, examples, styles, Inventory, search, tests and guides together. The workbook locates original captures. The current definition supplies the level and descriptions shown in both inspectors. Remove retired names, routes and examples. Verify that an obsolete link reports the missing selection and offers the Gallery. Never redirect it to another part.

1. Update the live parts and their [reference entries](../kitchen/reference.ts) together. Preserve local markers on every capture. Add a state to [the capture script](../../../scripts/library-parts.mjs) when a new interaction reveals otherwise hidden anatomy. Keep a representative example for each treatment.
2. From the site directory, build and serve the replica with `npm run build` and `npm run start`. In a second terminal run `LOCAL_BASE_URL=http://127.0.0.1:3000 npm run sync:library`. This collects the desktop and phone trees and rebuilds [the reference](REFERENCE.md). Set `CHROME_PATH` if necessary.
3. For a wording-only change, run `node scripts/library-reference.mjs` against the existing captured trees. Run `node scripts/library-reference.mjs --check` to detect stale documentation. Keep comparison decisions in [the generator](../../../scripts/library-reference.mjs) so they survive the next refresh.
4. Check the changed definitions in the reference and in both viewers. Rebuild after changing the captured trees. Follow the [Playground QA steps](../../../README.md#check-the-playground) for a complete pass.
