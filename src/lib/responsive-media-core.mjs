/** @typedef {readonly [descriptorWidth: number, intrinsicWidth: number, intrinsicHeight: number]} ResponsiveMediaCandidate */
/** @typedef {(condition: string) => boolean} MediaMatcher */

function splitSizesList(sizes) {
  const entries = [];
  let depth = 0;
  let start = 0;
  for (let index = 0; index < sizes.length; index += 1) {
    if (sizes[index] === "(") depth += 1;
    if (sizes[index] === ")") depth = Math.max(0, depth - 1);
    if (sizes[index] !== "," || depth !== 0) continue;
    entries.push(sizes.slice(start, index).trim());
    start = index + 1;
  }
  entries.push(sizes.slice(start).trim());
  return entries.filter(Boolean);
}

function parseLength(value, viewportWidth, viewportHeight, rootFontSize) {
  const match = value.trim().match(/^(-?\d*\.?\d+)(px|rem|vw|vh|vmin|vmax)$/i);
  if (!match) return null;
  const amount = Number.parseFloat(match[1]);
  switch (match[2].toLowerCase()) {
    case "px": return amount;
    case "rem": return amount * rootFontSize;
    case "vw": return amount * viewportWidth / 100;
    case "vh": return amount * viewportHeight / 100;
    case "vmin": return amount * Math.min(viewportWidth, viewportHeight) / 100;
    case "vmax": return amount * Math.max(viewportWidth, viewportHeight) / 100;
    default: return null;
  }
}

/**
 * @param {string | null} sizes
 * @param {number} viewportWidth
 * @param {number} viewportHeight
 * @param {number} [rootFontSize]
 * @param {MediaMatcher} [matches]
 */
export function resolveResponsiveMediaSlotWidth(
  sizes,
  viewportWidth,
  viewportHeight,
  rootFontSize = 16,
  matches = () => false,
) {
  if (!sizes) return viewportWidth;

  for (const entry of splitSizesList(sizes)) {
    let length = entry;
    if (entry.startsWith("(")) {
      let depth = 0;
      let conditionEnd = -1;
      for (let index = 0; index < entry.length; index += 1) {
        if (entry[index] === "(") depth += 1;
        if (entry[index] === ")") depth -= 1;
        if (depth === 0) {
          conditionEnd = index;
          break;
        }
      }
      if (conditionEnd < 0) continue;
      const condition = entry.slice(0, conditionEnd + 1);
      if (!matches(condition)) continue;
      length = entry.slice(conditionEnd + 1).trim();
    }

    const resolved = parseLength(length, viewportWidth, viewportHeight, rootFontSize);
    if (resolved !== null && resolved >= 0) return resolved;
  }

  return viewportWidth;
}

/**
 * @param {readonly ResponsiveMediaCandidate[]} candidates
 * @param {number} slotWidth
 * @param {number} devicePixelRatio
 */
export function selectResponsiveMediaCandidate(candidates, slotWidth, devicePixelRatio) {
  if (candidates.length === 0) return null;
  const requiredWidth = slotWidth * Math.max(1, devicePixelRatio);
  return candidates.find(([descriptorWidth]) => descriptorWidth >= requiredWidth) ??
    candidates.at(-1) ?? null;
}
