'use client';

import { useId } from 'react';
import type { amortizationSchedule } from '@houseworthit/calculations';
import { useLanguage } from '../language';
import styles from './payoff-progress.module.css';

type Schedule = ReturnType<typeof amortizationSchedule>;

function duration(months: number, locale: string) {
  const years = Math.floor(months / 12);
  const remainder = months % 12;
  const parts: string[] = [];
  if (years) parts.push(new Intl.NumberFormat(locale, { style: 'unit', unit: 'year', unitDisplay: 'long' }).format(years));
  if (remainder || !years) parts.push(new Intl.NumberFormat(locale, { style: 'unit', unit: 'month', unitDisplay: 'long' }).format(remainder));
  return parts.join(', ');
}

export function ExtraPaymentOptions({ baseline, projection, amount, enabled, valid, onAmount, onToggle }: {
  baseline: Schedule; projection: Schedule; amount: string; enabled: boolean; valid: boolean;
  onAmount: (value: string) => void; onToggle: (enabled: boolean) => void;
}) {
  const { t, locale } = useLanguage();
  const fieldId = useId();
  const money = new Intl.NumberFormat(locale, { style: 'currency', currency: 'USD' });
  const presetMoney = new Intl.NumberFormat(locale, { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
  return <details className={styles.extra} open={enabled} onToggle={event => onToggle(event.currentTarget.open)}>
    <summary>{t('What if I pay extra?')}</summary>
    {enabled && <div className={styles.extraBody}>
      <p>{t('Try adding the same amount to principal every month, starting with your first payment.')}</p>
      <div className={styles.inputRow}>
        <label htmlFor={fieldId}>{t('Extra principal per month')}
          <span className={styles.amountField}><span aria-hidden="true">$</span>
            <input id={fieldId} type="number" min="0" step="0.01" inputMode="decimal" value={amount}
              aria-invalid={!valid} aria-describedby={!valid ? fieldId + '-error' : undefined} onChange={event => onAmount(event.target.value)}/>
          </span>
        </label>
        <div className={styles.presets} role="group" aria-label={t('Try an extra payment')}>
          {[50, 100, 250].map(value => <button type="button" key={value} aria-pressed={Number(amount) === value}
            onClick={() => onAmount(String(value))}>+{presetMoney.format(value)}</button>)}
        </div>
      </div>
      {!valid && <p id={fieldId + '-error'} role="status">{t('Enter a positive amount or zero, using up to two decimal places. The regular schedule is shown.')}</p>}
      {valid && <dl className={styles.results} aria-live="polite">
        <div><dt>{t('Interest saved')}</dt><dd>{money.format(Math.max(0, baseline.totalInterest - projection.totalInterest))}</dd></div>
        <div><dt>{t('Time saved')}</dt><dd>{duration(baseline.months.length - projection.months.length, locale)}</dd></div>
        <div><dt>{t('Paid off in')}</dt><dd>{duration(projection.months.length, locale)}</dd></div>
      </dl>}
    </div>}
  </details>;
}

function balanceAt(schedule: Schedule, month: number) {
  return month === 0 ? schedule.loanAmount : schedule.months[month - 1]?.balance ?? 0;
}

export function LoanBalanceChart({ baseline, projection, month, onMonth }: {
  baseline: Schedule; projection: Schedule; month: number; onMonth: (value: number) => void;
}) {
  const { t, locale } = useLanguage();
  const chartId = useId();
  const money = new Intl.NumberFormat(locale, { style: 'currency', currency: 'USD' });
  const compact = new Intl.NumberFormat(locale, { style: 'currency', currency: 'USD', notation: 'compact', maximumFractionDigits: 1 });
  const percent = new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 1 });
  const yearUnit = new Intl.NumberFormat(locale, { style: 'unit', unit: 'year', unitDisplay: 'short', maximumFractionDigits: 1 });
  const term = baseline.months.length;
  const loan = baseline.loanAmount;
  const comparing = baseline !== projection;
  const remaining = balanceAt(projection, month);
  const regularBalance = balanceAt(baseline, month);
  const x = (n: number) => n / term * 1000;
  const y = (value: number) => (1 - value / loan) * 200;
  function line(schedule: Schedule) {
    return 'M0,0 ' + schedule.months.map(row => `L${x(row.month).toFixed(2)},${y(row.balance).toFixed(2)}`).join(' ');
  }
  const activeLine = line(projection);
  const activeEnd = x(projection.months.length);
  const elapsed = month === 0 ? t('Loan start') : t(`Month ${month}`);

  return <figure className={styles.chart} aria-labelledby={chartId}>
    <figcaption id={chartId}>{t('Your projected loan balance')}</figcaption>
    <div className={styles.legend}>
      <span><i className={comparing ? styles.regularKey : styles.activeKey}/>{t('Regular payments')}</span>
      {comparing && <span><i className={styles.activeKey}/>{t('With extra principal')}</span>}
    </div>
    <div className={styles.coordinates}>
      <div className={styles.yAxis} aria-hidden="true"><span>{compact.format(loan)}</span><span>{compact.format(loan / 2)}</span><span>{compact.format(0)}</span></div>
      <div className={styles.plot} onClick={event => {
        const rect = event.currentTarget.getBoundingClientRect();
        onMonth(Math.round(Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width)) * term));
      }}>
        <svg viewBox="0 0 1000 200" preserveAspectRatio="none" role="img"
          aria-label={t(`Projected remaining balance from ${money.format(loan)} to zero over ${duration(projection.months.length, locale)}.`)}>
          <path className={styles.fill} d={`${activeLine} L${activeEnd},200 L0,200Z`}/>
          {[0, 100, 200].map(height => <line className={styles.grid} key={height} x1="0" x2="1000" y1={height} y2={height}/>)}
          {comparing && <path className={styles.regularLine} d={line(baseline)}/>}
          <path className={styles.activeLine} d={comparing ? activeLine + ' L1000,200' : activeLine}/>
          <line className={styles.cursor} x1={x(month)} x2={x(month)} y1="0" y2="200"/>
        </svg>
        {comparing && <span className={styles.payoffDot} style={{ left: `${activeEnd / 10}%` }} aria-hidden="true"/>}
        {comparing && <span className={styles.regularDot} style={{ left: `${month / term * 100}%`, top: `${y(regularBalance) / 2}%` }}/>}
        <span className={styles.activeDot} style={{ left: `${month / term * 100}%`, top: `${y(remaining) / 2}%` }}/>
      </div>
      <div className={styles.xAxis} aria-hidden="true"><span>{t('Loan start')}</span><span>{yearUnit.format(term / 24)}</span><span>{yearUnit.format(term / 12)}</span></div>
    </div>
    <label className={styles.scrubber}>
      <span>{t('Explore a month')} <strong>{elapsed}</strong></span>
      <input type="range" min="0" max={term} step="1" value={month} onChange={e => onMonth(Number(e.target.value))}
        aria-label={t('Explore a month')} aria-valuetext={`${elapsed}, ${t('Remaining balance')} ${money.format(remaining)}`}/>
    </label>
    <dl className={styles.readout}>
      <div><dt>{t(comparing ? 'Balance with extra principal' : 'Remaining balance')}</dt><dd>{money.format(remaining)}</dd></div>
      {comparing && <div><dt>{t('Balance with regular payments')}</dt><dd>{money.format(regularBalance)}</dd></div>}
      <div><dt>{t('Loan principal paid off')}</dt><dd>{percent.format((loan - remaining) / loan)}</dd></div>
    </dl>
  </figure>;
}
