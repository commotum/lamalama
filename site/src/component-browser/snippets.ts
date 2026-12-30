import { reactName } from "./kitchen/reference";
import { getSourceFamily, type PreviewBinding, type PreviewTheme } from "./catalog";

function attribute(value: string) {
  return value.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

export function embedCode(preview: string, title: string, [width, height]: number[]) {
  return [
    "<iframe",
    `  title="${attribute(title)}"`,
    `  src="${attribute(preview)}"`,
    width ? `  width="${width}" height="${height}"` : '  height="440"',
    `  style="border: 0;${width ? "" : " width: 100%;"}"`,
    '  loading="lazy"',
    "></iframe>",
  ].join("\n");
}

// Reproduce a captured occurrence with its source wrapper. The public React
// example below is independent of the capture and its inspector state.
export function reactCode(binding: PreviewBinding, theme: PreviewTheme) {
  if (binding.type !== "source") return "";
  const wrapper = getSourceFamily(binding.family)?.wrapperExport;
  if (!wrapper) return "";
  return `import {
  ${wrapper},
  extractSourceComponentMarkup,
} from "@/src/replica-kit";

// Pass the trusted page HTML from /source-pages/${binding.sourceFile}
export function Example({ pageHtml }: { pageHtml: string }) {
  const html = extractSourceComponentMarkup(
    pageHtml,
    "${binding.family}",
  )[${binding.occurrence}];

  return html ? <${wrapper} html={html} theme="${theme}" /> : null;
}`;
}

// These examples use the public props. A captured source snippet can require
// a much larger surrounding layout and is offered separately in Source.
const examples: Record<string, string> = {
  Text: '<Text as="h1">Selected Work</Text>',
  Image: '<Image src="/media/lars.jpg" alt="Lars" />',
  Video: '<Video src="/Showreel.mp4" controls playsInline />',
  Icon: '<Icon as="svg" viewBox="0 0 7 7" width="14" height="14">\n  <path fill="currentColor" d="M3 0h1v7H3zM0 3h7v1H0z" />\n</Icon>',
  Button: '<Button type="submit" variant="filled">Submit</Button>',
  Link: '<Link href="/work/">Work</Link>',
  ActionGroup: `<ActionGroup aria-label="Project">
  <Link href="/contact/" variant="outlined">Contact</Link>
  <Button type="submit" variant="filled">Start a project</Button>
</ActionGroup>`,
  LinkGroup: `<LinkGroup as="nav" aria-label="Studio">
  <Link href="/about-us/">About us</Link>
  <Link href="/contact/">Contact</Link>
</LinkGroup>`,
  Clock: '<Clock timeZone="Europe/Amsterdam" />',
  Input: '<Input type="email" name="email" aria-label="Your email" />',
  TextArea: '<TextArea name="message" aria-label="Message" rows={4} />',
  Field: '<Field label="Your email">\n  <Input type="email" name="email" />\n</Field>',
  Checkbox: '<Checkbox name="project" value="Branding">Branding</Checkbox>',
  CheckboxGroup: `<CheckboxGroup label="What kind of project?">
  <Checkbox name="project" value="Website">Website</Checkbox>
  <Checkbox name="project" value="Branding">Branding</Checkbox>
</CheckboxGroup>`,
  MultiStepForm: `open ? (
  <MultiStepForm
    steps={[
      { name: "email", type: "email", label: "Your email" },
      { name: "message", type: "textarea", label: "What should we know?" },
    ]}
    onCancel={() => setOpen(false)}
    confirmation="Thank you."
  />
) : (
  <Button onClick={() => setOpen(true)}>Start a project</Button>
)`,
  ToggleGroup: `<ToggleGroup aria-label="Appearance" onChange={setTheme}>
  <Button value="dark" aria-pressed={theme === "dark"}>Dark</Button>
  <Button value="light" aria-pressed={theme === "light"}>Light</Button>
</ToggleGroup>`,
  ProgressBar: '<ProgressBar label="Project brief" value={2} max={5} />',
  Slider: '<Slider label="Grid size" value={value} max={100} onValueChange={setValue} />',
  Disclosure: `<Disclosure trigger="What we do" expanded={open} onExpandedChange={setOpen}>
  {open && <Link href="/services/branding/">Branding</Link>}
</Disclosure>`,
  VideoPlayer: `open ? (
  <VideoPlayer src="/Showreel.mp4" label="Showreel" onClose={() => setOpen(false)} />
) : (
  <Button onClick={() => setOpen(true)}>Play showreel</Button>
)`,
  Tag: '<Tag>Branding</Tag>',
  Divider: '<Divider style={{ height: 1, background: "currentColor" }} />',
  MiniCard: '<MiniCard image="/media/lars.jpg" label="Get in touch" href="/contact/" />',
  BottomRail: '<BottomRail dutch={false} pathname="/" />',
  Switch: `<Switch
  label="Language"
  options={[
    { label: "EN", name: "English", href: "/" },
    { label: "NL", name: "Nederlands", href: "/nl/" },
  ]}
  active={0}
/>`,
  SlideNavigation: '<SlideNavigation index={index} onSelect={setIndex} />',
  MenuBar: `<>
  <MenuBar
    home="/" label="Studio" icon="logo"
    open={open} onToggle={() => setOpen(!open)}
  />
  <nav id="replica-primary-menu" hidden={!open}>
    <Link href="/work/">Work</Link>
    <Link href="/contact/">Contact</Link>
  </nav>
</>`,
  StickyStack: `<StickyStack aria-label="Studio">
  <MiniCard image="/media/lars.jpg" label="Get in touch" href="/contact/" />
  <MiniCard image="/Showreel-poster.jpg" label="Showreel" href="/Showreel.mp4" />
</StickyStack>`,
  StackingPanel: `<StackingPanel>
  <SectionHeader eyebrow="Step 1" headline="Discovery" />
  <Text as="p">We start with your audience and your goals.</Text>
</StackingPanel>`,
  Card: '<Card>\n  <List label="Branding" items={["Strategy", "Identity"]} />\n</Card>',
  SectionHeader: '<SectionHeader eyebrow="Featured Work" headline="Our projects" />',
  HeroStatement: '<HeroStatement eyebrow="Our studio" headline="All in or nothing" />',
  List: '<List label="Branding" items={["Strategy", "Identity", "Campaigns"]} />',
  ListGroup: `<ListGroup>
  <List label="Branding" items={["Strategy", "Identity"]} />
  <List label="Digital" items={["Websites", "Apps"]} />
</ListGroup>`,
  DetailList: `<DetailList label="Credits">
  <DetailRow fields={["Studio", "Lama Lama"]} />
  <DetailRow fields={["Location", "Amsterdam"]} />
</DetailList>`,
  DetailRow: '<DetailRow fields={["Location", "Amsterdam"]} />',
  TeamList: `<TeamList>
  <div><Text>Alex</Text> <Text>Design</Text></div>
  <div><Text>Sam</Text> <Text>Development</Text></div>
</TeamList>`,
  ProjectEnquiry: `<ProjectEnquiry prompt="Have a project in mind?">
  <ActionGroup>
    <Link href="/contact/" variant="filled">Contact the studio</Link>
    <Link href="/work/" variant="outlined">Our work</Link>
  </ActionGroup>
</ProjectEnquiry>`,
  Callout: `<Callout message="Want to work together?">
  <MiniCard as="a" href="tel:+12025550123">Call the studio</MiniCard>
</Callout>`,
  ContactDetails: '<ContactDetails>\n  <Text>Amsterdam</Text>\n  <Link href="/contact/">Contact</Link>\n</ContactDetails>',
  Figure: '<Figure caption="Lars">\n  <Image src="/media/lars.jpg" alt="Portrait of Lars" />\n</Figure>',
  MediaGallery: `<MediaGallery aria-label="Project">
  <Image src="/media/Home01-1200x800.jpg" alt="Project overview" />
  <Image src="/media/Home02-1200x800.jpg" alt="Project detail" />
</MediaGallery>`,
  Backdrop: '<Backdrop>\n  <Image src="/Showreel-poster.jpg" alt="" />\n</Backdrop>',
};

const setup: Record<string, string> = {
  Disclosure: "const [open, setOpen] = useState(false);",
  MenuBar: "const [open, setOpen] = useState(false);",
  MultiStepForm: "const [open, setOpen] = useState(true);",
  SlideNavigation: "const [index, setIndex] = useState(0);",
  Slider: "const [value, setValue] = useState(50);",
  ToggleGroup: 'const [theme, setTheme] = useState("dark");',
  VideoPlayer: "const [open, setOpen] = useState(false);",
};

export function componentCode(type: string, id?: string) {
  const name = reactName(type);
  const body = name === "Field" && id === "project-details-textarea"
    ? '<Field label="What should we know?">\n  <TextArea name="message" rows={4} />\n</Field>'
    : examples[name];
  // Derive companion imports from the JSX so adding a child keeps the
  // snippet copyable. Components that depend on a full page get the import.
  const imports = new Set([name]);
  for (const match of body?.matchAll(/<([A-Z]\w*)\b/g) ?? []) imports.add(match[1]);
  const line = 'import { ' + [...imports].join(", ") + ' } from "@/src/components";';
  if (!body) return line;
  const state = setup[name];
  return [
    ...(state ? ['"use client";', "", 'import { useState } from "react";'] : []),
    line,
    "",
    "export function Example() {",
    ...(state ? ["  " + state] : []),
    "  return (",
    ...body.split("\n").map(row => "    " + row),
    "  );",
    "}",
  ].join("\n");
}
