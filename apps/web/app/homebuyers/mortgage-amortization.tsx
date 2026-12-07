'use client';

import { useMemo, useRef, useState } from 'react';
import { amortizationSchedule, type Scenario } from '@houseworthit/calculations';
import { useLanguage } from '../language';
import { ExtraPaymentOptions, LoanBalanceChart } from './payoff-progress';
import styles from './amortization.module.css';

type LoanProps = { scenario: Scenario; example?: boolean; onEdit: () => void };

export default function MortgageAmortization({ anchor, ...loan }: LoanProps & { anchor?: string }) {
  const { t } = useLanguage();
  const disclosure = useRef<HTMLDetailsElement>(null);
  const [expanded, setExpanded] = useState(false);

  function close() {
    if (disclosure.current) {
      disclosure.current.open = false;
      disclosure.current.querySelector('summary')?.focus();
    }
  }

  return <details ref={disclosure} className={styles.card} id={anchor} onToggle={event => setExpanded(event.currentTarget.open)}>
    <summary>
      <span className={styles.title}>{t(expanded ? 'Hide mortgage amortization table' : 'View mortgage amortization table')}</span>
      <span className={styles.chevron} aria-hidden="true"/>
    </summary>
    <ScheduleContent {...loan} expanded={expanded} onClose={close}/>
  </details>;
}

function ScheduleContent({ scenario, example, onEdit, expanded, onClose }: LoanProps & { expanded: boolean; onClose: () => void }) {
  const { locale, t } = useLanguage();
  const [view, setView] = useState<'monthly' | 'yearly'>('monthly');
  const [inspectionMonth, setInspectionMonth] = useState(12);
  const [compareExtra, setCompareExtra] = useState(false);
  const [extraInput, setExtraInput] = useState('100');
  const monthlyButton = useRef<HTMLButtonElement>(null);
  const baseline = useMemo(() => expanded ? amortizationSchedule(scenario) : null, [expanded, scenario]);
  const amount = Number(extraInput);
  const validAmount = extraInput.trim() !== '' && Number.isFinite(amount) && amount >= 0 && /^\d*(?:\.\d{0,2})?$/.test(extraInput);
  const extra = compareExtra && validAmount ? amount : 0;
  const schedule = useMemo(() => baseline && extra > 0 && baseline.loanAmount > 0
    ? amortizationSchedule(scenario, extra) : baseline, [baseline, scenario, extra]);
  if (!schedule || !baseline) return null;

  const edit = <button type="button" className={styles.edit} onClick={onEdit}>{t('Edit loan details')}</button>;
  if (!schedule.months.length) {
    return <div className={styles.body}>
      <p className={styles.empty}>{t('Your down payment covers the home price. Your mortgage balance is $0.')}</p>
      {edit}
    </div>;
  }

  const money = new Intl.NumberFormat(locale, { style: 'currency', currency: 'USD' }).format;
  const rate = new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 4 }).format(scenario.rate / 100);
  const month = Math.min(inspectionMonth, baseline.months.length);
  const year = Math.max(1, Math.min(Math.ceil(month / 12), schedule.years.length));
  const monthly = view === 'monthly';
  const annual = schedule.years[year - 1];
  const principalShare = 100 * annual.principal / annual.payment;
  const rows = (monthly ? schedule.months.slice((year - 1) * 12, year * 12) : schedule.years)
    .map(row => ({ ...row, period: 'month' in row ? row.month : row.year }));
  const caption = monthly ? t(`Year ${year} · Monthly payments`) : t('Annual payments over the full loan term');
  const periodLabel = t(monthly ? 'Month' : 'Year');
  const payoffMonth = schedule.months.length;

  function selectYear(period: number) {
    setInspectionMonth(Math.min(period * 12, payoffMonth));
  }
  function viewYear(period: number) {
    selectYear(period);
    setView('monthly');
    requestAnimationFrame(() => monthlyButton.current?.focus());
  }

  return <div className={styles.body}>
    <div className={styles.overview}>
      <div className={styles.paymentHero}>
        <span>{t(extra > 0 ? 'Monthly payment with extra principal' : 'Monthly loan payment')}</span>
        <strong>{money(extra > 0 ? schedule.months[0].payment : schedule.monthlyPayment)}</strong>
        <p>{extra > 0 ? t(`The regular principal and interest payment is ${money(baseline.monthlyPayment)}.`) : t('Principal and interest only. Taxes and insurance are separate.')}</p>
      </div>
      <div className={styles.loanDetails}>
        <p>{t(example ? 'Example home price' : 'Home price')} <strong>{money(scenario.price)}</strong> · {t(`${money(scenario.price - schedule.loanAmount)} down`)}</p>
        <p>{t(`${scenario.years}-year loan at a fixed rate of ${rate}`)}</p>
        {edit}
      </div>
    </div>
    <ExtraPaymentOptions baseline={baseline} projection={schedule} amount={extraInput} enabled={compareExtra}
      valid={validAmount} onAmount={setExtraInput} onToggle={setCompareExtra}/>
    <LoanBalanceChart baseline={baseline} projection={schedule} month={month} onMonth={setInspectionMonth}/>
    <dl className={styles.totals}>
      <div><dt>{t('Amount borrowed')}</dt><dd>{money(schedule.loanAmount)}</dd></div>
      <div><dt>{t('Total interest')}</dt><dd>{money(schedule.totalInterest)}</dd></div>
      <div><dt>{t('Total of all loan payments')}</dt><dd>{money(schedule.totalPaid)}</dd></div>
    </dl>
    <div className={styles.controls}>
      <div className={styles.switcher} role="group" aria-label={t('Group payments by')}>
        <button ref={monthlyButton} type="button" aria-pressed={monthly} onClick={() => setView('monthly')}>{t('Monthly')}</button>
        <button type="button" aria-pressed={!monthly} onClick={() => setView('yearly')}>{t('Yearly')}</button>
      </div>
      {monthly && <div className={styles.yearNav}>
        <button type="button" aria-label={t('Previous year')} disabled={year === 1} onClick={() => selectYear(year - 1)}>←</button>
        <label className={styles.yearPicker}>
          <select aria-label={t('Loan year')} value={year} onChange={event => selectYear(Number(event.target.value))}>
            {schedule.years.map(row => <option key={row.year} value={row.year}>{t(`Year ${row.year} of ${schedule.years.length}`)}</option>)}
          </select>
        </label>
        <button type="button" aria-label={t('Next year')} disabled={year === schedule.years.length} onClick={() => selectYear(year + 1)}>→</button>
      </div>}
    </div>
    {monthly && <figure className={styles.split}>
      <figcaption>{t(`Where your payments go in year ${year}`)}</figcaption>
      <div className={styles.bar} aria-hidden="true"><span style={{ width: `${principalShare}%` }}/><span style={{ width: `${100 - principalShare}%` }}/></div>
      <dl className={styles.legend}>
        <div><dt>{t('Principal · reduces your balance')}</dt><dd>{money(annual.principal)}</dd></div>
        <div><dt>{t('Interest · cost of borrowing')}</dt><dd>{money(annual.interest)}</dd></div>
      </dl>
    </figure>}
    <div className={styles.scroll} role="region" aria-label={caption} tabIndex={0}>
      <table>
        <caption>{caption}</caption>
        <thead><tr>
          <th scope="col">{periodLabel}</th><th scope="col">{t('Payment')}</th><th scope="col">{t('Principal')}</th>
          <th scope="col">{t('Interest')}</th><th scope="col">{t('Remaining balance')}</th>
        </tr></thead>
        <tbody>{rows.map(row => <tr key={row.period}>
          <th scope="row">{monthly ? row.period : <button className={styles.drill} type="button"
            aria-label={t(`View payments for year ${row.period}`)} onClick={() => viewYear(row.period)}>{row.period} <span aria-hidden="true">↗</span></button>}</th>
          <td>{money(row.payment)}</td><td>{money(row.principal)}</td><td>{money(row.interest)}</td><td>{money(row.balance)}</td>
        </tr>)}</tbody>
      </table>
    </div>
    <div className={styles.mobileSchedule}>
      <h4>{caption}</h4>
      <div className={styles.mobileHead}><span>{periodLabel}</span><span>{t('Remaining balance')}</span></div>
      {rows.map((row, index) => <details key={`${view}-${row.period}`} className={styles.mobileRow} open={index === 0}>
        <summary>
          <span className={styles.periodLabel}>{periodLabel} {row.period}</span>
          <span className={styles.balanceValue}>{money(row.balance)}</span>
        </summary>
        <dl>
          <div><dt>{t('Payment')}</dt><dd>{money(row.payment)}</dd></div>
          <div><dt>{t('Principal')}</dt><dd>{money(row.principal)}</dd></div>
          <div><dt>{t('Interest')}</dt><dd>{money(row.interest)}</dd></div>
        </dl>
        {!monthly && <button type="button" className={styles.drill} onClick={() => viewYear(row.period)}>{t(`View payments for year ${row.period}`)}</button>}
      </details>)}
    </div>
    <div className={styles.footer}>
      <p className={styles.note}>{t('Assumes on-time payments. Taxes, insurance and fees are excluded. Figures are rounded to the nearest cent.')}</p>
      <button type="button" className={styles.edit} onClick={onClose}>{t('Close table')}</button>
    </div>
  </div>;
}
