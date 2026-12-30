export const deckTabs = [
  { label: "Welcome", image: "/media/welcome.jpg" },
  { label: "Who we are", image: "/media/who-we-are.jpg" },
  { label: "What we do", image: "/media/what-we-do.jpg" },
  { label: "Our vibe", image: "/media/our-vibe.jpg" },
  { label: "Core values", image: "/media/core-values.jpg" },
  { label: "What we believe", image: "/media/what-we-believe.jpg" },
  { label: "The work", image: "/media/Cinekid01-960x1200.jpg" },
  { label: "Awards", image: "/media/awards.jpg" },
  { label: "Clients", image: "/media/clients-1.jpg" },
  { label: "Let's talk", image: "/media/lets-talk-1.jpg" },
] as const;

export const slideLabels = deckTabs.map(tab => tab.label.replace("'", "’"));
