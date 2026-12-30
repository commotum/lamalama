import archiveProjectSeeds from "./archive-projects.json";

export type ThemeName = "dark" | "light" | "pink" | "green" | "blue" | "red";

export type Project = {
  slug: string;
  title: string;
  eyebrow: string;
  headline: string;
  summary: string;
  tags: string[];
  year: string;
  theme: ThemeName;
  hero: string;
  media: string[];
  website?: string;
  credits: Array<[string, string]>;
};

export type ProcessStep = {
  number: string;
  title: string;
  eyebrow: string;
  capabilities: string[];
  description: string;
};

export type Service = {
  slug: string;
  eyebrow: string;
  title: string;
  tags: string[];
  intro: string;
  statement: string;
  quoteRole: string;
  quote: string;
  theme: ThemeName;
  hero: string;
  featureImages: string[];
  metrics: Array<{ value: string; label: string }>;
  process: ProcessStep[];
  platformTitle: string;
  platformCopy: string;
  relatedProjects: string[];
};

export type TeamMember = {
  name: string;
  role: string;
  note: string;
  image: string;
};

export const navigation = [
  { label: "Home", href: "/" },
  { label: "Work", href: "/work/" },
  { label: "Branding", href: "/services/branding/" },
  { label: "Websites", href: "/services/websites/" },
  { label: "Marketing", href: "/services/marketing/" },
  { label: "E-commerce", href: "/services/ecommerce/" },
  { label: "About", href: "/about-us/" },
  { label: "Contact", href: "/contact/" },
] as const;

export const featuredProjects: Project[] = [
  {
    slug: "jack-and-ai",
    title: "Jack & AI",
    eyebrow: "AI content infrastructure",
    headline: "One intelligent workflow. Infinite creative momentum.",
    summary:
      "Jack & AI creates AI Content Engines by connecting the best emerging AI solutions into one intelligent workflow—built around each brand's content ambitions.",
    tags: ["Branding", "Experience", "Portfolio"],
    year: "2026",
    theme: "green",
    hero: "/media/Jackandai06-1200x800.jpg",
    media: [
      "/media/Jackandai01-960x1200.jpg",
      "/media/Jackandai05-1200x800.jpg",
      "/media/Jackandai03-960x1200.jpg",
      "/media/Jackandai06-1200x800.jpg",
      "/media/Jackandai02-960x1200.jpg",
      "/media/Jackandai07-1200x800.jpg",
    ],
    website: "https://jackandai.com/",
    credits: [
      ["Strategy", "Lama Lama × Jack & AI"],
      ["Design", "Lama Lama"],
      ["Development", "Lama Lama"],
    ],
  },
  {
    slug: "moov",
    title: "Moov",
    eyebrow: "Movement made sustainable",
    headline: "Real change starts with one step, then another.",
    summary:
      "Moov is a movement brand redefining fitness through sustainable routines. We created a new positioning and visual identity around progress that lasts.",
    tags: ["Branding", "Corporate"],
    year: "2026",
    theme: "blue",
    hero: "/media/lamalama-moov-branding-04-1200x800.jpg",
    media: [
      "/media/lamalama-moov-branding-09-960x1200.jpg",
      "/media/lamalama-moov-branding-04-1200x800.jpg",
      "/media/lamalama-moov-branding-16-960x1200.jpg",
      "/media/lamalama-moov-branding-03-1200x800.jpg",
      "/media/lamalama-moov-branding-15-960x1200.jpg",
      "/media/lamalama-moov-branding-02-1200x800.jpg",
      "/media/lamalama-moov-branding-13-960x1200.jpg",
      "/media/lamalama-moov-branding-01-1200x800.jpg",
    ],
    credits: [
      ["Brand strategy", "Lama Lama"],
      ["Visual identity", "Lama Lama"],
      ["Digital design", "Lama Lama"],
    ],
  },
  {
    slug: "gardeners",
    title: "Gardeners",
    eyebrow: "Growing ideas together",
    headline: "A living identity for people who make things flourish.",
    summary:
      "A warm, tactile digital identity that gives Gardeners room to grow, communicate and turn ambitious ideas into visible momentum.",
    tags: ["Branding", "Digital", "Experience"],
    year: "2026",
    theme: "pink",
    hero: "/media/Gardners01-1-1200x800.jpg",
    media: [
      "/media/Gardners02-1-960x1200.jpg",
      "/media/Gardners01-1-1200x800.jpg",
      "/media/Gardners03-1-1200x800.jpg",
      "/media/concept-004-960x1200.png",
    ],
    credits: [
      ["Positioning", "Lama Lama"],
      ["Identity", "Lama Lama"],
      ["Experience", "Lama Lama"],
    ],
  },
  {
    slug: "neurons-lab",
    title: "Neurons Lab",
    eyebrow: "Applied AI, made human",
    headline: "Complex technology with a pulse people can feel.",
    summary:
      "A sharper brand and digital platform for an AI engineering company that turns ambitious machine-learning ideas into useful products.",
    tags: ["Branding", "Website", "Technology"],
    year: "2026",
    theme: "blue",
    hero: "/media/NeuronsLab-002-1-1200x800.jpg",
    media: [
      "/media/NeuronsLab-001-1-960x1200.jpg",
      "/media/NeuronsLab-002-1-1200x800.jpg",
      "/media/NeuronsLab-003-1-1200x800.jpg",
      "/media/concept-002-960x1200.png",
    ],
    credits: [
      ["Brand design", "Lama Lama"],
      ["UX/UI", "Lama Lama"],
      ["Creative development", "Lama Lama"],
    ],
  },
  {
    slug: "prazeres-united",
    title: "Prazeres United",
    eyebrow: "Football, culture, Lisbon",
    headline: "A club identity built for the whole neighbourhood.",
    summary:
      "Prazeres United brings football and culture onto the same pitch. The identity feels local, expressive and ready for match day or every day.",
    tags: ["Branding", "Culture", "Community"],
    year: "2026",
    theme: "red",
    hero: "/media/PZR-003-1200x800.jpg",
    media: [
      "/media/PZR-001-960x1200.jpg",
      "/media/PZR-002-1200x800.jpg",
      "/media/PZR-005-960x1200.jpg",
      "/media/PZR-003-1200x800.jpg",
      "/media/PZR-004-1200x800.jpg",
      "/media/PZR-006-1200x800.jpg",
    ],
    credits: [
      ["Creative direction", "Lama Lama"],
      ["Identity system", "Lama Lama"],
      ["Campaign", "Lama Lama"],
    ],
  },
  {
    slug: "home-agency",
    title: "Home",
    eyebrow: "Social-first creative agency",
    headline: "A digital home for culture-moving creative work.",
    summary:
      "We are Home: a social-first creative agency based in Amsterdam. The portfolio makes its energy immediate and keeps the work in motion.",
    tags: ["Branding", "Corporate", "Portfolio"],
    year: "2026",
    theme: "pink",
    hero: "/media/Home03-1200x800.jpg",
    media: [
      "/media/Home09-960x1200.jpg",
      "/media/Home07-960x1200.jpg",
      "/media/Home08-1200x800.jpg",
      "/media/Home02-1200x800.jpg",
      "/media/Home04-1200x800.jpg",
      "/media/Home06-960x1200.jpg",
      "/media/Home01-1200x800.jpg",
      "/media/Home05-1200x800.jpg",
    ],
    website: "https://home.agency/",
    credits: [
      ["Art direction", "Lama Lama"],
      ["Digital design", "Lama Lama"],
      ["Development", "Lama Lama"],
    ],
  },
  {
    slug: "ajax",
    title: "Ajax",
    eyebrow: "Built for Amsterdam",
    headline: "A digital experience worthy of the badge.",
    summary:
      "A confident, motion-led experience that brings club history, modern culture and unmistakable Amsterdam attitude into one system.",
    tags: ["Digital", "Experience", "Sport"],
    year: "2026",
    theme: "red",
    hero: "/media/Cinekid01-1-960x1200.jpg",
    media: [
      "/media/concept-001-1200x675.png",
      "/media/concept-002-960x1200.png",
      "/media/concept-003-1200x675.png",
      "/media/concept-004-960x1200.png",
      "/media/concept-005-1200x675.png",
      "/media/concept-006-960x1200.png",
    ],
    credits: [
      ["Strategy", "Lama Lama"],
      ["Design", "Lama Lama"],
      ["Motion", "Lama Lama"],
    ],
  },
];

const projectThemes: ThemeName[] = ["green", "pink", "blue", "red", "light", "dark"];

export const projects: Project[] = archiveProjectSeeds.map((seed, index) => {
  const detailed = featuredProjects.find((project) => project.slug === seed.slug);
  if (detailed) return detailed;
  const archiveExtension = seed.hero.toLowerCase().endsWith(".png") ? "png" : "jpg";
  return {
    slug: seed.slug,
    title: seed.title,
    eyebrow: seed.tags.join(" · ") || "Selected work",
    headline: seed.summary,
    summary: seed.summary,
    tags: seed.tags,
    year: "2026",
    theme: projectThemes[index % projectThemes.length],
    hero: `/media/archive/${seed.slug}.${archiveExtension}`,
    media: [`/media/archive/${seed.slug}.${archiveExtension}`],
    website: "website" in seed ? seed.website : undefined,
    credits: [["Creative partner", "Lama Lama"]],
  } satisfies Project;
});

const brandingProcess: ProcessStep[] = [
  {
    number: "01",
    title: "Discover",
    eyebrow: "Where brands are born",
    capabilities: ["Brand Discovery", "Positioning", "Stakeholder Research"],
    description:
      "We explore who you are, what you stand for and what makes you different. Interviews, market context and internal insights. We build a clear picture before we design a single thing.",
  },
  {
    number: "02",
    title: "Define",
    eyebrow: "Where clarity meets concept",
    capabilities: ["Brand Strategy", "Messaging Framework", "Creative Direction"],
    description:
      "We craft your brand strategy and creative concept: your story, your voice, your visual direction. Sharp thinking meets bold intent.",
  },
  {
    number: "03",
    title: "Design",
    eyebrow: "Where the magic clicks",
    capabilities: ["Visual Identity", "Logo Design", "Motion Branding", "UI Brand Kits"],
    description:
      "Logo. Colours. Typography. Motion. From big visuals to tiny details, we build a distinctive identity that feels like you and only you.",
  },
  {
    number: "04",
    title: "Deliver",
    eyebrow: "Where it all comes together",
    capabilities: ["Brand Guidelines", "Toolkits & Templates", "Motion/Design Assets"],
    description:
      "We package your brand into a scalable system: guidelines, assets, templates and examples. Ready to use, easy to apply across every team and touchpoint.",
  },
];

const websiteProcess: ProcessStep[] = [
  {
    number: "01",
    title: "Define",
    eyebrow: "Where it starts to click",
    capabilities: ["Digital Strategy", "UX Research", "Information Architecture", "Wireframing"],
    description:
      "We start with your goals, users and story. From wireframes to architecture we map the structure before we even think about colours.",
  },
  {
    number: "02",
    title: "Design",
    eyebrow: "Where form meets feel",
    capabilities: ["UI/UX Design", "Interactive Prototypes", "Motion & Micro-Interactions", "Responsive Design"],
    description:
      "Here’s where the magic kicks in. We turn UX into UI, motion into emotion, and pixels into purpose—tailored for every screen, smooth in every scroll.",
  },
  {
    number: "03",
    title: "Build",
    eyebrow: "Where dev goes full creative",
    capabilities: ["Front-end Development", "CMS Implementation", "Performance Optimization", "Motion Development"],
    description:
      "Our front-end devs and back-end brains bring everything to life. Fast, scalable, SEO-friendly and future-proof. Always in sync with the brand.",
  },
  {
    number: "04",
    title: "Grow",
    eyebrow: "Where launch is just the beginning",
    capabilities: ["Conversion Rate Optimization", "Ongoing Support", "SEO & Analytics", "Content Iteration"],
    description:
      "We track, test and fine-tune your site post-launch. From A/B tests to performance upgrades, this is where experience turns into impact.",
  },
];

const ecommerceProcess: ProcessStep[] = [
  {
    number: "01",
    title: "Define",
    eyebrow: "Where selling gets strategic",
    capabilities: ["E-commerce Strategy", "Buyer Personas", "Information Architecture", "Feature Planning"],
    description:
      "We map the brand, goals, audiences and products. What are we selling, to whom, and how do we get them to say yes?",
  },
  {
    number: "02",
    title: "Design",
    eyebrow: "Where the scroll becomes the sale",
    capabilities: ["UI/UX Design", "Interactive Prototypes", "Mobile & Motion Design", "Shopify Design Systems"],
    description:
      "From homepage to product detail: we create conversion-driven designs that look high-end and feel intuitive. Mobile-first, motion-rich and full of brand energy.",
  },
  {
    number: "03",
    title: "Build",
    eyebrow: "Where performance meets platform",
    capabilities: ["Shopify Development", "Shopify Plus", "Checkout Optimisation"],
    description:
      "We develop custom Shopify storefronts with performance in mind: fast, SEO-friendly and flexible. From themes to headless, we’ve got you.",
  },
  {
    number: "04",
    title: "Grow",
    eyebrow: "Where carts turn into customers",
    capabilities: ["Conversion Rate Optimization", "Email & Loyalty", "Retargeting & Performance Marketing", "Funnel Tracking & A/B Testing"],
    description:
      "Post-launch, we help you scale with smart marketing, CRO and retention tactics. Test, tweak, grow and sell again.",
  },
];

const marketingProcess: ProcessStep[] = [
  {
    number: "01",
    title: "Strategy",
    eyebrow: "What drives our growth",
    capabilities: ["Marketing Strategy", "Campaign Planning", "Channel Mix"],
    description:
      "Growth without direction is just noise. We dig into your goals, users, numbers and niche, then map where the real leverage lives.",
  },
  {
    number: "02",
    title: "Data",
    eyebrow: "What brings the click",
    capabilities: ["Copywriting for Ads", "Landing Pages", "Email Marketing"],
    description:
      "Can’t measure it? Can’t grow it. We build solid setups with real insight, from event tracking to server-side logic and patterns that matter.",
  },
  {
    number: "03",
    title: "Channels",
    eyebrow: "What sharpens the edge",
    capabilities: ["CRO", "Paid Media", "A/B Testing"],
    description:
      "Not every channel is for every brand. We design the right mix for your funnel, from performance and retention to connected B2B lead engines.",
  },
  {
    number: "04",
    title: "SEO & AI",
    eyebrow: "What makes us smile",
    capabilities: ["SEO Strategy", "AI Content Systems", "Search & AI Insights"],
    description:
      "Visibility is shifting. We use AI to strengthen SEO, sharpen insights and scale content so brands show up where decisions happen.",
  },
  {
    number: "05",
    title: "E-commerce",
    eyebrow: "What drives growth",
    capabilities: ["Performance Marketing", "Commerce Builds", "Retention & Growth"],
    description:
      "From custom Shopify stacks to enterprise-ready app flows, we build systems that scale with sharp design, solid data and seamless marketing.",
  },
  {
    number: "06",
    title: "Growth that doesn’t quit",
    eyebrow: "Where growth compounds",
    capabilities: ["CRO & Experimentation", "Funnel & UX Optimization", "Email & Lifecycle Flows"],
    description:
      "Launch is not the finish line. We analyse, tweak and test continuously—whatever moves the needle.",
  },
];

export const services: Service[] = [
  {
    slug: "branding",
    eyebrow: "Not just seen. Felt.",
    title: "Building brands people feel.",
    tags: ["Strategy", "Identity", "Guidelines"],
    intro:
      "We craft brands with soul, shape and sharpness. Identities that hit the heart and hold their ground. No stock stories, no safe colours—just character built to connect and last.",
    statement:
      "From first impression to full expression, we design visual identities that tell your story, shape perception and grow with you.",
    quoteRole: "Creative director",
    quote:
      "A strong brand goes beyond visuals. We build identities with clarity, character and consistency—recognisable, memorable and impossible to ignore.",
    theme: "pink",
    hero: "/media/lamalama-moov-branding-02-1200x800.jpg",
    featureImages: [
      "/media/lamalama-moov-branding-09-960x1200.jpg",
      "/media/lamalama-moov-branding-04-1200x800.jpg",
    ],
    metrics: [
      { value: "+38%", label: "increase in brand recall" },
      { value: "4×", label: "faster time-to-concept" },
      { value: "−50%", label: "fewer design inconsistencies" },
      { value: "+62%", label: "recognition among new audiences" },
      { value: "+21%", label: "customer trust metrics" },
    ],
    process: brandingProcess,
    platformTitle: "We don’t stop at a logo and a vibe.",
    platformCopy:
      "We build complete brand systems: consistent, flexible and future-proof. Typography, motion, tone of voice, toolkits and every use case in between.",
    relatedProjects: ["moov", "gardeners", "home-agency"],
  },
  {
    slug: "websites",
    eyebrow: "Scroll-stopping sites. Motion-first experiences.",
    title: "Designed to feel. Built to perform.",
    tags: ["UI/UX", "Motion", "Development"],
    intro:
      "Your website isn’t just a page, it’s the stage. We design and develop digital experiences that capture attention, guide users and drive action. Smooth in motion. Sharp in function. Built to feel, and built to convert.",
    statement:
      "From first scroll to final click, we bring strategy, design and code together into one seamless whole. Whether it’s a brand site, a digital product or an interactive story, our sites look stunning, load fast and guide users like it’s second nature.",
    quoteRole: "Operational manager",
    quote:
      "Every digital experience should feel effortless. We combine strategy, design and development to create websites that not only look sharp, but actually perform under pressure.",
    theme: "blue",
    hero: "/media/Home08-1200x800.jpg",
    featureImages: ["/media/Home09-960x1200.jpg", "/media/Home03-1200x800.jpg"],
    metrics: [
      { value: "−41%", label: "Bounce rate" },
      { value: "< 1.6s", label: "Load time" },
      { value: "+78%", label: "Engagement duration" },
      { value: "+35%", label: "Conversion uplift" },
      { value: "+46%", label: "Return visits" },
      { value: "98%", label: "Mobile responsiveness score" },
      { value: "+62%", label: "Design system reusability" },
      { value: "94", label: "PageSpeed Insights" },
    ],
    process: websiteProcess,
    platformTitle: "Where story meets structure",
    platformCopy:
      "Every experience starts with a clear narrative and user journey. We create sites that communicate, guide and convert while staying true to the brand.",
    relatedProjects: ["jack-and-ai", "neurons-lab", "home-agency"],
  },
  {
    slug: "marketing",
    eyebrow: "Performance minds. Conversion focus.",
    title: "Marketing that actually moves.",
    tags: ["Growth", "Conversion", "Data"],
    intro:
      "We don’t believe in being everywhere, just in being exactly where it works. No empty clicks—only smart moves that stack up over time.",
    statement:
      "Sharp targeting, clever funnels and relentless optimisation, backed by insights that matter. No vanity metrics. Just performance that performs.",
    quoteRole: "Marketing director",
    quote:
      "Great marketing creates momentum, moves people and turns attention into measurable growth for brands ready to scale.",
    theme: "green",
    hero: "/media/NeuronsLab-002-1-1200x800.jpg",
    featureImages: [
      "/media/NeuronsLab-001-1-960x1200.jpg",
      "/media/NeuronsLab-003-1-1200x800.jpg",
    ],
    metrics: [
      { value: "4.2%", label: "Conversion Rate" },
      { value: "38%", label: "Average Order Value" },
      { value: "22%", label: "Customer Retention Rate" },
      { value: "+48% YOY", label: "Cart Abandonment Rate" },
      { value: "31%", label: "Revenue Growth" },
      { value: "3.6%", label: "Repeat Purchase Rate" },
      { value: "60 / 40%", label: "Mobile Conversion Rate" },
      { value: "3M 42S", label: "Time on Site" },
      { value: "41%", label: "Email Open Rate" },
    ],
    process: marketingProcess,
    platformTitle: "We test ideas until they become results",
    platformCopy:
      "From channel strategy to full-funnel execution, we build marketing campaigns that scale with your ambitions. Every click has a purpose and every decision is driven by insight.",
    relatedProjects: ["prazeres-united", "jack-and-ai", "gardeners"],
  },
  {
    slug: "ecommerce",
    eyebrow: "Shopify shops with brand energy and conversion focus.",
    title: "Crafting eCommerce that actually converts.",
    tags: ["Shopify", "Brand-driven", "Conversion"],
    intro:
      "At Lama Lama, we create digital flagships that look sharp, move fast and help brands grow. With years of experience in design, dev and eCommerce, we know how to turn Shopify into something that feels anything but standard.",
    statement:
      "Whether you're launching a brand or scaling to enterprise level, we build Shopify experiences that stand out and sell better. Design that pulls people in. Structure that guides. Tech that gets out of the way.",
    quoteRole: "Logic developer",
    quote:
      "Strong ecommerce is built around behavior, not just products. We create fast, frictionless shopping experiences designed to convert visitors into loyal customers.",
    theme: "red",
    hero: "/media/PZR-006-1200x800.jpg",
    featureImages: ["/media/PZR-005-960x1200.jpg", "/media/PZR-003-1200x800.jpg"],
    metrics: [
      { value: "+36%", label: "Conversion rate" },
      { value: "+22%", label: "Avg. order value" },
      { value: "< 1.5s", label: "Page speed" },
      { value: "−27%", label: "Cart abandonment drop" },
      { value: "74%", label: "Mobile sessions" },
      { value: "+38%", label: "Repeat customers" },
      { value: "+29%", label: "Checkout completion" },
      { value: "+41%", label: "Email revenue lift" },
    ],
    process: ecommerceProcess,
    platformTitle: "From first click to loyal customer",
    platformCopy:
      "Whether it’s launching your first product or rebuilding your entire store, we bring branding and buying together in one seamless experience. Design meets conversion, strategy meets speed.",
    relatedProjects: ["moov", "home-agency", "prazeres-united"],
  },
];

export const clientLogos = [
  "achmea.png",
  "Cupra.png",
  "BUMA.png",
  "Sony.png",
  "Van-Doorne.png",
  "DSM.png",
  "Amsterdam.png",
];

export const values = [
  {
    number: "01",
    title: "Think wild, craft sharp",
    copy:
      "Creativity needs space to roam and sharp minds to shape it. We go big, weird and bold before going surgical: freedom with focus.",
  },
  {
    number: "02",
    title: "Keep it human",
    copy:
      "We care about the craft and the people behind it. No drama, no ego—just good humans doing great work together.",
  },
  {
    number: "03",
    title: "Impact with heart",
    copy:
      "We focus on outcomes that matter, learn fast and refine. If it does not create real change, it is just empty pixels.",
  },
  {
    number: "04",
    title: "Everything we got",
    copy:
      "If we say yes, we bring it all: brain, heart and pixels. That is how we keep the bar high and the vibe light.",
  },
];

export const teamMembers: TeamMember[] = [
  {
    name: "Abel Schupp",
    role: "Creative developer",
    note: "Die doet de deur dicht",
    image: "/media/team/abel-schupp.png",
  },
  {
    name: "Mark de Vries",
    role: "Technical director",
    note: "Talks to machines daily",
    image: "/media/team/mark-de-vries.png",
  },
  {
    name: "Nick Castricum",
    role: "Marketeer",
    note: "Plays campaigns and harmonica",
    image: "/media/nick-799x1200.jpg",
  },
  {
    name: "Zaid el Boustani",
    role: "Digital designer",
    note: "Good taste. Better dog.",
    image: "/media/zaid-877x1200.jpg",
  },
  {
    name: "Isabelle Smits",
    role: "Project manager",
    note: "Calendar full. Restaurant booked.",
    image: "/media/team/isabelle-smits.jpg",
  },
  {
    name: "Lars Koelman",
    role: "Managing Director",
    note: "Nose for branding",
    image: "/media/lars.jpg",
  },
  {
    name: "Jort Boot",
    role: "Creative director",
    note: "I grab salmon with my fingers",
    image: "/media/team/jort-boot.jpg",
  },
  {
    name: "Tim Koree",
    role: "Creative developer",
    note: "Climbs things. Builds things.",
    image: "/media/team/tim-koree.jpg",
  },
  {
    name: "Daan Verboom",
    role: "Performance marketeer",
    note: "Dana Banana",
    image: "/media/team/daan-verboom.jpg",
  },
  {
    name: "Jarno Klaver",
    role: "Marketeer",
    note: "Surfing the internet",
    image: "/media/team/jarno-klaver.jpg",
  },
  {
    name: "Edwin Fennema",
    role: "Backend Developer",
    note: "Backend and snack specialist",
    image: "/media/team/edwin-fennema.jpg",
  },
  {
    name: "Lisa Stegers",
    role: "General Manager",
    note: "Professional problem solver",
    image: "/media/team/lisa-stegers.jpg",
  },
  {
    name: "Bo Hofsté",
    role: "Designer",
    note: "Future design weapon",
    image: "/media/team/bo-hofste.jpg",
  },
  {
    name: "Daan Ketelaars",
    role: "Creative Developer",
    note: "Builds pixels. Lost a tooth",
    image: "/media/team/daan-ketelaars.jpg",
  },
  {
    name: "Jake Posthouwer",
    role: "Digital designer",
    note: "Certified tuna addict",
    image: "/media/team/jake-posthouwer.png",
  },
  {
    name: "Michel Wassing",
    role: "Frontend developer",
    note: "Usually found near Edwin",
    image: "/media/team/michel-wassing.jpg",
  },
  {
    name: "Tatum Krijvenaar",
    role: "Project manager",
    note: "Keeps everything together",
    image: "/media/team/tatum-krijvenaar.jpg",
  },
];

export const awards = [
  ["ADCN", "Silver lamp", "1×"],
  ["Lovie", "Silver", "1×"],
  ["Awwwards", "Agency of the Year", "4× nomination"],
  ["Awwwards", "Site of the Month", "3× nomination"],
  ["Awwwards", "Site of the Day", "9×"],
  ["Awwwards", "Developer Award", "15×"],
  ["Awwwards", "Mobile Excellence", "14×"],
  ["CSS Design", "Website of the Day", "3×"],
  ["FWA", "Site of the Day", "5×"],
] as const;

export function getProject(slug: string) {
  const canonicalSlug = slug === "jack-ai" ? "jack-and-ai" : slug === "10-10" ? "10-out-of-10" : slug === "bisque" ? "bisque-golf" : slug;
  return projects.find((project) => project.slug === canonicalSlug);
}

export function getService(slug: string) {
  return services.find((service) => service.slug === slug);
}
