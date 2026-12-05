import { load } from 'cheerio';
import { hash, type Criteria, type Listing, type SourceId } from './types';
import { isDetailUrl, publicUrl, source } from './sources';

type Obj = Record<string, any>;
const text = (v: unknown, max = 180) => typeof v === 'string' || typeof v === 'number' ? String(v).replace(/<[^>]*>/g,'').replace(/[\u0000-\u001f\u007f]/g,' ').replace(/\s+/g,' ').trim().slice(0,max) : '';
function num(v: unknown, max = 100000000): number | null {
  if (v && typeof v === 'object') v = (v as Obj).value ?? (v as Obj).amount ?? (v as Obj).raw;
  if (typeof v === 'string' && !/^\s*\$?[\d,.]+\s*(?:\/mo(?:nth)?|USD)?\s*$/i.test(v)) return null;
  const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() ? Number(v.replace(/[$,\s]|\/mo(?:nth)?|USD/gi,'')) : NaN;
  return Number.isFinite(n) && n >= 0 && n <= max ? n : null;
}
function propertyType(v: unknown): Listing['propertyType'] {
  const s = text(v).toLowerCase();
  if (/town/.test(s)) return 'townhouse';
  if (/condo/.test(s)) return 'condo';
  if (/multi|duplex|triplex/.test(s)) return 'multi-family';
  if (/apartment/.test(s)) return 'apartment';
  if (/single|house|residence/.test(s)) return 'house';
  return 'any';
}
function flag(v: unknown): boolean | null { if (typeof v === 'boolean') return v; if (typeof v === 'number') return v > 0; if (typeof v === 'string' && /^(true|yes|allowed|permitted)$/i.test(v)) return true; if (typeof v === 'string' && /^(false|no|not allowed|prohibited|none)$/i.test(v)) return false; return null; }
function monthlyHoa(v: unknown, period: unknown): number | null {
  const n = num(v,1000000);
  if (n === null) return null;
  if (n === 0) return 0;
  const p = text(period).toLowerCase();
  if (/year|annual|annum/.test(p)) return n / 12;
  if (/quarter/.test(p)) return n / 3;
  if (/month|^mo$|^monthly$/.test(p)) return n;
  return null; // Never treat an unspecified annual/quarterly fee as monthly.
}
function candidate(o: Obj, pageUrl: string, id: SourceId, mode: Criteria['mode'], checkedAt: string): Listing | null {
  const home = o.homeData ?? o.hdpData?.homeInfo ?? o.homeInfo ?? o.property ?? o.mainEntity ?? o.about ?? o.item ?? o.itemOffered ?? o;
  if (!home || typeof home !== 'object' || Array.isArray(home)) return null;
  const nestedAddress = home.address ?? home.addressInfo ?? home.location?.address ?? o.location?.address;
  const a = typeof nestedAddress === 'object' && nestedAddress ? nestedAddress : (home.streetAddress || home.addressStreet) ? {streetAddress:home.streetAddress??home.addressStreet,city:home.city??home.addressCity,state:home.state??home.addressState,zipcode:home.zipcode??home.addressZipcode} : null;
  if (!a || typeof a !== 'object') return null;
  let address = text(a.streetAddress ?? a.line ?? a.street ?? home.streetAddress);
  const city = text(a.addressLocality ?? a.city ?? home.city,100);
  const region = text(a.addressRegion ?? a.state_code ?? a.state ?? home.state,40);
  const zip = text(a.postalCode ?? a.postal_code ?? a.zipcode ?? a.zip ?? home.zipcode,10);
  if (!address || !/\d/.test(address) || !city) return null;
  let unit = text(a.unit ?? a.unitNumber ?? home.unitNumber ?? home.unit,30);
  const suffix = address.match(/(?:\s*,?\s+)(?:apt\.?|unit|suite|#)\s*([\w-]+)$/i);
  if (suffix) { unit ||= suffix[1]; address = address.slice(0,suffix.index).trim(); }
  let href = text(o.url ?? o.detailUrl ?? o.hdpUrl ?? o.permalink ?? home.url ?? home.detailUrl ?? home.hdpUrl ?? home.listingUrl,1800);
  if (id === 'realtor' && o.permalink && href && !href.includes('/')) href=`/realestateandhomes-detail/${href}`;
  if (!href && isDetailUrl(pageUrl,id)) href = pageUrl;
  if (!href) return null;
  let url: string;
  try { url = publicUrl(new URL(href,pageUrl).href,id); } catch { return null; }
  if (!isDetailUrl(url,id)) return null;
  const offers = (Array.isArray(o.offers) ? o.offers[0] : o.offers) ?? (Array.isArray(home.offers) ? home.offers[0] : home.offers) ?? {};
  const priceRaw = o.list_price ?? o.listPrice ?? o.price ?? o.priceInfo?.amount ?? home.list_price ?? home.listPrice ?? home.price ?? home.priceInfo?.amount ?? offers.price ?? offers.priceSpecification?.price;
  const price = num(priceRaw);
  const status = text(o.homeStatus ?? o.listingStatus ?? o.status ?? home.homeStatus ?? home.listingStatus ?? home.status ?? offers.availability,100).replace(/^https?:\/\/schema.org\//,'');
  const kind = text(o.listingType ?? home.listingType ?? home.homeStatus ?? status);
  const modeVerified=/rent|lease|for.?sale|sale/i.test(kind);
  const inferredMode = /rent|lease/i.test(kind) ? 'rent' : /for.?sale|sale/i.test(kind) ? 'buy' : mode;
  const pricePeriod = text(offers.priceSpecification?.unitText ?? o.pricePeriod ?? home.pricePeriod);
  if (inferredMode === 'rent' && /week|day|night|year/i.test(pricePeriod)) return null;
  const geo = home.geo ?? home.location ?? o.geo ?? o.location ?? {};
  const latValue = geo.latitude ?? geo.lat ?? home.latitude;
  const lngValue = geo.longitude ?? geo.lng ?? geo.lon ?? home.longitude;
  const coordinate = (v: unknown, max: number) => { const n = typeof v === 'string' && v.trim() ? Number(v) : typeof v === 'number' ? v : NaN; return Number.isFinite(n) && Math.abs(n) <= max ? n : null; };
  const details = home.descriptionData ?? home.resoFacts ?? home.details ?? (home.description && typeof home.description==='object'?home.description:{}) ?? {};
  const hoaRaw = home.monthlyHoaFee ?? home.hoaMonthly ?? home.hoa_fee ?? details.hoaFee ?? details.associationFee ?? home.hoaFee;
  const hoaPeriod = home.monthlyHoaFee !== undefined || home.hoaMonthly !== undefined ? 'monthly' : details.hoaFeeFrequency ?? details.associationFeeFrequency ?? home.hoaFrequency;
  const featureValues: Listing['features'] = {parking:flag(home.hasParking ?? home.parkingSpaces ?? details.garageSpaces ?? home.numberOfGarageSpaces),balcony:flag(home.hasBalcony ?? details.hasBalcony),pets:flag(home.petsAllowed ?? details.petsAllowed)};
  for (const amenity of Array.isArray(home.amenityFeature) ? home.amenityFeature : []) {
    const name = text(amenity?.name).toLowerCase();
    if (/^(parking|garage|parking spaces)$/.test(name)) featureValues.parking = flag(amenity.value);
    if (/^(balcony|balconies)$/.test(name)) featureValues.balcony = flag(amenity.value);
    if (/^(pets allowed|pets)$/.test(name)) featureValues.pets = flag(amenity.value);
  }
  return {id:hash(`${id}:${url}:${address}:${unit}`).slice(0,24),source:id,url,checkedAt,mode:inferredMode,modeVerified,rentPeriodVerified:/month|^mo$/i.test(pricePeriod),address,unit,city,region,zip,price:price && price > 0 ? price : null,beds:num(home.bedrooms ?? home.beds ?? home.numberOfBedrooms ?? o.beds ?? details.beds,30),baths:num(home.bathrooms ?? home.baths ?? home.numberOfBathroomsTotal ?? o.baths ?? details.baths,30),hoa:monthlyHoa(hoaRaw,hoaPeriod),propertyType:propertyType(home.homeType ?? home.propertyType ?? home.type ?? details.type ?? home['@type']),availability:status || 'Unknown',mls:text(home.mlsId ?? home.mlsNumber ?? home.mls_id ?? o.mls_id,60),mlsSystem:text(home.mlsSystem ?? home.originatingSystemName ?? o.originating_system_name,100),lat:coordinate(latValue,90),lng:coordinate(lngValue,180),features:featureValues,attribution:text(home.brokerName ?? home.brokerageName ?? o.list_broker_name,160) || source(id).name,entry:'scraped'};
}

export function parseListings(html: string, pageUrl: string, id: SourceId, mode: Criteria['mode'], now = new Date().toISOString()) {
  const $ = load(html);
  const collected: Listing[] = [];
  const add = (v: Listing | null) => { if (v && collected.length < 30 && !collected.some(l => l.url === v.url && l.unit === v.unit)) collected.push(v); };
  let visited = 0;
  const walk = (v: unknown, depth: number) => {
    if (++visited > 40000 || depth > 30 || !v || typeof v !== 'object') return;
    if (Array.isArray(v)) { for (const child of v.slice(0,500)) walk(child,depth+1); return; }
    const o = v as Obj;
    add(candidate(o,pageUrl,id,mode,now));
    for (const [key,child] of Object.entries(o)) {
      if (['description','photos','images','image','floorPlans','virtualTours','map','mapTiles'].includes(key)) continue;
      if (typeof child === 'string' && child.length < 4000000 && /^\s*[{[]/.test(child) && /(?:data|state|cache|result|gdp)/i.test(key)) { try { walk(JSON.parse(child),depth+1); } catch {} }
      else if (child && typeof child === 'object') walk(child,depth+1);
    }
  };
  $('script[type="application/ld+json"],script#__NEXT_DATA__,script[type="application/json"]').each((_i, el) => { try { walk(JSON.parse($(el).text()),0); } catch {} });
  const links = new Set<string>();
  $('a[href]').each((_i,el) => {
    let url: string;
    try { url = publicUrl(new URL($(el).attr('href')!,pageUrl).href,id); } catch { return; }
    if (!isDetailUrl(url,id)) return;
    links.add(url);
    const card = $(el).closest('article,[data-testid="property-card"],[data-test="property-card"],.HomeCardContainer,.listing-card,.property-card');
    if (!card.length) return;
    const s = card.text().replace(/\s+/g,' ').trim();
    const a = card.find('address,[data-test="property-card-addr"],[data-testid="card-address"],.homeAddressV2,.property-address').first().text().trim();
    const addressParts = a.match(/^(.+?),\s*([^,]+),\s*([A-Z]{2})\s+(\d{5})(?:-\d{4})?$/i);
    if (!addressParts) return;
    const dollars = s.match(/\$\s*([\d,]+)(?!\d)/);
    add(candidate({url,address:{streetAddress:addressParts[1],addressLocality:addressParts[2],addressRegion:addressParts[3],postalCode:addressParts[4]},price:dollars?.[1],beds:s.match(/([\d.]+)\s*(?:beds?|bds?|bd)\b/i)?.[1],baths:s.match(/([\d.]+)\s*(?:baths?|ba)\b/i)?.[1]},pageUrl,id,mode,now));
  });
  return {listings:collected,links:[...links].slice(0,30)};
}
