'use client';
import { useLanguage } from '../language';
import type { Match } from './contract';
const names={zillow:'Zillow',redfin:'Redfin',realtor:'Realtor.com',compass:'Compass',keyes:'The Keyes Company',one:'ONE Sotheby’s'};
export default function ListingCard({match,children}:{match:Match;children?:React.ReactNode}){
  const {t,locale}=useLanguage();const l=match.listing;
  const amount=l.price===null?t('Price needs verification'):new Intl.NumberFormat(locale,{style:'currency',currency:'USD',maximumFractionDigits:0}).format(l.price);
  return <article className="sl-home"><div className="sl-home-top"><div><span className="sl-kicker">{names[l.source]}{l.entry==='manual'?` · ${t('Manually checked')}`:''}</span><h3>{amount}{l.mode==='rent'&&l.price!==null?<small> / {t(l.rentPeriodVerified?'month':'period unverified')}</small>:null}</h3><p className="sl-address">{l.address}{l.unit?` · ${t('Unit')} ${l.unit}`:''}<br/><span>{l.city}, {l.region} {l.zip}</span></p></div>{children}</div>
    <dl className="sl-facts"><div><dt>{t('Bedrooms')}</dt><dd>{l.beds??t('Unknown')}</dd></div><div><dt>{t('Bathrooms')}</dt><dd>{l.baths??t('Unknown')}</dd></div><div><dt>{t('HOA / month')}</dt><dd>{l.hoa===null?t('Unknown'):new Intl.NumberFormat(locale,{style:'currency',currency:'USD',maximumFractionDigits:0}).format(l.hoa)}</dd></div><div><dt>{t('Distance')}</dt><dd>{match.distance===null?t('Verify'):`${match.distance.toFixed(1)} ${t('mi')}`}</dd></div></dl>
    <div className="sl-feature-list">{(['parking','balcony','pets'] as const).map(f=><span key={f} data-state={l.features[f]===null?'unknown':l.features[f]?'yes':'no'}>{t({parking:'Parking',balcony:'Balcony',pets:'Pets allowed'}[f])}: {t(l.features[f]===null?'Unknown':l.features[f]?'Yes':'No')}</span>)}</div>
    {match.conflicts.length>0&&<p className="sl-flag sl-conflict"><strong>{t('Outside your preferences')}:</strong> {match.conflicts.map(t).join(', ')}</p>}
    {match.verify.length>0&&<p className="sl-flag"><strong>{t('Please verify')}:</strong> {match.verify.map(t).join(', ')}</p>}
    {match.duplicates.length>0&&<details className="sl-duplicates"><summary>{t('Also listed on')} {match.duplicates.length} {t('other source(s)')}</summary>{match.duplicates.map(d=><a key={d.id} href={d.url} target="_blank" rel="noopener noreferrer">{names[d.source]}{d.price!==null?` · ${new Intl.NumberFormat(locale,{style:'currency',currency:'USD',maximumFractionDigits:0}).format(d.price)}`:''}</a>)}</details>}
    <div className="sl-home-footer"><a href={l.url} target="_blank" rel="noopener noreferrer">{t('Open original listing')}</a><small>{t('Checked')} {new Date(l.checkedAt).toLocaleString(locale)}<br/>{l.attribution}</small></div>
  </article>;
}
