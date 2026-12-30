# Sections viewer

Open [Sections](http://localhost:3000/library/sections/) or choose **Sections Viewer** directly below **Gallery** in the Playground sidebar. Select a page, then a section. **+** opens a part's children. Hover or tab to a name to isolate it. Click or tap an interactive name to use the control in the preview. Other names pin the spotlight. Press Escape or click the preview to clear it. Left and right arrows change sections outside form fields.

The Gallery contains **Elements** and reusable **Components**, followed by complete sections and pages. The tree also includes local groups, such as Lower Block and Playback, and smaller parts such as Thumb and Dot. These keep plain names and stay within the section.

The [component reference](REFERENCE.md) describes each type and links to its live example. The [Sections style guide](STYLE_GUIDE.md) covers **Instance (Component)** naming, hierarchy, controls and spotlight behavior. The [Selected Work review](../../../visual-qa/selected-work.md) shows how the shared project row works in H2, W2, S8 and C3.

## Main Menu

Open [G2 Main Menu](http://localhost:3000/library/sections/?section=G2) or use the menu button in a page header. The index follows the preview. Primary Navigation lists destinations. The Action Group offers a pitchdeck, a call and a brief. Opening and closing a panel keeps you in the same section.

- **What We Do (Disclosure)** reveals four service links. Use its name, its + or the row in the preview. A service link opens the matching Services example at the current preview size.
- **Start a Project (Button)** opens **Project Brief (Multi-step Form)**. The page footer and Contact use it too.
- **Next** fills empty fields through the next step with editable examples. A dot marks the active field. Select a field to jump to it. **Back** preserves answers. **Cancel** returns to navigation.
- **Submit** shows the local confirmation. **Close** returns to the menu. Reopening starts empty. The examples stay inside the preview. No brief is sent or saved.

The [Field editor](http://localhost:3000/library/?component=field) pairs a prompt with an [Input](http://localhost:3000/library/?part=Input) or [Text Area](http://localhost:3000/library/?part=Text+Area). In the brief, expand **Name (Field)** and **Message (Field)** to see the difference. Expand Progress Bar to inspect Track and Fill. The submitted brief stays a Multi-step Form while its contents change.

## Landing

The three annotated Home images describe one [H1 Landing](http://localhost:3000/library/sections/?section=H1). Hover **Lower Block** to see the scrolling text or **Bottom Rail** to isolate the fixed strip. Expand either one independently. [H2 Selected Work](http://localhost:3000/library/sections/?section=H2) follows Landing.

- **Global Header** highlights the Menu Bar and Contact (Mini Card) separately. The Menu Bar contains Home (Link), Section Message (Text) and Menu (Button).
- **Sticky Stack** contains Showreel (Mini Card). Its Expand / Collapse (Button) contains This Is Us (Text) and Plus / Minus (Text). Open Showreel (Button) contains Preview (Video).
- **Lower Block** contains Hero Statement and Supporting Copy (Text).
  - **Hero Statement** groups Eyebrow (Text) and Headline (Text).
- **Bottom Rail** fades in place as the copy scrolls up. Expand it to inspect the divider, team size and location. Desktop also shows the clock, social links and Language (Switch).
- **Showreel (Backdrop)** stays fixed as the text scrolls. On the [full Home page](http://localhost:3000/) the gradient widens toward the video as Selected Work enters. Its solid edge stays aligned with the heading. The space above the header group matches the space from Featured Work to the first project divider, including when the label stacks below the copy. The video pauses when covered and resumes on the way back. Reduced motion keeps the backdrop in the scrolling section. [G4](http://localhost:3000/library/sections/?section=G4) shows Showreel (Video Player).

The [Bottom Rail](http://localhost:3000/library/sections/?section=G3) lists Team Size, Location and Local Time independently. On phones, the Page Footer and Contact section each contain [Language (Switch)](http://localhost:3000/library/?component=switch). Its links follow the visible order. Mobile Contact also includes Social Links (Link Group).

Compare the [Mini Card](http://localhost:3000/library/?component=mini-card) styles in context. Expand **Contact (Mini Card)** in the desktop Global Header or **Telephone (Mini Card)** under **Direct Contact (Callout)** in the [Page Footer](http://localhost:3000/library/sections/?section=H6) to inspect **Lars (Image)** and the label. The [Image editor](http://localhost:3000/library/?component=image&example=portrait-image) shows the same portrait. In [Pitchdeck Contents](http://localhost:3000/library/sections/?section=P0), expand **Welcome (Mini Card)** to inspect its preview image and label. Select its name to open the slide.

## Lists and cards

Open [Home → Services on a phone](http://localhost:3000/library/sections/?section=H3&size=phone) and expand **Capabilities (List Group) → Branding (Card) → Branding (List)**. The label and phrases belong to the list. The adjacent link belongs to the card. Switch to desktop to see the list directly under the group. [Pitchdeck](http://localhost:3000/library/sections/?section=P3) reuses the titled lists.

Compare the [Plain](http://localhost:3000/library/?component=list) and [Titled](http://localhost:3000/library/?component=list&example=service-capability-list) styles in the List editor. Add a line to the entries and inspect its Text in the preview. [Process](http://localhost:3000/library/sections/?section=S6) uses Plain inside each Stacking Panel that lists capabilities.

[Services → Benefits](http://localhost:3000/library/sections/?section=S3) uses the same outline for **Testimonial (Card)**. Compare the contents under **Instances** in the [Card editor](http://localhost:3000/library/?component=card). Expand **Metrics (Detail List)** to inspect the caption and value in each row.

## Projects

Open [Selected Work](http://localhost:3000/library/sections/?section=H2). On desktop, select a project name or the row in the preview to open its summary, links and gallery. The **+** beside the name unfolds its parts without opening the project. Use it to inspect the preview strip. Drag the expanded gallery to browse. On phone, swipe through the gallery or tap the linked title to open the case.

- **View Case** opens the matching example in Cases and keeps the preview size. **Work** opens W1. An external website or an archived destination with no local page can still be inspected.
- [Work Index](http://localhost:3000/library/sections/?section=W2) has a **Floating (Filter Bar)**. Select a category in either pane to update the count and visible projects. **All** restores the full list.
- A case may contain Credits, Recognition, both or neither. Each list owns its label and rows. On narrow screens some links move from the case introduction to the detail section.

Select **Inspect** to open the same section and device in the Playground. **Gallery** returns to the full library. Follow an arrow beside a reusable item to open its editor. Select local parts such as Lower Block or Track to inspect them in place.

## Other live controls

- [About](http://localhost:3000/library/sections/?section=B4&size=phone) has a phone awards disclosure. In B5, hovering or scrolling in Team List highlights the active member against the shared video backdrop.
- [Contact](http://localhost:3000/library/sections/?section=T1) uses a muted local clip when you select **Activate Camera**. Grid size and appearance are adjustable. **Back to Contact** restores the contact details. No camera permission is requested.
- [Showreel](http://localhost:3000/library/sections/?section=G4) supports playback, sound and seeking. Expand **Playback → Seek (Slider)** to inspect Track and Fill. Select **Seek** to focus the timeline, then use the arrow keys. The archived Awwwards Talk triggers the same local film as the replica.
- [Pitchdeck](http://localhost:3000/library/sections/?section=P0) supports Contents, thumbnails, wheel and touch navigation. **Close** returns to the opening section. A direct visit closes to Landing. The last slide can open the local project brief.

## Sources

- `catalog.ts` maps section numbers to the existing page regions. The optional `example` query selects a case or service. Add `size=phone` for a narrow preview. The original next-service teaser is desktop only.
- `frame.tsx` mounts the selected fragment in the replica shell, retaining its layout wrappers, fonts and local media. Archived external clips use the library posters. The Contact preview opens Grid Settings for inspection on desktop.
- `actions.ts` defines which controls run in the frame and which open another local section. The preview and index share these actions. External destinations and form submissions stay disabled.
- `parts.ts` resolves groups, labels and controls against that frame. Each part can refer to one element or a collection. `projects.ts`, `about-contact.ts` and `overlays.ts` describe the page-specific groups and controls. `spotlight.ts` tracks their bounds and restores scroll positions on exit.
- Run `node scripts/section-posters.mjs` from the site root with FFmpeg installed to regenerate the two Landing stills from the local films.

## Checks

Run `node --test tests/sections.test.mjs` to check capture coverage and links. With the site running, run `LOCAL_BASE_URL=http://localhost:3000 node scripts/sections-qa.mjs` for the desktop and phone checks. Set `CHROME_PATH` if Chrome lives outside `/usr/bin/google-chrome`. Add `--smoke` to skip the full section walk.
