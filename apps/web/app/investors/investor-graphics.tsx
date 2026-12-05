'use client';

import { useId } from 'react';
import { investmentStress, type InvestorInput, type InvestmentStressInput } from '@houseworthit/calculations';
import { useLanguage } from '../language';

export function MonthlyCashFlowGraphic({ income, expenses, mortgage, reserve, cashFlow }: { income: number; expenses: number; mortgage: number; reserve: number; cashFlow: number }) {
  const { t, locale } = useLanguage();
  const money = (n: number) => new Intl.NumberFormat(locale, { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(n);
  const outgoing = expenses + mortgage + reserve;
  const scale = Math.max(income, outgoing, 1);
  const parts = [{ label: 'Property operating costs', value: expenses, color: 'var(--flow-expenses)' }, { label: 'Mortgage payment', value: mortgage, color: 'var(--flow-mortgage)' }, { label: 'Major-repair reserve', value: reserve, color: 'var(--flow-reserve)' }];
  return <figure className="investor-graphic cashflow-graphic"><figcaption>{t('Where the rent goes each month')}</figcaption><p>{t('Compare the money coming in with the costs of owning the rental.')}</p>
    <div className="flow-bar-row"><div><span>{t('Income after vacancy allowance')}</span><strong>{money(income)}</strong></div><div className="flow-track" role="img" aria-label={`${t('Income after vacancy allowance')}: ${money(income)}`}><span style={{ width: `${income / scale * 100}%`, background: 'var(--flow-income)' }}/></div></div>
    <div className="flow-bar-row"><div><span>{t('Costs, mortgage and reserve')}</span><strong>{money(outgoing)}</strong></div><div className="flow-track" role="img" aria-label={parts.map(part => `${t(part.label)}: ${money(part.value)}`).join('; ')}>{parts.map(part => <span key={part.label} style={{ width: `${part.value / scale * 100}%`, background: part.color }}/>)}</div></div>
    <dl className="flow-legend">{parts.map(part => <div key={part.label}><dt><i style={{ background: part.color }}/>{t(part.label)}</dt><dd>{money(part.value)}</dd></div>)}</dl>
    <div className="flow-net" data-tone={cashFlow < 0 ? 'negative' : 'positive'}><span>{t(cashFlow < 0 ? 'Estimated monthly shortfall' : 'Estimated cash left each month')}</span><strong>{money(cashFlow)}</strong></div><p className="guide-fine-print">{t('After operating costs, mortgage payments and the capital reserve. Before income taxes, sale proceeds and price appreciation.')}</p>
  </figure>;
}

export function InvestmentRiskExplorer({ assumptions, changes, onChange }: { assumptions: InvestorInput; changes: InvestmentStressInput; onChange: (value: InvestmentStressInput) => void }) {
  const { t, locale } = useLanguage(); const id = useId();
  const result = investmentStress(assumptions, changes);
  const money = (n: number) => new Intl.NumberFormat(locale, { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(n);
  const percentage = (n: number) => new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 1 }).format(n / 100);
  const scale = Math.max(Math.abs(result.baseMonthlyCashFlow), Math.abs(result.monthlyCashFlow), 1);
  const rows = [{ label: 'Your current plan', value: result.baseMonthlyCashFlow }, { label: 'With these changes', value: result.monthlyCashFlow }];
  return <section className="investor-risk" aria-labelledby={`${id}-heading`}><div className="guide-form-heading"><span className="eyebrow">{t('UNDERSTAND THE CUSHION')}</span><h2 id={`${id}-heading`}>{t('What if things change?')}</h2><p>{t('Try lower rent, more vacancy or higher expenses. See how the monthly cash flow responds.')}</p></div>
    <figure className="risk-comparison"><figcaption>{t('Monthly cash flow under different conditions')}</figcaption><div className="risk-axis-labels" aria-hidden="true"><span>{t('Cash shortfall')}</span><span>{t('Cash left')}</span></div>{rows.map(row => <div className="risk-bar-row" key={row.label}><div><span>{t(row.label)}</span><strong data-tone={row.value < 0 ? 'negative' : 'positive'}>{money(row.value)}</strong></div><div className="risk-track" role="img" aria-label={`${t(row.label)}: ${money(row.value)}`}><span data-tone={row.value < 0 ? 'negative' : 'positive'} style={{ left: `${row.value < 0 ? 50 - Math.abs(row.value) / scale * 50 : 50}%`, width: `${Math.abs(row.value) / scale * 50}%` }}/></div></div>)}<p className="risk-change"><span>{t('Change in monthly cash flow')}</span><strong>{money(result.monthlyChange)}</strong></p></figure>
    <div className="risk-controls">{([
      ['rentDropPercent', 'Lower monthly rent', 30], ['extraVacancyPoints', 'Additional vacancy allowance', 30], ['expenseIncreasePercent', 'Higher operating costs', 30],
    ] as const).map(([key, label, max]) => <label key={key} htmlFor={`${id}-${key}`}>{t(label)}<strong>{key === 'extraVacancyPoints' ? `+${changes[key]} ${t('percentage points')}` : percentage(changes[key])}</strong><input id={`${id}-${key}`} type="range" min="0" max={max} step="1" value={changes[key]} onChange={event => onChange({ ...changes, [key]: Number(event.target.value) })}/><small>{key === 'rentDropPercent' ? <>{t('Scheduled rent')}: {money(assumptions.rent)} → {money(result.rent)} {t('/ month')}</> : key === 'extraVacancyPoints' ? <>{t('Total vacancy allowance')}: {percentage(assumptions.vacancy)} → {percentage(result.vacancy)}</> : t('Applies to operating expenses, including management. Mortgage and reserve amounts stay as entered.')}</small></label>)}</div>
    {result.monthlyCashFlow < 0 && <p className="risk-shortfall-note">{t('Under these changes, rental income would not cover all modeled costs. The monthly shortfall would need another source of funds.')}</p>}
    <details className="risk-method"><summary>{t('How this scenario works')}</summary><p>{t('The rent reduction applies to scheduled rent. The vacancy allowance applies to rent and other income, up to 100%. Management follows collected income, then the operating-cost increase applies to total operating expenses. Mortgage payments and capital reserves remain unchanged. These scenarios illustrate sensitivity; they do not predict market outcomes or guarantee returns.')}</p></details>
  </section>;
}
