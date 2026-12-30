import type { Part } from "./parts";

function bounds(part: Part) {
  const boxes = part.nodes.map((node) => {
    const box = node.getBoundingClientRect();
    if (part.mode === "strip") {
      const media = Array.from(node.querySelectorAll(".js-image-item"), (item) => item.getBoundingClientRect())
        .filter((item) => item.width && item.right > box.left && item.left < node.ownerDocument.defaultView!.innerWidth);
      if (media.length) return {
        left: Math.max(box.left, Math.min(...media.map((item) => item.left))),
        top: Math.min(...media.map((item) => item.top)),
        right: Math.min(node.ownerDocument.defaultView!.innerWidth, Math.max(...media.map((item) => item.right))),
        bottom: Math.max(...media.map((item) => item.bottom)),
      };
    }
    if (part.mode === "divider") return { ...box.toJSON(), bottom: box.top + 1 };
    if (part.mode !== "text" && part.mode !== "button-plus" && part.mode !== "button-label") return box;
    const range = node.ownerDocument.createRange();
    const source = node.querySelector(".js-text-container:not(.js-animation-target)") ?? node;
    range.selectNodeContents(source);
    const line = source.firstChild;
    if (line?.nodeType === Node.TEXT_NODE && part.mode !== "text") {
      const mark = (line.textContent ?? "").match(/\(\s*\+\s*\)\s*$/);
      if (mark?.index !== undefined) {
        if (part.mode === "button-plus") range.setStart(line, mark.index);
        else range.setEnd(line, mark.index);
      }
    }
    const text = range.getBoundingClientRect();
    return text.width ? text : box;
  });
  const x = Math.min(...boxes.map((box) => box.left));
  const y = Math.min(...boxes.map((box) => box.top));
  const width = Math.max(...boxes.map((box) => box.right)) - x;
  const height = Math.max(...boxes.map((box) => box.bottom)) - y;
  return { x, y, width, height };
}

// A full-screen subject cannot be isolated with a rectangular aperture.
// Fade the other branches of the composition, leaving its material intact.
function isolateLayer(node: Element) {
  const others: Element[] = [];
  let current: Element | null = node;
  while (current?.parentElement && !current.matches(".section-frame")) {
    for (const sibling of current.parentElement.children) {
      if (sibling !== current) {
        sibling.setAttribute("data-spot-dim", "");
        others.push(sibling);
      }
    }
    current = current.parentElement;
  }
  node.setAttribute("data-spot-layer", "");
  return () => {
    others.forEach((other) => other.removeAttribute("data-spot-dim"));
    node.removeAttribute("data-spot-layer");
  };
}

// The narrow layouts use native horizontal scrolling for both photo strips
// and pitchdeck columns. Pick their actual scrollport, even when the selected
// column is a group or a single photograph is wider than the device.
function horizontalScroller(node: Element) {
  const view = node.ownerDocument.defaultView!;
  for (let parent = node.parentElement; parent && !parent.matches(".section-frame"); parent = parent.parentElement) {
    if (parent.scrollWidth <= parent.clientWidth) continue;
    if (parent.matches(".js-inner-container, .js-content-slider, .js-work-categories") ||
        ["auto", "scroll"].includes(view.getComputedStyle(parent).overflowX)) return parent;
  }
  return null;
}

export function spotlight(part: Part) {
  const node = part.nodes[0];
  const doc = node.ownerDocument;
  const view = doc.defaultView!;
  if (part.mode === "background" || part.mode === "layer") return isolateLayer(node);

  // Bring offscreen rows and slides into the aperture without losing the
  // visitor's place. All coordinates are measured in the iframe's own pixels.
  const scroller = node.closest<HTMLElement>(".ll-scroller, .replica-menu__scroll, .replica-brief__fields, .replica-pitchdeck__thumbs");
  const original = scroller?.scrollTop ?? 0;
  const { innerWidth: w, innerHeight: h } = view;
  const start = bounds(part);
  if (scroller) {
    const viewport = scroller.getBoundingClientRect();
    const inFrame = start.y >= viewport.top && start.y + start.height <= viewport.bottom;
    if (!inFrame) scroller.scrollTop += start.y - viewport.top - Math.max(0, (viewport.height - start.height) / 2);
  }

  const slider = horizontalScroller(node);
  const originalX = slider?.scrollLeft ?? 0;
  const strip = node.closest<HTMLElement>(".js-marquee-container, .js-image-slider, .js-highlighted-images, .js-swiper > div");
  const offset = strip?.style.translate;
  const clip = strip?.style.clipPath;
  if (slider && part.nodes.every((item) => slider.contains(item))) {
    const area = slider.getBoundingClientRect();
    if (start.x < area.left || start.x + start.width > area.right) {
      slider.scrollLeft += start.x - area.left - (area.width - start.width) / 2;
    }
  } else if (strip && strip !== node && part.nodes.length === 1 && start.width < w && (start.x < 0 || start.x + start.width > w)) {
    const thumbnails = strip.matches(".js-highlighted-images");
    const area = (thumbnails ? strip : strip.parentElement!).getBoundingClientRect();
    const middle = (Math.max(0, area.left) + Math.min(area.right, w)) / 2;
    const shift = Math.round(middle - start.x - start.width / 2);
    strip.style.translate = shift + "px 0";
    // Keep any displaced earlier tiles out of the row title. Negative right
    // insets preserve the original bleed to the edge of the frame.
    if (thumbnails) strip.style.clipPath = `inset(0 ${area.right + shift - w}px 0 ${-shift}px)`;
  }
  const glyph = node.matches(".replica-pixel-glyph, .replica-menu-child-dot") ? node as HTMLElement : null;
  const opacity = glyph?.style.opacity;
  if (glyph) glyph.style.opacity = "1";
  const member = node.closest(".js-member-item");
  member?.dispatchEvent(new MouseEvent("mouseenter"));
  // Replay the replica's own hover when inspecting the stack. Isolating a
  // single thumbnail must also uncover the layers behind the front image.
  const deck = node.closest(".js-open-pitchdeck-sticky");
  const thumbnail = deck && part.nodes.length === 1 && node.matches(".js-image") ? node : null;
  if (thumbnail) thumbnail.setAttribute("data-spot-thumbnail", "");
  else deck?.dispatchEvent(new MouseEvent("mouseenter"));
  const light = doc.createElement("div");
  light.className = "section-spotlight";
  light.setAttribute("aria-hidden", "true");
  doc.body.append(light);

  // A panel keeps the same margin on every side, even across a narrow gap
  // between cards. Only the edge of the frame can cut the spotlight short.
  const inset = part.mode === "separate" || part.mode === "panel"
    ? parseFloat(view.getComputedStyle(doc.documentElement).fontSize) / 2 : 0;

  function padded(rect: ReturnType<typeof bounds>) {
    const gap = inset || Math.min(22, Math.max(5, rect.height * .08));
    return {
      left: Math.max(0, rect.x - gap),
      right: Math.min(w, rect.x + rect.width + gap),
      top: Math.max(0, rect.y - gap),
      bottom: Math.min(h, rect.y + rect.height + gap),
    };
  }

  function place() {
    // The Menu Bar and Mini Card are physically separate. Cut one hole
    // per item so that the background between them remains dim.
    if (part.mode === "separate" && part.nodes.length > 1) {
      const holes = part.nodes.map((element) => {
        const { left, right, top, bottom } = padded(element.getBoundingClientRect());
        const r = inset / 2; // Same .25rem corners as a single spotlight.
        const corner = `A${r} ${r} 0 0 1`;
        return `M${left + r} ${top}H${right - r}${corner} ${right} ${top + r}` +
          `V${bottom - r}${corner} ${right - r} ${bottom}` +
          `H${left + r}${corner} ${left} ${bottom - r}` +
          `V${top + r}${corner} ${left + r} ${top}Z`;
      });
      light.classList.add("section-spotlight--split");
      light.style.clipPath = `path(evenodd, "M-1 -1H${w + 1}V${h + 1}H-1Z${holes.join("")}")`;
      return;
    }
    const { left, right, top, bottom } = padded(bounds(part));
    Object.assign(light.style, {
      left: left + "px", top: top + "px",
      width: Math.max(0, right - left) + "px", height: Math.max(0, bottom - top) + "px",
    });
  }
  place();
  // Sticky elements settle one frame after a scroll. Track further layout
  // changes only while inspecting this part.
  let frame = 0;
  const update = () => {
    if (!frame) frame = view.requestAnimationFrame(() => {
      frame = 0;
      place();
      // ResizeObserver alone misses the transforms on the three layers.
      if (node.matches(".replica-video-controls__progress > i") ||
        (deck && part.nodes.some(item => item.getAnimations().some(animation => animation.playState === "running")))) update();
    });
  };
  const observer = new ResizeObserver(update);
  for (const element of part.nodes) observer.observe(element);
  doc.addEventListener("scroll", update, true);
  update();
  return () => {
    doc.removeEventListener("scroll", update, true);
    observer.disconnect();
    view.cancelAnimationFrame(frame);
    light.remove();
    if (glyph) glyph.style.opacity = opacity ?? "";
    if (thumbnail) thumbnail.removeAttribute("data-spot-thumbnail");
    else if (deck && !deck.matches(":hover")) deck.dispatchEvent(new MouseEvent("mouseleave"));
    if (slider) slider.scrollLeft = originalX;
    if (strip) {
      strip.style.translate = offset ?? "";
      strip.style.clipPath = clip ?? "";
    }
    member?.closest(".js-team-member-list-container")?.dispatchEvent(new MouseEvent("mouseleave"));
    if (scroller) scroller.scrollTop = original;
  };
}
