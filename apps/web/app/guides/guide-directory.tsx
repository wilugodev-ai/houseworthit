'use client';

import Link from 'next/link';
import { useLanguage } from '../language';
import styles from './guides.module.css';

export default function GuideDirectory() {
  const { t } = useLanguage();
  return <>
    <h1>{t('Property planning guides')}</h1>
    <p className={styles.intro}>{t('Start with a worked example, then try the same calculation with a home or rental you’re considering.')}</p>
    <div className={styles.directory}>
      <section>
        <h2><Link href="/guides/compare-loan-estimates">{t('How to compare two Loan Estimates')}</Link></h2>
        <p>{t('A lower monthly payment can come with a higher closing bill. Follow two offers from the cash due at signing to what borrowing costs over five years.')}</p>
      </section>
      <section>
        <h2><Link href="/guides/rental-break-even">{t('How much vacancy can a rental afford?')}</Link></h2>
        <p>{t('Work through a Florida rental with one empty month, then two. See which bills keep coming and how much rent it takes to cover them.')}</p>
      </section>
    </div>
  </>;
}
