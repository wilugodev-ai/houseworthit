'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { ClientHeader, ClientWelcome } from './client-guide';
import PropertyDiamond from './property-diamond';
import { legacyBuyerDestination } from './home-navigation';
import { useLanguage } from './language';
import HomeCashExample from './home-cash-example';
import styles from './guides/guides.module.css';

export default function Home() {
  const { t } = useLanguage();
  useEffect(() => {
    const destination = legacyBuyerDestination(window.location.hash);
    if (destination) window.location.replace(destination);
  }, []);
  return <>
    <a className="skip" href="#main-content">{t('Skip to main content')}</a>
    <ClientHeader/>
    <main id="main-content">
      <ClientWelcome illustration={<PropertyDiamond/>}/>
      <HomeCashExample/>
      <section className={`wrap ${styles.onward}`} aria-labelledby="home-guides-title">
        <h2 id="home-guides-title">{t('Explore the numbers behind a decision')}</h2>
        <div>
          <Link href="/guides/compare-loan-estimates">{t('How to compare two Loan Estimates')}</Link>
          <Link href="/guides/rental-break-even">{t('How much vacancy can a rental afford?')}</Link>
        </div>
      </section>
    </main>
    <footer className="wrap footer"><Link href="/" className="brand">houseworthit<span className="brand-dot">.</span></Link><span>{t('Property planning, made clearer.')}</span><Link href="/account">{t('Your home plan')}</Link></footer>
  </>;
}
