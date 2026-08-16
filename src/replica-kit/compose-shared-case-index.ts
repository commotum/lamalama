const caseItemPattern = () =>
  /<button\b(?=[^>]*\bjs-case-item\b)[^>]*>[\s\S]*?<\/button>/gi;

function caseItemSlug(markup: string) {
  const match = markup.match(/\bdata-slug\s*=\s*(["'])(.*?)\1/i);
  return match?.[2] ?? "";
}

/**
 * Keeps page-specific case selections and ordering while sourcing every row
 * from the canonical Work index component markup.
 */
export function composeSharedCaseIndexMarkup(
  pageMarkup: string,
  workMarkup: string,
) {
  const canonicalItems = new Map<string, string>();
  for (const match of workMarkup.matchAll(caseItemPattern())) {
    const slug = caseItemSlug(match[0]);
    if (slug) canonicalItems.set(slug, match[0]);
  }

  return pageMarkup.replace(caseItemPattern(), (item) => {
    const slug = caseItemSlug(item);
    return canonicalItems.get(slug) ?? item;
  });
}
