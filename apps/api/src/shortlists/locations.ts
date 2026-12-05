import { miles } from './types';
import data from './florida-locations.json';

// Bundled at build time, so a client search never needs a paid geocoding request.
const gazetteer = data as unknown as {places:[string,number,number][];zips:[string,number,number][]};
export function centerFor(value: string) {
  const q = value.trim().replace(/,?\s+(FL|Florida)$/i,'').toLowerCase();
  const row = /^\d{5}$/.test(q) ? gazetteer.zips.find(p=>p[0]===q) : gazetteer.places.find(p=>p[0].toLowerCase()===q);
  return row ? {label:row[0],lat:row[1],lng:row[2]} : undefined;
}
export function nearestZip(value: string) {
  if (/^\d{5}$/.test(value)) return value;
  const center=centerFor(value);
  if (!center) return undefined;
  return [...gazetteer.zips].sort((a,b)=>miles(center,{lat:a[1],lng:a[2]})-miles(center,{lat:b[1],lng:b[2]}))[0]?.[0];
}
