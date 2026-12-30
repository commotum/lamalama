// Classify a type by its job across the whole site. A folded panel, hidden
// control or missing example must never change the level of the component.
export type Entry = {
  level: "Elements" | "Components";
  appearance: string;
  behavior: string;
  content: string;
  guidance: string;
  shadcn: string[];
  comparison: string;
};

// Viewer titles and React exports have the same words. Preserve HTML tags
// and external names, which follow their own casing conventions.
export function reactName(type: string) {
  return type.replace(/[ -]+(.)/g, (_, letter: string) => letter.toUpperCase());
}

function entry(level: Entry["level"]) {
  return (appearance: string, behavior: string, content: string, guidance: string, shadcn: string[], comparison: string): Entry =>
    ({ level, appearance, behavior, content, guidance, shadcn, comparison });
}

const element = entry("Elements");
const component = entry("Components");

// Each related component points to the closest documented pattern. An empty
// list means the site needs its own design, such as the animated Clock.
export const reference: Record<string, Entry> = {
  Divider: component(
    "A fine, low-contrast rule that follows the width of its row.",
    "Separates adjacent rows or marks the start of a block.",
    "A line with no text or value.",
    "Use a divider where a boundary matters. Its length follows the layout and carries no value.",
    ["separator"],
    "Separator serves the same purpose. Use Progress Bar when the line measures a changing value.",
  ),
  Icon: element(
    "A drawn mark such as an arrow, pixel logo, menu glyph or plus sign.",
    "Identifies an action or destination and can change with the state of its owner.",
    "One graphic, including any strokes or pixels that move together.",
    "Choose Icon for a drawn glyph. A plus or minus printed as a character uses Text. The enclosing Button or Link owns activation.",
    ["button"],
    "Button supports an icon as its only visible child. Keep the accessible name on the enclosing control.",
  ),
  Image: element(
    "One still asset, cropped to a frame or fitted within it.",
    "Shows a portrait, client mark, photograph, illustration or slide preview.",
    "An image source, alternative text, fit and crop settings.",
    "Choose Image for a single still, whether it shows a face, a client mark or a slide. A round crop is a style.",
    ["aspect-ratio"],
    "Aspect Ratio controls the frame. A Figure adds a caption. A portrait and a client mark need only the Image itself.",
  ),
  Input: component(
    "A single line with a caret and muted placeholder.",
    "Edits one short answer, such as a name, company or email address.",
    "A placeholder or current text value.",
    "Use Input for the single-line control. Put it inside a Field for a visible prompt and feedback.",
    ["input"],
    "Input supplies the native text or email control. The surrounding Field owns the label and any error message.",
  ),
  "Progress Bar": component(
    "A thin track that fills from one edge as progress changes.",
    "Reports a position in a sequence or a scrolling section.",
    "A track and the amount filled. Both belong to this bar.",
    "Use a progress bar to report a fraction. For a position the reader can change directly, use Slider.",
    ["progress"],
    "Progress exposes the measured value. A fixed boundary uses Divider.",
  ),
  Text: element(
    "Type ranging from a bracketed eyebrow or short label to a headline, paragraph or number.",
    "Communicates a title, prompt, value or passage. Its role in the document determines the markup.",
    "One string or passage, including meaningful line breaks, punctuation and changing plus or minus characters.",
    "Keep a headline in a heading element and a field prompt in a label linked to its control. Both use Text, as do counts and list entries.",
    ["typography", "label"],
    "Typeset covers the range of type styles. Label associates prompt text with a control. A drawn glyph uses Icon.",
  ),
  Video: element(
    "A moving image confined to a thumbnail, gallery frame or full-screen surface.",
    "Renders one clip. Its parent decides when it plays and whether people can control it.",
    "One video source, its poster and any available tracks.",
    "Use Video for the clip itself. Playback controls and the decision to dismiss the player belong to its parent.",
    ["aspect-ratio"],
    "Aspect Ratio can size the frame. Use Backdrop for ambient placement and Video Player for transport controls.",
  ),

  Backdrop: component(
    "A full-bleed media layer behind a section, often darkened for legibility.",
    "Fills the background. On Home the video stays in place as the copy scrolls up and a gradient covers the video before Selected Work.",
    "A showreel, service or team clip, or the simulated camera feed.",
    "Use a backdrop when the media needs to fill a surface behind other content. The clip stays independently replaceable.",
    ["aspect-ratio"],
    "Aspect Ratio can reserve space for media. Backdrop also handles layering and cropping. Keep the underlying Video or Image inspectable.",
  ),
  Button: component(
    "A compact icon or filter, a media preview or a broad filled or outlined rectangle.",
    "Performs an action in the current view, such as advancing the brief or starting playback.",
    "An accessible action name with visible text, a preview or an icon alone.",
    "Use a button to run a command. An arrow, outline or filled background can appear on either a button or a link.",
    ["button", "toggle-group"],
    "Use Button for actions and Toggle Group for coordinated selections. A visually identical destination uses Link.",
  ),
  Callout: component(
    "An invitation beside a compact phone link or set in large type above it.",
    "Gives a visitor one person to call. The Telephone Mini Card owns the link.",
    "A short paragraph or a headline, followed by a portrait and phone number.",
    "Choose a callout for one invitation paired with the same phone action. The footer uses a headline and Services uses a short paragraph.",
    ["item"],
    "Item pairs descriptive content with an action. The same telephone Mini Card works with either length of copy.",
  ),
  Card: component(
    "A padded rectangle with a fine rounded outline and vertically arranged content.",
    "Frames related information. A link inside the frame can open a service.",
    "A service and its capabilities, a quotation with attribution, or a value with a heading and description.",
    "Choose Card when an outline and padding enclose related content. Let the list or quotation keep its own structure inside.",
    ["card"],
    "Card supplies an enclosure. Inside it, a titled List stays the same when the responsive layout removes the outline.",
  ),
  Checkbox: component(
    "A compact text choice whose background and lettering invert when selected.",
    "Toggles one project type independently of the other choices.",
    "One option label and its checked state.",
    "Use a checkbox when each option can be checked and unchecked independently. The same chip shape can also display a passive tag.",
    ["checkbox"],
    "The filled chip represents a native Checkbox. Preserve independent selection even when its appearance resembles a Tag.",
  ),
  Clock: component(
    "Bracketed monospaced digits beside a red dot.",
    "Shows local time in Amsterdam or tracks the position of the playing film.",
    "A dot and a time value, formatted for the clock or media timecode.",
    "Choose Clock for a formatted time display that updates with a time source. Its dot and digits can be inspected separately.",
    [],
    "Both clocks display Text with a small dot that belongs to the clock.",
  ),
  "Detail Row": component(
    "An open row of aligned text with a fine divider where space permits.",
    "Pairs related facts so readers can scan across a list.",
    "A role and name, an award and count, a caption and measurement, or a title and description.",
    "Use one row when fields belong together horizontally. A trailing percentage and a person’s name both complete the fact on their left.",
    ["table", "item"],
    "Use a Table row for aligned columns or Item for a flexible pair. Use a trailing value for measurements and a second column for credits.",
  ),
  Disclosure: component(
    "A trigger with an expansion mark or contents icon and an area that opens beside or below it.",
    "Reveals or hides related content without leaving the current view.",
    "A trigger and its links, awards or slide choices when expanded.",
    "Choose a disclosure when a trigger owns a region that opens in place. Use Mini Card when the compact preview also has its own action.",
    ["collapsible"],
    "Collapsible models one trigger and its content. Use the disclosure form of Mini Card for a compact floating panel.",
  ),
  Figure: component(
    "A framed image with a short caption closely aligned to it.",
    "Keeps a feature and its description together as one visual example.",
    "An image and caption such as Award Winning or Mobile First.",
    "Use a figure for one asset and its caption. A caption should travel with the asset when the surrounding layout changes.",
    ["aspect-ratio", "typography"],
    "Aspect Ratio frames the image and Typeset styles the caption. A figure with a caption has a different reading order from a gallery.",
  ),
  Link: component(
    "Text, a single icon, a media preview, a menu row or a broad action with an arrow or plus.",
    "Points to a page, file, email address or telephone number. The viewer keeps external destinations local.",
    "A destination and its visible label, icon or linked content.",
    "Use a link when activation has a destination, including telephone and email destinations. The destination remains meaningful outside the current screen.",
    ["button", "navigation-menu"],
    "The Button guide supports styling an anchor. Use Navigation Menu for groups of destinations and preserve each anchor’s role.",
  ),
  List: component(
    "A vertical stack of evenly spaced lines. The Titled style adds a short label above them.",
    "Lets readers scan one sequence. The enclosing panel, card or section owns any interaction.",
    "One Text per entry and an optional introductory label in the same element type. Plain and Titled share the same entries.",
    "Choose List for one sequence of phrases. Add a label for the Titled style. Keep it Plain when a surrounding panel already supplies the context.",
    ["typography"],
    "Use list typography for simple lines. Choose Detail List when each line has multiple aligned fields.",
  ),
  "Mini Card": component(
    "A compact rounded surface with a short label and either a small image or an expansion mark.",
    "Opens a destination, selects a slide or unfolds a preview and controls in the Sticky Stack.",
    "A portrait or slide image with a label, or a disclosure button with media, a link or settings.",
    "Use the compact image-and-label surface for one contact, slide or collapsible preview. Its action determines the appropriate native control.",
    ["item", "collapsible"],
    "Item fits the action styles. Collapsible adds a separate trigger for the disclosure style. Keep playback or navigation inside the expanded area.",
  ),
  "Project Row": component(
    "A wide ruled row with title, tags, an expansion mark and a strip of media.",
    "Expands on desktop to show details. On phones the title links to the case and the gallery swipes independently.",
    "Project identity, tags, images or videos and, when expanded, summary and destination links.",
    "Choose a project row when expansion, media browsing or the phone link belongs to the row. Use Detail Row for static fields.",
    ["collapsible", "carousel"],
    "Collapsible and Carousel cover the two behaviors. Featured, All and Related reuse this row while their parent lists select the projects.",
  ),
  Slider: component(
    "A horizontal scale with a moving thumb or filled line.",
    "Selects a value by pointer or keyboard, such as the play position or grid size.",
    "A range and current position, with tick marks on the grid control.",
    "Use a slider when the reader can change the value by dragging or pressing a key. A passive progress bar can display the resulting fraction.",
    ["slider"],
    "Slider uses a track, range and thumb. The seek control represents the current position with a line. Progress Bar only reports position.",
  ),
  "Stacking Panel": component(
    "A broad, open block with a top rule, large heading and a second column of copy or capabilities.",
    "Pins as the page scrolls while the next panel moves over it.",
    "An eyebrow, heading and description or capability list, with a step number for processes.",
    "Use a stacking panel when each successive panel pins and overlaps the previous one. Process steps and studio values share this movement.",
    ["item"],
    "Item can arrange the content. The scroll-driven overlap is specific to this layout. Values and process steps share one panel.",
  ),
  Switch: component(
    "Two short labels flank a track. A sliding thumb marks the current side.",
    "Each label opens its destination. The center link opens the other one.",
    "Two labels, their destinations and the current selection. Language (Switch) pairs EN with NL.",
    "Use a Switch to move between two linked alternatives. Choose a Toggle Group for a selection that changes the current view in place.",
    ["switch", "navigation-menu"],
    "The track and thumb resemble the shadcn/ui Switch. Here the labels and track are links, so they follow the navigation pattern and expose the current destination.",
  ),
  Tag: component(
    "A compact rectangle with a short, usually uppercase category name.",
    "Describes an attribute of a project, service or studio.",
    "One category label such as Branding or E-commerce. Repeat Tag to list several categories or attributes.",
    "Use a tag to describe an attribute. When selecting a similarly shaped item changes the result set, choose a filter button.",
    ["badge"],
    "Badge is the closest passive label. Use a Button inside Filter Bar for a category that changes results.",
  ),
  "Text Area": component(
    "A multiline writing area with a caret and muted placeholder.",
    "Accepts a longer response and preserves line breaks.",
    "A placeholder or the current message.",
    "Choose Text Area when Return inserts a line break. Use the same Field around short and long responses.",
    ["textarea"],
    "The multiline control accepts line breaks. The prompt and validation feedback belong to Field.",
  ),
  Field: component(
    "A prompt above one editable area, with an optional feedback line.",
    "Associates the question and any validation message with its control. The active step has full contrast.",
    "Prompt text, either Input or Text Area, and optional feedback text.",
    "Use a Field for one written answer. Choose Input for name, company or email and Text Area for a message.",
    ["field", "label", "input", "textarea"],
    "Field groups the control with its label and feedback. The prompt is Text rendered as a label associated with that control.",
  ),
  "Video Player": component(
    "A black full-screen overlay with a fitted film, thin timeline, playback controls and an upper corner close button.",
    "Plays or pauses the film, seeks, changes sound and returns to the previous view.",
    "A Video, playback controls with a seek Slider and Clock, and a Close button.",
    "Choose a player for a film with controllable playback and a way to close it. Use Video alone for a moving preview.",
    ["dialog", "slider", "button"],
    "Dialog supplies the overlay. Slider and Button provide controls. The catalog has no dedicated video player. The clip itself remains a Video.",
  ),

  "Action Group": component(
    "A row or stack of broad controls with a shared height and filled or outlined treatments.",
    "Offers related next steps, each with its own action or destination.",
    "Buttons and links such as Schedule a Call and Start a Project, or Back and Next in the brief.",
    "Use Action Group when the visitor can choose among commands and destinations. A collection containing only destinations can use Link Group.",
    ["button-group"],
    "Button Group coordinates related controls. Preserve each child’s role. Use Filter Bar for a persistent selection.",
  ),
  "Checkbox Group": component(
    "A question above a wrapping row of compact choices. Selected choices invert.",
    "Allows several answers to the same question and presents feedback for the set.",
    "The project type prompt and Website, Branding, E-commerce and Marketing checkboxes.",
    "Use the group when several independent choices answer one question and share feedback.",
    ["field", "checkbox"],
    "Field groups the prompt and related checkboxes. The group allows independent choices, unlike the single selection in Filter Bar.",
  ),
  "Contact Details": component(
    "A short label and address alongside phone and email links, with larger link targets on narrow screens.",
    "Displays the studio address and provides separate call and email destinations.",
    "Get in Touch, the postal address, telephone number and email address.",
    "Use this group for an address and independently usable contact methods. Choose Callout when the visitor has a single phone action.",
    ["item"],
    "Item can arrange individual contact methods. Use this group for the full address and Callout for a single call invitation.",
  ),
  "Toggle Group": component(
    "Adjacent options with one choice visibly pressed.",
    "Selects one appearance for the camera preview.",
    "Dark and Light buttons and their shared selection.",
    "Use a toggle group for mutually exclusive options that update one setting in place. Grid size changes independently through a Slider.",
    ["toggle-group"],
    "A single-select Toggle Group fits the appearance setting. Each button exposes its pressed state.",
  ),
  "Detail List": component(
    "A sequence of aligned rows, sometimes introduced by a small heading.",
    "Keeps corresponding fields in the same position so readers can scan down the list.",
    "An optional label and aligned Detail Rows for awards, recognition, credits or measurements.",
    "Use a detail list when readers compare the same fields down a series of rows. Measurements, awards and production credits use the same alignment.",
    ["table", "item"],
    "Use Table for data with column headings or repeated Items for looser pairs. Credits and awards differ in content alone.",
  ),
  "Filter Bar": component(
    "A compact strip of category buttons with the current selection emphasized and a result count.",
    "Restricts the Work list to one category. All restores the full list.",
    "All, the available project categories and the number of matching projects.",
    "Choose a filter bar when one selection changes the visible collection and its result count.",
    ["toggle-group"],
    "A single-select Toggle Group represents the filter. Repeated Tags describe a project’s categories.",
  ),
  "Multi-step Form": component(
    "A dark panel with a thin progress line, one emphasized question at a time and actions below.",
    "Moves through five questions. In the viewer, Next supplies sample answers and the last step shows a local confirmation without sending data.",
    "Project type, name, email, company and message, with progress and navigation controls. A confirmation with a success dot, acknowledgement and Close action replaces the questions on completion.",
    "Choose Multi-step Form for the flow that owns the answers, validation and step changes. A change of step stays inside that form.",
    ["field", "progress", "button-group"],
    "Field handles each question. Progress and Button Group support the steps. Project Enquiry is an entry point to this form.",
  ),
  "Global Header": component(
    "A floating central menu with a separate compact contact target where space allows.",
    "Keeps navigation and contact within reach as the section below changes.",
    "Menu Bar and an optional Contact (Mini Card).",
    "Use Global Header for the persistent top composition. The Menu Bar and the optional contact Mini Card are separate targets inside it.",
    ["navigation-menu"],
    "Navigation Menu covers the destinations. The floating layout also positions a Mini Card. Section-specific cards belong in Sticky Stack.",
  ),
  "Hero Statement": component(
    "A small bracketed eyebrow paired with an oversized, tightly set headline.",
    "Introduces a page or opening scene in two levels of type.",
    "An eyebrow and a headline, both set as Text.",
    "Choose the paired eyebrow and headline that introduce a page. Section Header introduces a collection and can show the collection label alone.",
    ["typography"],
    "Typeset provides the two text styles. Reuse Section Header for a smaller introduction to a list.",
  ),
  "Link Group": component(
    "Short text links, sometimes preceded by a prompt, or a vertical set of outlined links with arrows.",
    "Presents related destinations for independent navigation.",
    "Social profiles or service destinations and an optional introductory label.",
    "Use a link group for related destinations that can be followed independently. Use Primary Navigation for the site menu with nested disclosure.",
    ["navigation-menu", "button"],
    "Navigation Menu covers linked destinations and Button styles cover outlined anchors. Use Action Group when the set also contains local commands.",
  ),
  "List Group": component(
    "A set of titled lists in adjacent columns, each framed as a Card on narrow screens.",
    "Lets readers compare several categories in one place or swipe through their cards.",
    "Lists for Branding, Digital and Marketing. A service link appears only on the Home cards.",
    "Use the group when several titled lists are compared together. On phones the cards change how readers move between lists.",
    ["item", "carousel"],
    "Group repeated lists side by side. A Carousel can page the same content in a narrow space.",
  ),
  Marquee: component(
    "A continuous horizontal strip of images fitted to a common height.",
    "Moves the client marks together in a loop. Each distinct mark appears once in the index.",
    "An ordered set of images with client names. Offscreen animation copies are omitted.",
    "Choose a marquee when the entire track moves as a loop. The images keep their own names and the track owns the motion.",
    [],
    "The strip owns the repeated motion. A Media Gallery lets readers browse individual assets.",
  ),
  "Media Gallery": component(
    "A strip or grid of closely spaced photographs and clips, with an optional label.",
    "Shows a sequence in order and supports horizontal browsing where the layout overflows.",
    "Images and videos from a project, case study or the studio.",
    "Choose a gallery when readers browse a sequence of assets. Keep a single captioned image in Figure.",
    ["carousel", "aspect-ratio"],
    "Carousel covers swipeable strips and Aspect Ratio sizes frames. Static grids and photo-only sequences reuse the same media children.",
  ),
  "Menu Bar": component(
    "A narrow rounded strip with a pixel mark on the left, a short message in the center and a menu glyph on the right.",
    "Returns home, reflects the current section and toggles the main menu in place.",
    "Home link, section text and Menu button. The two controls show just an icon.",
    "Choose the bar for the compact combination of Home, section message and menu trigger. The open set of destinations belongs to Primary Navigation.",
    ["navigation-menu", "menubar"],
    "Navigation Menu is the closer match for site links. Menubar describes a desktop application’s command menus. Keep the local name for the visible strip.",
  ),
  "Primary Navigation": component(
    "A vertical set of large menu links with an expandable services row.",
    "Navigates the site and reveals the service destinations inside the menu.",
    "Work, What We Do, About Us, Careers and Contact, plus the nested service links.",
    "Use Primary Navigation for the main site destinations and their expandable services branch. A flat set of social links uses Link Group.",
    ["navigation-menu", "collapsible"],
    "Navigation Menu groups destinations. Collapsible handles the nested list within What We Do. The Menu Bar holds the opener.",
  ),
  "Slide Navigation": component(
    "A narrow row of slide markers with the current position marked. Opening Contents reveals the previews and titles.",
    "Jumps to the chosen pitchdeck slide and follows the active slide.",
    "One Mini Card for each slide, from Welcome through Let’s Talk.",
    "Use slide navigation to mark the current slide and let readers jump to another. The same compact cards can perform other jobs elsewhere.",
    ["carousel"],
    "Carousel navigation moves between slides in one deck. Mini Cards provide the previews inside the expanded contents.",
  ),
  "Project Enquiry": component(
    "A small footer label and short invitation above broad actions.",
    "Offers a scheduled call or opens the project brief.",
    "Get in Touch, supporting text and the enquiry actions.",
    "Use this footer group when the visitor chooses between scheduling a call and opening a brief. It owns several actions and their supporting copy.",
    ["button-group"],
    "Button Group fits the actions. The invitation and the questions live in different places. Use Multi-step Form for the questions.",
  ),
  "Project List": component(
    "A vertical series of full-width project rows separated by fine rules.",
    "Presents a selection of projects. The Work page can filter this selection.",
    "Featured, all or related projects, each represented by a Project Row.",
    "Use a project list when its rows each have media and an expandable project summary. The enclosing section owns any filters.",
    ["item", "accordion"],
    "Item fits the repeated summary. Accordion describes expansion on desktop. Keep each row’s media and links available in the phone layout.",
  ),
  "Section Header": component(
    "A section title paired with a smaller identifying label.",
    "Introduces the content immediately below it.",
    "A heading and a caption such as Featured Work.",
    "Choose Section Header for the name and optional heading above a collection. The section beneath it determines the context.",
    ["typography"],
    "Typeset covers the heading and caption. Share Text with Hero Statement and use the scale of the surrounding section.",
  ),
  "Sticky Stack": component(
    "Compact floating surfaces aligned vertically near the upper right, below the header.",
    "Adds section actions as the visitor scrolls. Each disclosure opens in place.",
    "Mini Cards for media, deck access, further services or camera settings, depending on the page.",
    "Use the stack for independent actions that accumulate with scrolling. A single expandable surface needs only its Mini Card.",
    ["item", "collapsible"],
    "Item and Collapsible cover individual cards. The accumulating stack and its position are site-specific. The persistent contact target belongs to Global Header.",
  ),
  "Team List": component(
    "A sequence of ruled name and role rows with one active mark.",
    "Highlights one row as the visitor moves through the list. The shared video continues behind it.",
    "A row for each person with a name, role, active icon and divider. The roster owns the current selection.",
    "Use Team List when hovering or scrolling through a roster changes the active member over shared media.",
    ["item"],
    "Repeated Items cover the rows. The active mark belongs to one row at a time. The section owns the shared Backdrop.",
  ),
  "Thumbnail Stack": component(
    "Overlapping small slide previews inside the pitchdeck action.",
    "Fans the previews out in response to pointer movement while the enclosing button opens the deck.",
    "Three preview images from Who We Are, What We Do and Our Vibe.",
    "Choose a thumbnail stack when several overlapping previews respond together to pointer movement. The enclosing button owns the click.",
    [],
    "The catalog has no equivalent pointer-driven stack. Reuse Image for each preview and Slide Navigation for directly selectable slides.",
  ),
  "Bottom Rail": component(
    "A thin divider above a low line of small type distributed across the landing view.",
    "Stays at the bottom of the viewport and fades as the landing copy scrolls up. Narrow screens retain just the studio facts.",
    "Team size, location, Clock, social Link Group and Language (Switch).",
    "Use the Bottom Rail for studio facts, time and site shortcuts. A page-ending invitation has a separate job.",
    [],
    "This compact strip has no direct catalog equivalent. Reuse the Clock and link controls independently of the larger page footer.",
  ),
};

// Families are cross-links between related jobs, independent of nesting depth.
export const families = {
  Typography: ["Text"],
  Media: ["Image", "Video", "Backdrop", "Figure", "Media Gallery", "Thumbnail Stack", "Marquee", "Video Player"],
  Actions: ["Button", "Link", "Disclosure", "Action Group", "Link Group"],
  Navigation: ["Global Header", "Menu Bar", "Primary Navigation", "Slide Navigation", "Bottom Rail", "Switch", "Sticky Stack", "Filter Bar"],
  Forms: ["Input", "Text Area", "Field", "Checkbox", "Checkbox Group", "Toggle Group", "Multi-step Form", "Slider"],
  "Marks and status": ["Icon", "Divider", "Progress Bar", "Clock", "Tag"],
  "Cards and panels": ["Card", "Mini Card", "Stacking Panel"],
  "Lists and data": ["List", "List Group", "Detail List", "Detail Row", "Project List", "Project Row", "Team List"],
  "Page layout": ["Section Header", "Hero Statement", "Callout", "Contact Details", "Project Enquiry"],
};
export function shadcnUrl(slug: string) {
  return slug === "typography" ? "https://ui.shadcn.com/docs/typeset" : "https://ui.shadcn.com/docs/components/base/" + slug;
}
