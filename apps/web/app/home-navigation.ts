const buyerSections = new Set(['calculator', 'home-tax-deductions', 'property-calculator', 'property-details', 'scenarios', 'how-it-works']);

/** Preserve previously shared calculator links after the homepage becomes neutral. */
export function legacyBuyerDestination(hash: string) {
  let section: string;
  try { section = decodeURIComponent(hash.replace(/^#/, '')); } catch { return null; }
  return buyerSections.has(section) ? `/homebuyers#${section}` : null;
}
