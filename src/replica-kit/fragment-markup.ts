type AssetResolver = (path: string) => string;

const VOID_ELEMENTS = new Set([
  "area",
  "base",
  "br",
  "col",
  "embed",
  "hr",
  "img",
  "input",
  "link",
  "meta",
  "param",
  "source",
  "track",
  "wbr",
]);

function rewriteSrcset(value: string, resolveAsset: AssetResolver) {
  return value
    .split(",")
    .map((candidate) => {
      const trimmed = candidate.trim();
      const separator = trimmed.search(/\s/);
      if (separator === -1) return resolveAsset(trimmed);
      return `${resolveAsset(trimmed.slice(0, separator))}${trimmed.slice(separator)}`;
    })
    .join(", ");
}

export function rewriteFragmentAssetUrls(html: string, resolveAsset: AssetResolver) {
  const rewrittenAttributes = html.replace(
    /(\b(?:src|poster|data-poster)=)(["'])([^"']*)\2/gi,
    (_match, prefix: string, quote: string, value: string) =>
      `${prefix}${quote}${resolveAsset(value)}${quote}`,
  );

  const rewrittenSrcsets = rewrittenAttributes.replace(
    /(\bsrcset=)(["'])([^"']*)\2/gi,
    (_match, prefix: string, quote: string, value: string) =>
      `${prefix}${quote}${rewriteSrcset(value, resolveAsset)}${quote}`,
  );

  return rewrittenSrcsets.replace(
    /url\(\s*(["']?)([^)'"\s]+)\1\s*\)/gi,
    (_match, quote: string, value: string) => `url(${quote}${resolveAsset(value)}${quote})`,
  );
}

function escapeRegExp(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function findTagEnd(html: string, start: number) {
  let quote = "";
  for (let index = start; index < html.length; index += 1) {
    const character = html[index];
    if (quote) {
      if (character === quote) quote = "";
      continue;
    }
    if (character === '"' || character === "'") quote = character;
    else if (character === ">") return index;
  }
  return -1;
}

function extractElementAt(html: string, start: number) {
  const openEnd = findTagEnd(html, start);
  if (openEnd === -1) return null;
  const openTag = html.slice(start, openEnd + 1);
  const tagName = /^<\s*([a-z][\w:-]*)/i.exec(openTag)?.[1]?.toLowerCase();
  if (!tagName) return null;
  if (VOID_ELEMENTS.has(tagName) || /\/\s*>$/.test(openTag)) {
    return { html: openTag, end: openEnd + 1 };
  }

  const tagPattern = new RegExp(`<\\/?\\s*${escapeRegExp(tagName)}\\b[^>]*>`, "gi");
  tagPattern.lastIndex = start;
  let depth = 0;
  let match: RegExpExecArray | null;
  while ((match = tagPattern.exec(html))) {
    const token = match[0];
    if (/^<\s*\//.test(token)) depth -= 1;
    else if (!/\/\s*>$/.test(token)) depth += 1;
    if (depth === 0) return { html: html.slice(start, tagPattern.lastIndex), end: tagPattern.lastIndex };
  }
  return null;
}

export function extractSourceComponentMarkup(pageHtml: string, component: string) {
  const escaped = escapeRegExp(component);
  const componentPattern = new RegExp(`data-component\\s*=\\s*(["'])${escaped}\\1`, "gi");
  const fragments: string[] = [];
  let match: RegExpExecArray | null;
  while ((match = componentPattern.exec(pageHtml))) {
    const start = pageHtml.lastIndexOf("<", match.index);
    if (start === -1 || pageHtml[start + 1] === "/") continue;
    const element = extractElementAt(pageHtml, start);
    if (element) fragments.push(element.html);
  }
  return fragments;
}
