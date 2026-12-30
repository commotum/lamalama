# Work page · Component hierarchy

Open the [interactive tree](http://localhost:3000/library/?view=tree&page=page-work) to explore each placement. The [Work page](http://localhost:3000/library/?component=work-page) combines five sections. The tree below focuses on the desktop view at the footer. The floating menu is closed. Each row names a reusable type. Parentheses give its role here. Counts show how often a child appears. The labels and result count come from the preview data.

```text
Work page
├─ Site header
│  ├─ Floating menu
│  │  ├─ Icon (Pixel logo)
│  │  ├─ Text (Message)
│  │  └─ Icon button (Menu)
│  │     └─ Icon (Menu)
│  └─ Contact card (Navigation)
│     ├─ Avatar (Portrait)
│     └─ Text (Label)
├─ Hero (Introduction)
│  ├─ Eyebrow
│  └─ Heading (Title)
├─ Work index
│  ├─ Project row (Expandable) ×n
│  │  ├─ Divider
│  │  ├─ Text (Title)
│  │  ├─ Tag group (Categories)
│  │  │  └─ Tag (Category) ×n
│  │  │     └─ Text (Label)
│  │  ├─ Link (View)
│  │  └─ Media gallery (Preview)
│  └─ Filter bar (Floating)
│     ├─ Button (Filter) ×n
│     │  └─ Text (Label)
│     └─ Text (Result count)
├─ Contact footer
│  ├─ Direct contact
│  │  ├─ Heading (Display)
│  │  └─ Contact card (Telephone)
│  │     ├─ Avatar (Portrait)
│  │     └─ Text (Label)
│  └─ Project enquiry
│     ├─ Eyebrow
│     ├─ Body copy (Supporting)
│     └─ Button group
│        └─ Button (Outline) ×2
│           ├─ Text (Label)
│           └─ Icon (Arrow)
└─ Site info bar
   ├─ Divider
   ├─ Studio details
   │  ├─ Text (Team size)
   │  ├─ Text (Location)
   │  └─ Clock (Local time)
   │     ├─ Status indicator
   │     └─ Text (Time)
   ├─ Social links
   │  ├─ Text (Label)
   │  └─ Link (Social) ×2
   │     ├─ Text (Label)
   │     └─ Icon (Plus)
   └─ Language switch
      ├─ Text (Locale) ×2
      └─ Toggle
```

## Mobile layout

Switch to [Mobile in the tree](http://localhost:3000/library/?view=tree&page=page-work&device=mobile) to inspect the same page at the phone breakpoint.

- The floating menu remains in the header. The telephone Contact card remains in Direct contact.
- The Project row shows its media gallery on arrival. Swipe the Filter bar to reach the rest of its options.
- The Language switch moves into the Contact footer, below Project enquiry. The Site info bar keeps its divider, team size and location.

## How to browse

| Level | Examples |
| --- | --- |
| Foundations | Color, typography, spacing, grid, icons and tokens |
| Primitives | Text, Icon, Avatar, Divider, Status indicator |
| Components | Button, Contact card, Project row, Toggle |
| Compositions | Filter bar, Direct contact, Button group, Language switch |
| Sections | Site header, Hero, Work index, Contact footer, Site info bar |
| Pages | Work page, Home page, About page, Contact page, Service page, Case page |

**Anatomy** follows the tree downward. **Used in** lists immediate placements. **In context** previews one level up. Selecting the Telephone variant of Contact card opens Direct contact in context. Navigation opens Site header. Selecting a filter Button shows the Filter bar. The bar sits inside Work index even while it floats above the site info bar.

The [Project row](http://localhost:3000/library/?component=project-row) starts collapsed on desktop. Expanding it changes the anatomy to include the summary, expanded gallery and project links. The mobile layout exposes the media by default. The local capture includes 37 projects. The screenshot shows 42. The preview derives the result count from the captured projects and selected filter.

The definitions live in `site/src/component-browser/composition.ts`. The gallery reuses each definition wherever it occurs.
