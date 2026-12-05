import { createHash } from 'node:crypto';

export const features = ['parking', 'balcony', 'pets'] as const;
export type Feature = typeof features[number];
export type SourceId = 'zillow' | 'redfin' | 'realtor' | 'compass' | 'keyes' | 'one';
export type Criteria = {
  mode: 'buy' | 'rent'; location: string; radius: number; minPrice: number;
  maxPrice: number; propertyType: 'any' | 'house' | 'condo' | 'townhouse' | 'apartment' | 'multi-family';
  beds: number; baths: number; maxHoa: number | null;
  features: Record<Feature, 'any' | 'preferred' | 'required'>; sources: SourceId[];
  center?: { lat: number; lng: number; label: string };
};
export type Listing = {
  id: string; source: SourceId; url: string; checkedAt: string; mode: 'buy' | 'rent';
  address: string; unit: string; city: string; region: string; zip: string;
  price: number | null; beds: number | null; baths: number | null; hoa: number | null;
  propertyType: Criteria['propertyType']; availability: string; mls: string; mlsSystem: string;
  lat: number | null; lng: number | null; features: Record<Feature, boolean | null>;
  attribution: string; entry: 'scraped' | 'manual';
  modeVerified?: boolean; rentPeriodVerified?: boolean;
};
export type Match = { listing: Listing; duplicates: Listing[]; verify: string[]; conflicts: string[]; preferred: number; distance: number | null };
export type SourceJob = {
  id: SourceId; phase: 'robots' | 'search' | 'detail' | 'done' | 'blocked' | 'error';
  url: string; searchUrl: string; message: string; robots?: string;
  queue: string[]; visited: string[]; redirects: number; retryAt: number; delay: number;
  found: number; requestCount: number;
};
export type Search = { id: string; criteria: Criteria; created: number; expires: number; jobs: SourceJob[]; listings: Listing[]; lease?: number };
export type Shortlist = {
  id: string; title: string; recipient: string; phone: string; intro: string;
  items: { match: Match; note: string }[]; created: number; expires: number;
  tokenHash: string; revoked: boolean;
};
export const retentionMs = 7 * 24 * 60 * 60 * 1000;
export const hash = (value: string) => createHash('sha256').update(value).digest('hex');

export function criteriaFrom(input: unknown): Criteria {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('Enter your search preferences.');
  const b = input as Record<string, unknown>;
  const number = (key: string, min: number, max: number, fallback?: number) => {
    const n = b[key] === undefined ? fallback : b[key];
    if (typeof n !== 'number' || !Number.isFinite(n) || n < min || n > max) throw new Error(`Check ${key}.`);
    return n;
  };
  if (b.mode !== 'buy' && b.mode !== 'rent') throw new Error('Choose buy or rent.');
  const location = typeof b.location === 'string' ? b.location.trim() : '';
  if (!location || location.length > 80 || !/^[\p{L}\d .,'-]+$/u.test(location)) throw new Error('Enter a Florida city or ZIP code.');
  const propertyType = b.propertyType as Criteria['propertyType'];
  if (!['any', 'house', 'condo', 'townhouse', 'apartment', 'multi-family'].includes(propertyType)) throw new Error('Choose a property type.');
  if (!Array.isArray(b.sources) || !b.sources.length || b.sources.length > 6 || b.sources.some(v => !['zillow', 'redfin', 'realtor', 'compass', 'keyes', 'one'].includes(v))) throw new Error('Choose at least one source.');
  const priorities = b.features as Record<Feature, unknown> | undefined;
  const f = Object.fromEntries(features.map(key => {
    const v = priorities?.[key] ?? 'any';
    if (!['any', 'preferred', 'required'].includes(v as string)) throw new Error('Choose required, preferred, or any.');
    return [key, v];
  })) as Criteria['features'];
  const c: Criteria = { mode: b.mode, location, radius: number('radius', 0, 100, 10), minPrice: number('minPrice', 0, 100000000, 0), maxPrice: number('maxPrice', 1, 100000000), propertyType, beds: number('beds', 0, 20, 0), baths: number('baths', 0, 20, 0), maxHoa: b.maxHoa === null || b.maxHoa === undefined ? null : number('maxHoa', 0, 100000), features: f, sources: [...new Set(b.sources)] as SourceId[] };
  if (c.minPrice > c.maxPrice) throw new Error('Maximum price must be at least the minimum price.');
  return c;
}

export function miles(a: {lat: number; lng: number}, b: {lat: number; lng: number}) {
  const rad = Math.PI / 180;
  const h = Math.sin((b.lat - a.lat) * rad / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin((b.lng - a.lng) * rad / 2) ** 2;
  return 3958.7613 * 2 * Math.asin(Math.sqrt(Math.min(1, h)));
}
const normal = (s: string) => s.toUpperCase().replace(/\b(STREET|AVENUE|ROAD|BOULEVARD|DRIVE|COURT|PLACE|LANE|TERRACE)\b/g, v => ({STREET:'ST',AVENUE:'AVE',ROAD:'RD',BOULEVARD:'BLVD',DRIVE:'DR',COURT:'CT',PLACE:'PL',LANE:'LN',TERRACE:'TER'}[v]!)).replace(/[^A-Z0-9]/g, '');
export function duplicateKey(l: Listing) {
  if (l.mls && l.mlsSystem) return `mls:${normal(l.mlsSystem)}:${normal(l.mls)}`;
  // Unknown condo/apartment unit numbers are not enough to merge two homes.
  if (!l.address || !l.city || (!l.unit && ['condo', 'apartment', 'multi-family'].includes(l.propertyType))) return `url:${l.url}`;
  return `address:${normal(l.address)}:${normal(l.unit)}:${normal(l.city)}:${normal(l.region)}:${l.zip}`;
}
function addressKey(l: Listing) {
  if (!l.address || !l.city || !l.region || (!l.unit && ['condo','apartment','multi-family','any'].includes(l.propertyType))) return '';
  return `${normal(l.address)}:${normal(l.unit)}:${normal(l.city)}:${normal(l.region)}:${l.zip}`;
}
export function evaluate(l: Listing, c: Criteria): Omit<Match, 'listing' | 'duplicates'> {
  const verify: string[] = [], conflicts: string[] = [];
  const check = (label: string, actual: number | null, predicate: (n: number) => boolean) => { if (actual === null) verify.push(label); else if (!predicate(actual)) conflicts.push(label); };
  check('Price', l.price, n => n >= c.minPrice && n <= c.maxPrice);
  if (c.beds) check('Bedrooms', l.beds, n => n >= c.beds);
  if (c.baths) check('Bathrooms', l.baths, n => n >= c.baths);
  if (c.maxHoa !== null) check('Monthly HOA', l.hoa, n => n <= c.maxHoa!);
  if (c.propertyType !== 'any') { if (l.propertyType === 'any') verify.push('Property type'); else if (l.propertyType !== c.propertyType) conflicts.push('Property type'); }
  let preferred = 0;
  for (const f of features) {
    if (c.features[f] === 'required') { if (l.features[f] === null) verify.push(f); else if (!l.features[f]) conflicts.push(f); }
    if (c.features[f] === 'preferred' && l.features[f]) preferred++;
  }
  if (!l.availability || /unknown/i.test(l.availability)) verify.push('Availability');
  if (/sold|off.?market|pending|contingent|unavailable|withdrawn|closed/i.test(l.availability)) conflicts.push('Availability');
  if (l.mode !== c.mode) conflicts.push('Buy or rent');
  if (!l.modeVerified) verify.push('Buy or rent');
  if (l.mode === 'rent' && !l.rentPeriodVerified) verify.push('Rent payment period');
  let distance: number | null = null;
  if (c.center && l.lat !== null && l.lng !== null) distance = miles(c.center, {lat:l.lat,lng:l.lng});
  if (c.radius > 0) { if (distance === null) verify.push('Distance'); else if (distance > c.radius) conflicts.push('Distance'); }
  else if (/^\d{5}$/.test(c.location)) { if (!l.zip) verify.push('Location'); else if (l.zip !== c.location) conflicts.push('Location'); }
  else if (!l.city) verify.push('Location');
  else if (normal(l.city) !== normal(c.location.replace(/,?\s+(FL|Florida)$/i, ''))) conflicts.push('Location');
  if (!l.unit && ['condo','apartment'].includes(l.propertyType)) verify.push('Unit number');
  return {verify, conflicts, preferred, distance};
}
export function matches(listings: Listing[], c: Criteria): Match[] {
  const groups: Match[] = [];
  for (const listing of listings) {
    // MLS identifiers need a common originating system. Otherwise compare exact addresses/units.
    const key = duplicateKey(listing);
    const address = addressKey(listing);
    const found = groups.find(g => duplicateKey(g.listing) === key || (!!address && addressKey(g.listing) === address));
    if (found) {
      found.duplicates.push(listing);
      if (listing.price !== found.listing.price || listing.hoa !== found.listing.hoa || listing.availability !== found.listing.availability) found.verify = [...new Set([...found.verify, 'Source differences'])];
    } else groups.push({listing, duplicates:[], ...evaluate(listing, c)});
  }
  return groups.sort((a,b) => a.conflicts.length - b.conflicts.length || a.verify.length - b.verify.length || b.preferred - a.preferred);
}
