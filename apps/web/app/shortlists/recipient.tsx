'use client';
import { useEffect, useState } from 'react';
import { ClientHeader } from '../client-guide';
import { useLanguage } from '../language';
import GoogleSignIn from '../account/google-sign-in';
import ListingCard from './listing-card';
import { api, ApiError, type ReceivedList } from './contract';
import './shortlists.css';

export default function Recipient({token}:{token:string}){
  const {t,locale}=useLanguage();const [list,setList]=useState<ReceivedList|null>(null),[error,setError]=useState(''),[loading,setLoading]=useState(true),[active,setActive]=useState(false);
  useEffect(()=>{
    let mounted=true;
    async function check(){
      try{
        if(!token)throw new Error('This private link is unavailable or has expired.');
        await api(`shortlists/shared/${token}/access`);
        if(mounted)setActive(true);
        try{const result=await api<ReceivedList>(`shortlists/shared/${token}`);if(mounted){setList(result);setError('');}}
        catch(e){if(e instanceof ApiError&&e.status===401){if(mounted)setList(null);}else throw e;}
      }catch(e){if(mounted){setError((e as Error).message);setList(null);setActive(false);}}
      finally{if(mounted)setLoading(false);}
    }
    void check();const interval=setInterval(()=>{if(document.visibilityState==='visible')void check();},30000);
    const focus=()=>void check();window.addEventListener('focus',focus);
    return()=>{mounted=false;clearInterval(interval);window.removeEventListener('focus',focus);};
  },[token]);
  return <><ClientHeader/><main className="wrap sl-workspace sl-recipient"><div className="sl-heading"><span className="sl-kicker">{t('Selected personally for you')}</span><h1>{list?list.title:t('Your private home shortlist')}</h1></div>{error&&<p className="sl-alert" role="alert">{t(error)}</p>}{loading?<p role="status">{t('Checking your private link…')}</p>:!list&&active?<section className="sl-panel sl-recipient-gate"><h2>{t('This shortlist is just for you.')}</h2><p>{t('Sign in with Google using the exact email where you were invited. You do not need to create a HouseWorthIt account.')}</p><GoogleSignIn link onCredential={async credential=>{await api(`shortlists/shared/${token}/verify`,'POST',{credential});setList(await api<ReceivedList>(`shortlists/shared/${token}`));setError('');}}/><p className="sl-help">{t('If you were invited by text, use the Google email you gave your agent.')}</p></section>:list?<><div className="sl-recipient-header"><p>{list.items.length} {t('homes selected')} · {t('Available until')} {new Date(list.expires).toLocaleString(locale)}</p><button onClick={()=>window.print()}>{t('Print / Save PDF')}</button></div><section className="sl-print-list">{list.intro&&<p className="sl-note">{list.intro}</p>}{list.items.map(({match,note},i)=><div key={match.listing.id}><h2>{i+1}. {match.listing.address}{match.listing.unit?` · ${match.listing.unit}`:''}</h2>{note&&<p className="sl-note">{note}</p>}<ListingCard match={match}/></div>)}</section><p className="sl-recipient-footer">{t('Prices, availability, fees, and rules can change. Confirm with the listing agent before making a decision.')} {t('This link can be revoked by its sender.')}</p></>:null}</main></>;
}
