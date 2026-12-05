import type { Criteria, SourceId } from './types';
import { nearestZip } from './locations';

export const sources: {id: SourceId; name: string; origin: string; terms: string; contact: string; hosts: string[]}[] = [
  {id:'zillow',name:'Zillow',origin:'https://www.zillow.com',terms:'https://www.zillow.com/corporate/terms-of-use/',contact:'consumercare@zillow.com',hosts:['www.zillow.com','zillow.com']},
  {id:'redfin',name:'Redfin',origin:'https://www.redfin.com',terms:'https://www.redfin.com/about/terms-of-use',contact:'legal@redfin.com',hosts:['www.redfin.com','redfin.com']},
  {id:'realtor',name:'Realtor.com',origin:'https://www.realtor.com',terms:'https://www.realtor.com/terms-of-service/',contact:'Webmaster@move.com',hosts:['www.realtor.com','realtor.com']},
  {id:'compass',name:'Compass',origin:'https://www.compass.com',terms:'https://www.compass.com/legal/terms-of-service',contact:'info@compass.com',hosts:['www.compass.com','compass.com']},
  {id:'keyes',name:'The Keyes Company',origin:'https://www.keyes.com',terms:'https://www.keyes.com/getagent/Pages.php?Page=Privacy',contact:'customerservice@keyes.com',hosts:['www.keyes.com','keyes.com']},
  {id:'one',name:'ONE Sotheby’s',origin:'https://www.onesothebysrealty.com',terms:'https://www.onesothebysrealty.com/dmca-notice/',contact:'info@onesothebysrealty.com',hosts:['www.onesothebysrealty.com','onesothebysrealty.com']},
];
export const source = (id: SourceId) => sources.find(s => s.id === id)!;
export function sourceForUrl(value: string) { try { const u = new URL(value); return sources.find(s => s.hosts.includes(u.hostname)); } catch { return undefined; } }
export function publicUrl(value: string, id: SourceId) {
  const u = new URL(value);
  if (u.protocol !== 'https:' || (u.port && u.port !== '443') || u.username || u.password || !source(id).hosts.includes(u.hostname) || /[\\\u0000-\u0020]/.test(value)) throw new Error('Use a public HTTPS listing URL from a supported source.');
  if (/(?:^|\/)(api|graphql|login|signin|sign-in|register|account|admin|logout|contact|cdn-cgi)(?:\/|$)/i.test(u.pathname)) throw new Error('Only public listing and search pages are supported.');
  if (/(?:^|\/)(captcha|challenge|human)(?:\/|$)|\/pow\.php$/i.test(u.pathname)) throw new Error('The source requires human verification. Open its website manually.');
  u.hash = '';
  for (const key of [...u.searchParams.keys()]) if (/^(utm_|fbclid|gclid)/i.test(key)) u.searchParams.delete(key);
  return u.href;
}
export function searchUrl(id: SourceId, c: Criteria) {
  const zip = /^\d{5}$/.test(c.location);
  const city = c.location.replace(/,?\s+(FL|Florida)$/i,'').trim().toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'');
  const loc = zip ? c.location : `${city}-fl`;
  switch (id) {
    case 'zillow': return `https://www.zillow.com/${zip ? `homes/${c.mode === 'rent' ? 'for_rent/' : ''}${loc}_rb/` : `${loc}/${c.mode === 'rent' ? 'rentals/' : ''}`}`;
    case 'redfin': return `https://www.redfin.com/zipcode/${nearestZip(c.location) || loc}${c.mode === 'rent' ? '/apartments-for-rent' : ''}`;
    case 'realtor': return `https://www.realtor.com/${c.mode === 'rent' ? 'apartments' : 'realestateandhomes-search'}/${zip ? loc : `${city}_FL`}`;
    case 'compass': return `https://www.compass.com/${c.mode === 'rent' ? 'homes-for-rent' : 'homes-for-sale'}/${loc}/`;
    case 'keyes': return `https://www.keyes.com/results/?${new URLSearchParams({search:c.location,'property_category[]':c.mode === 'rent'?'rental':'residential'}).toString()}`;
    case 'one': return `https://www.onesothebysrealty.com/real-estate/search/?${new URLSearchParams({search:c.location,propertyType:c.mode === 'rent'?'Rental':'Residential'}).toString()}`;
  }
}
export function isDetailUrl(value: string, id: SourceId) {
  try {
    const p = new URL(publicUrl(value,id)).pathname;
    return ({zillow:/\/homedetails\//,redfin:/\/home\/\d+/,realtor:/\/realestateandhomes-detail\//,compass:/\/listing\//,keyes:/\/p\/[^/]+\/dmgid_\d+|\/(?:real-estate|property|listing)\/(?!search|office|agent)[^/]+\/.+/,one:/\/(?:real-estate|property|listing)\/(?!search|office|agent)[^/]+\/.+/}[id]).test(p);
  } catch { return false; }
}
export const publicCatalog = () => sources.map(({hosts,...s}) => ({...s,permission:'Requested · awaiting reply',requestedDate:'2026-11-27',approvedFields:[],photos:false,descriptions:false,requestsPerDay:50,retentionDays:7,delivery:'Private prototype; delivery permission pending',cost:'No-fee permission requested; no paid feed connected'}));
