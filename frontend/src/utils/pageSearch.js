/** Match Turkish/English labels without requiring accents or exact letter case. */
export function normalizeSearch(value) {
  return String(value).normalize('NFKD').replace(/\p{M}/gu, '').replace(/ı/g, 'i').toLowerCase().trim();
}

/** The caller supplies only pages the current role may open. */
export function searchPages(pages, query) {
  const words = normalizeSearch(query).split(/\s+/).filter(Boolean);
  return pages.filter(page => {
    const text = normalizeSearch([page.label, page.originalLabel, page.group].join(' '));
    return words.every(word => text.includes(word));
  });
}
