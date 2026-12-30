import { collectParts, partName, type Part } from "../sections/parts";
import type { Section } from "../sections/catalog";

// A location follows the names in the live tree. Sibling order and optional
// responsive parts can change without breaking a link to a different branch.
export function locate(parts: Part[], path: string[]): Part[] {
  const branch: Part[] = [];
  for (const name of path) {
    const match = parts.find((part) => partName(part) === name);
    if (!match) return [];
    branch.push(match);
    parts = match.children;
  }
  return branch;
}

export async function prepareInstance(doc: Document, section: Section, state: string | null, signal?: AbortSignal, path: string[] = []) {
  // Use the same local preview actions for the catalog and its deep links.
  // A URL cannot supply a selector or trigger an arbitrary part.
  const press = (name: string) => {
    const pending = collectParts(doc, section);
    while (pending.length) {
      const item = pending.shift()!;
      if (partName(item) === name && item.activate) {
        item.activate();
        return;
      }
      pending.push(...item.children);
    }
  };
  const wait = async (selector: string) => {
    const deadline = Date.now() + 3000;
    while (!doc.querySelector(selector) && !signal?.aborted && Date.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, 32));
    }
    return !!doc.querySelector(selector) && !signal?.aborted;
  };
  if (section.id === "G2") {
    if (state === "services") {
      press("What We Do (Disclosure)");
      await wait('.replica-menu-services > [aria-expanded="true"]');
    }
    if (state === "brief" || state === "message" || state === "confirmation") {
      press("Start a Project (Button)");
      if (!await wait(".replica-brief__field")) return;
      const field = locate(collectParts(doc, section), path.slice(0, 2)).at(1);
      if (field && (field.component === "Field" || field.component === "Checkbox Group")) {
        field.activate?.();
        return;
      }
      if (state === "brief") return;
      for (let step = 2; step <= 5; step++) {
        press("Next (Button)");
        if (!await wait('.replica-brief__progress[aria-valuenow="' + step + '"]')) return;
      }
      if (state === "confirmation") {
        press("Submit (Button)");
        await wait(".replica-brief--message");
      }
    }
  } else if (["H2", "W2", "S8", "C3"].includes(section.id)) {
    const parts = collectParts(doc, section);
    const index = path.findIndex(name => name.endsWith(" (Project Row)"));
    const row = index >= 0 && locate(parts, path.slice(0, index + 1)).at(-1);
    if (row && row.liveOpen === false && path.at(-1) === "View (Text)") {
      const element = row.nodes[0];
      element.dispatchEvent(new MouseEvent("mouseenter"));
      const label = element.querySelector(".js-view-hover");
      const deadline = Date.now() + 1200;
      while (label && !label.getBoundingClientRect().width && !signal?.aborted && Date.now() < deadline) {
        await new Promise(resolve => setTimeout(resolve, 32));
      }
      return;
    }
    if (row && row.component === "Project Row" && row.liveOpen === false && !locate(parts, path).length) {
      row.activate?.();
    } else if (state === "project") {
      parts.find(p => p.component === "Project List")?.children[0]?.activate?.();
    } else return;
    await wait('.js-case-item[data-replica-case-state="open"]');
  } else if (section.id === "T1" && state === "camera") {
    press("Activate Camera (Button)");
    await wait('[data-replica-camera-active="true"]');
  } else if (section.id === "G4") {
    if (path.includes("Mute (Button)")) press("Unmute (Button)");
    if (state !== "paused") return;
    const player = doc.querySelector<HTMLVideoElement>(".replica-video-modal__video");
    player?.pause();
  }
}
