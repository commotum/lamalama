import { pixelIcons, pixelPath } from "@/src/data/pixel-icons";

type PixelName = keyof typeof pixelIcons;

export function pixelSvg(name: PixelName, size: number) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 12 12" fill="currentColor"><path d="${pixelPath(name)}"/></svg>`;
}

export function Pixel({ name = "logo", size = 28, frame = false }: { name?: PixelName; size?: number; frame?: boolean }) {
  return (
    <svg width={size} height={size} viewBox={name === "logo" && !frame ? "2 2 8 8" : "0 0 12 12"} fill="currentColor" aria-hidden="true">
      <path d={pixelPath(name)} />
    </svg>
  );
}

const paths = {
  panel: "M3 4h18v16H3z M9 4v16",
  menu: "M3 5h18 M3 12h18 M3 19h18",
  search: "M17 10.5a6.5 6.5 0 1 1-13 0 6.5 6.5 0 1 1 13 0Zm-1.8 4.7 5 5",
  arrow: "M5 19 19 5M5 5h14v14",
  right: "M3 12h18m-7-7 7 7-7 7",
  left: "M21 12H3m7 7-7-7 7-7",
  back: "m15 5-7 7 7 7",
  next: "m9 5 7 7-7 7",
  down: "m5 9 7 7 7-7",
  grid: "M3 3h7v7H3z M14 3h7v7h-7z M3 14h7v7H3z M14 14h7v7h-7z",
  list: "M3 5h18M3 12h18M3 19h18",
  tree: "M3 3h6v5H3z M14 10h7v4h-7z M14 18h7v4h-7z M6 8v12h8 M6 12h8",
  library: "M3 20V4h4v16z M10 4h3v16h-3z M16 4l3-.5 2.8 16-3 .5z",
  stack: "m2 7 10-5 10 5-10 5z M2 12l10 5 10-5 M2 17l10 5 10-5",
  box: "m3.5 7 8.5-5 8.5 5v10L12 22l-8.5-5zM12 22V12L3.5 7M12 12l8.5-5M8 4.5l8.5 5",
  code: "m7 6-6 6 6 6 M17 6l6 6-6 6M14 3l-4 18",
  colors: "M17.4 8a5.4 5.4 0 1 1-10.8 0 5.4 5.4 0 1 1 10.8 0ZM13.5 15a5.4 5.4 0 1 1-10.8 0 5.4 5.4 0 1 1 10.8 0ZM21.3 15a5.4 5.4 0 1 1-10.8 0 5.4 5.4 0 1 1 10.8 0Z",
  typography: "M2 19 8 4l6 15M4 14h8m4-3q6-3 6 2v6m0-5q-7-1-6 3t6 0",
  spacing: "M3 4v16M21 4v16M6 12h12M9 9l-3 3 3 3M15 9l3 3-3 3",
  columns: "M3 4h18v16H3zM9 4v16m6-16v16",
  shapes: "M12 2 7 10h10zM3 14h7v7H3zM21 17.5a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0Z",
  sun: "M17 12a5 5 0 1 1-10 0 5 5 0 0 1 10 0ZM12 1v3M12 20v3M1 12h3M20 12h3M4 4l2 2M18 18l2 2M4 20l2-2M18 6l2-2",
  moon: "M20.8 14A9.2 9.2 0 0 1 10 3.2 9 9 0 1 0 20.8 14Z",
  close: "m5 5 14 14M19 5 5 19",
  cursor: "m4 3 17 8-8 2-2 8z",
  navigation: "M21 3 3 11l7.5 2.5L13 21z",
  text: "M4 4h16v16H4z M8 9h8m-8 4h8m-8 4h4",
  input: "M9 6H3v12h6 M15 6h6v12h-6M10 3h4M12 3v18M10 21h4",
  image: "M3 4h18v16H3zM3 17l5-5 4 4 4-5 5 5M16 8a1 1 0 1 1-2 0 1 1 0 0 1 2 0Z",
  rows: "M3 4h18v6H3z M3 14h18v6H3z",
  check: "m4 12 5 5L20 6",
  copy: "M8 8h12v13H8zM15 5V3H3v12h2",
  reset: "M4 4v6h6M4 10a8.5 8.5 0 1 1 1 7",
  expand: "M3 9V3h6 M15 3h6v6 M21 15v6h-6 M9 21H3v-6",
  shrink: "M9 3v6H3 M15 3v6h6M21 15h-6v6 M3 15h6v6",
  monitor: "M2 4h20v13H2z M12 17v4M8 21h8",
  phone: "M6 2h12v20H6z M11 19h2",
  tablet: "M4 2h16v20H4z M11 19h2",
  link: "m10 7 2-2a5 5 0 0 1 7 7l-3 3a5 5 0 0 1-7 0m5 2-2 2a5 5 0 0 1-7-7l3-3a5 5 0 0 1 7 0",
  play: "M6 3v18l14-9z",
  add: "M3 12h18M12 3v18",
  subtract: "M3 12h18",
  sliders: "M4 7h4m4 0h8M4 17h8m4 0h4M8 5h4v4H8zM12 15h4v4h-4z",
  download: "M12 2v13 M7 10l5 5 5-5M3 15v6h18v-6",
};

export type IconName = keyof typeof paths;

export function Icon({ name, size = 18 }: { name: IconName; size?: number }) {
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round">
      <path d={paths[name]} />
    </svg>
  );
}
