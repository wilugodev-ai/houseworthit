'use client';

import { useState, type ReactNode } from 'react';
import Link from 'next/link';
import { cashAfterClosing, fiveYearBorrowingCost } from '@houseworthit/calculations';
import { useLanguage } from '../language';
import styles from './buyer-decision-tools.module.css';

function amount(text: string, signed = false) {
  if (!/^-?(?:\d+(?:\.\d{0,2})?|\.\d{1,2})$/.test(text)) return null;
  const number = Number(text);
  return Number.isSafeInteger(Math.round(number * 100)) && (signed || number >= 0) ? number : null;
}

function MoneyField({ label, value, onChange, signed = false }: {
  label: string; value: string; onChange: (value: string) => void; signed?: boolean;
}) {
  const { t } = useLanguage();
  const invalid = value !== '' && amount(value, signed) === null;
  return <label className={styles.field}>
    <span>{t(label)}</span>
    <span className={styles.input}>
      <span aria-hidden="true">$</span>
      <input type="number" inputMode="decimal" min={signed ? undefined : 0} step="0.01" value={value}
        aria-invalid={invalid || undefined} onChange={event => onChange(event.target.value)}/>
    </span>
    {invalid && <small>{t(signed ? 'Use dollars and cents.' : 'Use zero or a positive amount in dollars and cents.')}</small>}
  </label>;
}

function Tool({ anchor, title, children }: { anchor: string; title: string; children: ReactNode }) {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  return <details className={styles.tool} onToggle={event => setOpen(event.currentTarget.open)}>
    <summary id={anchor}>{t(title)}<span className={styles.chevron} aria-hidden="true"/></summary>
    {open && <div className={styles.body}>{children}</div>}
  </details>;
}

type CashProps = {
  savings: number; cashToClose: number; planMonthlySpending: number | null;
  exampleHome: boolean; onEditHome: () => void; onEditSavings: () => void;
};

function CashCushion({ savings, cashToClose, planMonthlySpending, exampleHome, onEditHome, onEditSavings }: CashProps) {
  const { t, locale } = useLanguage();
  const [otherSavings, setOtherSavings] = useState('0');
  const [moving, setMoving] = useState('0');
  const [repairs, setRepairs] = useState('0');
  const [spendingOverride, setSpendingOverride] = useState<string | null>(null);
  const money = new Intl.NumberFormat(locale, { style: 'currency', currency: 'USD' }).format;
  const spending = spendingOverride ?? (planMonthlySpending === null ? '' : planMonthlySpending.toFixed(2));
  const savedAmount = amount(otherSavings);
  const movingAmount = amount(moving);
  const repairAmount = amount(repairs);
  const result = savedAmount !== null && movingAmount !== null && repairAmount !== null
    ? cashAfterClosing(savings + savedAmount, cashToClose, movingAmount, repairAmount, amount(spending))
    : null;
  const months = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 }).format;

  return <Tool anchor="cash-after-closing" title="How much cash will I have left?">
    <p className={styles.intro}>{t(exampleHome
      ? 'The closing estimate uses the example home. Adjust your plan to use your own figures.'
      : 'The savings and cash to close below follow your current home plan.')}</p>
    <div className={styles.plan}>
      <dl>
        <div><dt>{t('Purchase savings in your plan')}</dt><dd>{money(savings)}</dd><dd><button type="button" onClick={onEditSavings}>{t('Edit savings')}</button></dd></div>
        <div><dt>{t('Estimated cash to close')}</dt><dd>{money(cashToClose)}</dd><dd><button type="button" onClick={onEditHome}>{t('Edit home costs')}</button></dd></div>
      </dl>
    </div>
    <div className={styles.fields}>
      <MoneyField label="Other savings to include" value={otherSavings} onChange={setOtherSavings}/>
      <MoneyField label="Moving costs" value={moving} onChange={setMoving}/>
      <MoneyField label="Immediate repairs" value={repairs} onChange={setRepairs}/>
      <MoneyField label="Total monthly spending after moving (optional)" value={spending} onChange={setSpendingOverride}/>
    </div>
    <p className={styles.note}>{t('Count other savings only once. Monthly spending includes your new home costs, debt payments and everyday expenses.')}</p>
    {spendingOverride !== null && planMonthlySpending !== null &&
      <button className={styles.textButton} type="button" onClick={() => setSpendingOverride(null)}>{t('Use monthly spending from my plan')}</button>}
    <div className={styles.result} aria-live="polite">
      {result ? <>
        <div><span>{t(result.cashRemaining < 0 ? 'Cash shortfall after move-in' : 'Cash left after move-in')}</span>
          <strong>{money(Math.abs(result.cashRemaining))}</strong></div>
        {result.monthsOfExpenses !== null
          ? <div><span>{t('Months of spending covered')}</span><strong>{months(result.monthsOfExpenses)}</strong></div>
          : <p>{t('Enter monthly spending above zero to estimate how long this cash would last.')}</p>}
      </> : <p>{t('Enter the other savings, moving costs and repairs. Use zero for any that do not apply.')}</p>}
    </div>
  </Tool>;
}

type Offer = { monthly: string; closing: string; totalPaid: string; principal: string };
const emptyOffer: Offer = { monthly: '', closing: '', totalPaid: '', principal: '' };
const offerNames = ['Offer A', 'Offer B'] as const;
const metrics = [
  ['monthly', 'Estimated monthly payment'],
  ['closing', 'Cash needed at closing'],
  ['fiveYear', 'Five-year borrowing cost'],
] as const;

function offerValues(offer: Offer) {
  const total = amount(offer.totalPaid);
  const principal = amount(offer.principal);
  const inconsistent = total !== null && principal !== null && principal > total;
  return {
    monthly: amount(offer.monthly), closing: amount(offer.closing, true), inconsistent,
    fiveYear: total !== null && principal !== null && !inconsistent ? fiveYearBorrowingCost(total, principal) : null,
  };
}

function LoanOffers() {
  const { t, locale } = useLanguage();
  const [offers, setOffers] = useState<Offer[]>([emptyOffer, emptyOffer]);
  const values = offers.map(offerValues);
  const money = new Intl.NumberFormat(locale, { style: 'currency', currency: 'USD' }).format;
  function update(index: number, key: keyof Offer, value: string) {
    setOffers(current => current.map((offer, i) => i === index ? { ...offer, [key]: value } : offer));
  }
  return <Tool anchor="compare-loan-estimates" title="Compare two lender offers">
    <Link className={styles.source} href="/guides/compare-loan-estimates">{t('How to compare two Loan Estimates')}</Link>
    <p className={styles.intro}>{t('Use two Loan Estimates for the same loan amount and term. Copy the monthly payment from page 1, including any mortgage insurance and escrow. Use cash to close from page 2.')}</p>
    <p className={styles.note}>{t('On page 3, find “In 5 years.” Enter both figures in the order shown.')}</p>
    <div className={styles.offers}>{offers.map((offer, index) => <fieldset key={index}>
      <legend>{t(offerNames[index])}</legend>
      <MoneyField label="Estimated total monthly payment" value={offer.monthly} onChange={text => update(index, 'monthly', text)}/>
      <MoneyField label="Cash to close" value={offer.closing} onChange={text => update(index, 'closing', text)} signed/>
      <MoneyField label="Total paid in five years" value={offer.totalPaid} onChange={text => update(index, 'totalPaid', text)}/>
      <MoneyField label="Principal repaid in five years" value={offer.principal} onChange={text => update(index, 'principal', text)}/>
      {values[index].inconsistent && <p className={styles.error} role="status">{t('Principal repaid cannot exceed the total paid. Check both figures on page 3.')}</p>}
    </fieldset>)}</div>
    <div className={styles.comparison} aria-live="polite">{metrics.map(([key, label]) => {
      const a = values[0][key];
      const b = values[1][key];
      const difference = a === null || b === null ? null : (Math.round(a * 100) - Math.round(b * 100)) / 100;
      return <div key={key}>
        <h3>{t(label)}</h3>
        <dl>{values.map((offer, i) => <div key={i}><dt>{t(offerNames[i])}</dt><dd>{offer[key] === null ? '—' : money(offer[key])}</dd></div>)}</dl>
        {difference !== null && <p>{t(difference === 0 ? 'Equal amounts' : difference < 0
          ? `Offer A is ${money(-difference)} lower.` : `Offer B is ${money(difference)} lower.`)}</p>}
      </div>;
    })}</div>
    <p className={styles.note}>{t('A dash means a figure is missing or needs correction. Five-year borrowing cost subtracts principal repaid from the total paid. With adjustable rates, the form assumes the rate stays the same.')}</p>
    <a className={styles.source} href="https://www.consumerfinance.gov/owning-a-home/compare/compare-loan-estimates/" target="_blank" rel="noreferrer">{t('CFPB guide to comparing Loan Estimates')} ↗</a>
  </Tool>;
}

export default function BuyerDecisionTools(props: CashProps) {
  return <div className={`wrap ${styles.tools}`}>
    <CashCushion {...props}/>
    <LoanOffers/>
  </div>;
}
