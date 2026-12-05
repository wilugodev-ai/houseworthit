'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { ClientHeader, ClientWelcome } from './client-guide';
import PropertyDiamond from './property-diamond';
import { legacyBuyerDestination } from './home-navigation';
import { useLanguage } from './language';

export default function Home() {
  const { t } = useLanguage();
  useEffect(() => {
    const destination = legacyBuyerDestination(window.location.hash);
    if (destination) window.location.replace(destination);
  }, []);
  return <>
    <a className="skip" href="#main-content">{t('Skip to main content')}</a>
    <ClientHeader/>
    <main id="main-content" className="client-home-main"><ClientWelcome illustration={<PropertyDiamond/>}/></main>
    <footer className="wrap footer"><Link href="/" className="brand">houseworthit<span className="brand-dot">.</span></Link><span>{t('Property planning, made clearer.')}</span><Link href="/account">{t('Your home plan')}</Link></footer>
  </>;
}
