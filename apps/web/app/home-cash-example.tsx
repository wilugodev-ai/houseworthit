'use client';

import Link from 'next/link';
import { useState } from 'react';
import { cashAfterClosing } from '@houseworthit/calculations';
import { useLanguage } from './language';
import styles from './guides/guides.module.css';

const purchaseSavings = 65000;
const cashToClose = 52000;
const movingCosts = 2000;
const monthlySpending = 4000;

export default function HomeCashExample() {
  const { t, locale } = useLanguage();
  const [repairs, setRepairs] = useState(3000);
  const { cashRemaining, monthsOfExpenses } = cashAfterClosing(purchaseSavings, cashToClose, movingCosts, repairs, monthlySpending);
  const money = new Intl.NumberFormat(locale, { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format;
  const months = new Intl.NumberFormat(locale, { style: 'unit', unit: 'month', unitDisplay: 'long', maximumFractionDigits: 1 }).format;
  return <section className={`wrap ${styles.homeCase}`} aria-labelledby="cash-example-title">
    <div className={styles.caseCopy}>
      <h2 id="cash-example-title">{t('After closing, what’s left for the first repair?')}</h2>
      <p>{t('A buyer has $65,000 saved. Their lender estimates $52,000 in cash due at closing, including the down payment. Moving costs another $2,000. Try two repair quotes to see how much of their savings will last through move-in.')}</p>
      <Link href="/homebuyers#cash-after-closing">{t('Estimate with my own numbers')}</Link>
    </div>
    <div className={styles.receipt}>
      <fieldset>
        <legend>{t('Example repair quote')}</legend>
        <div className={styles.quotes}>{[3000, 7000].map(quote =>
          <button key={quote} type="button" aria-pressed={repairs === quote} onClick={() => setRepairs(quote)}>{money(quote)}</button>
        )}</div>
      </fieldset>
      <dl>
        <div><dt>{t('Savings available')}</dt><dd>{money(purchaseSavings)}</dd></div>
        <div><dt>{t('Cash due at closing')}</dt><dd>−{money(cashToClose)}</dd></div>
        <div><dt>{t('Moving costs')}</dt><dd>−{money(movingCosts)}</dd></div>
        <div><dt>{t('Immediate repairs')}</dt><dd>−{money(repairs)}</dd></div>
      </dl>
      <div className={styles.remainder} aria-live="polite" aria-atomic="true">
        <div><span>{t('Cash left after move-in')}</span><strong>{money(cashRemaining)}</strong></div>
        {monthsOfExpenses !== null && <p>{t(`At ${money(monthlySpending)} in monthly spending, this covers ${months(monthsOfExpenses)}.`)}</p>}
      </div>
    </div>
  </section>;
}
