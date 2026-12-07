'use client';

import { useState } from 'react';
import Link from 'next/link';
import { investment, investmentStress, investorDefaults, type InvestorInput, type InvestmentStressInput } from '@houseworthit/calculations';
import { ClientHeader, GuideNumber, downloadClientCsv, printClientPlan } from '../client-guide';
import { useLanguage } from '../language';
import { RentalTaxEstimate } from '../tax-estimate';
import { FloridaMortgageBreakdown, FloridaPlanningNotice } from '../florida-planning';
import { InvestmentRiskExplorer, MonthlyCashFlowGraphic } from './investor-graphics';
import './investors.css';
import './client-investors.css';

const expenseFields: [keyof typeof investorDefaults, string, string, string?][] = [
  ['taxes', 'Property taxes / year', '$'], ['insurance', 'Insurance / year', '$'], ['hoa', 'HOA / month', '$'], ['utilities', 'Owner utilities / month', '$'],
  ['repairs', 'Repairs & other costs / month', '$'], ['capex', 'Monthly reserve for major repairs', '$', 'Money set aside for future roofs, systems and major repairs.'],
  ['vacancy', 'Vacancy & collection loss', '%', 'Allows for unoccupied periods, late payments and uncollected rent.'], ['management', 'Management fee (% of collected income)', '%'], ['otherIncome', 'Other monthly income', '$'],
];
const upfrontFields: [keyof typeof investorDefaults, string][] = [['closing', 'Other closing costs'], ['rehab', 'Initial renovation'], ['reserves', 'Initial cash reserve']];
const startingStress: InvestmentStressInput = { rentDropPercent: 10, extraVacancyPoints: 5, expenseIncreasePercent: 10 };

export default function InvestorWorkspace() {
  const { t, locale } = useLanguage();
  const [input, setInput] = useState<InvestorInput>({ ...investorDefaults, floridaMortgageTaxes: true });
  const [downUnit, setDownUnit] = useState<'percent' | 'amount'>('percent');
  const [downDollars, setDownDollars] = useState<number | null>(null);
  const [changes, setChanges] = useState<InvestmentStressInput>({ ...startingStress });
  const [notice, setNotice] = useState('');
  const s = downUnit === 'amount' ? { ...input, downPercent: Math.min(100, (downDollars ?? 0) / input.price * 100) } : input;
  const r = investment(s);
  const money = (n: number) => new Intl.NumberFormat(locale, { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(n);
  const percent = (n: number | null) => n === null ? t('N/A') : new Intl.NumberFormat(locale, { style: 'percent', maximumFractionDigits: 2 }).format(n);
  function update(key: keyof typeof investorDefaults, n: number | null) {
    if (n === null) return;
    const value = Math.min(key === 'rate' ? 25 : key === 'downPercent' || key === 'vacancy' || key === 'management' ? 100 : 1e9, Math.max(key === 'price' ? 1 : 0, n));
    setInput(previous => ({ ...previous, [key]: value }));
    if (key === 'price') setDownDollars(previous => previous === null ? null : Math.min(previous, value));
  }
  function changeDownUnit(unit: 'percent' | 'amount') {
    if (unit === downUnit) return;
    if (unit === 'amount') setDownDollars(s.price * s.downPercent / 100);
    else setInput(previous => ({ ...previous, downPercent: s.downPercent }));
    setDownUnit(unit);
  }
  const ratios: [string, number | null, string, string][] = [
    ['Cap rate', r.capRate, '%', 'Annual NOI / purchase price'], ['Cash-on-cash return', r.cashOnCash, '%', 'Annual cash flow after capital reserve / initial cash invested'], ['Debt service coverage (DSCR)', r.dscr, '×', 'Annual NOI / annual principal and interest'],
    ['Gross rental yield', r.grossYield, '%', 'Annual scheduled rent / purchase price'], ['Gross rent multiplier (GRM)', r.grm, '×', 'Purchase price / annual scheduled rent'], ['Loan-to-value (LTV)', r.ltv, '%', 'Loan / purchase price (value proxy)'],
    ['Debt yield', r.debtYield, '%', 'Annual NOI / loan'], ['Operating expense ratio', r.expenseRatio, '%', 'Operating costs / collected income'], ['Break-even occupancy', r.breakEven, '%', '(Fixed costs + debt service + capital reserve) / (potential income × (1 − management fee))'],
    ['Yield on total cost', r.yieldOnCost, '%', 'Annual NOI / (price + closing costs + renovation)'], ['Monthly rent-to-price', r.rentToPrice, '%', 'Monthly scheduled rent / purchase price'],
  ];
  function exportPlan() {
    try {
      const stress = investmentStress(s, changes);
      const rows: (string | number)[][] = [[t('Section'), t('Metric'), t('Value'), t('Unit')]];
      const add = (section: string, label: string, amount: number | string, unit: string) => rows.push([t(section), t(label), typeof amount === 'number' ? amount.toFixed(2) : amount, unit]);
      for (const [key, label, unit] of [['price', 'Purchase price', 'USD'], ['rent', 'Monthly rent (all units)', 'USD/month'], ['downPercent', 'Down payment', '%'], ['rate', 'Interest rate', '%'], ['years', 'Loan term', 'years'], ['closing', 'Other closing costs', 'USD'], ['rehab', 'Initial renovation', 'USD'], ['reserves', 'Initial cash reserve', 'USD'], ...expenseFields.map(([key, label, unit]) => [key, label, unit === '$' ? key === 'taxes' || key === 'insurance' ? 'USD/year' : 'USD/month' : '%'])] as [keyof typeof investorDefaults, string, string][]) add('Assumptions', label, s[key], unit);
      add('Results', 'Estimated cash left each month', r.cashFlow / 12, 'USD/month'); add('Results', 'Cash flow / year', r.cashFlow, 'USD/year'); add('Results', 'Cash needed to start', r.cashInvested, 'USD');
      for (const [label, value, unit] of ratios) add('Results', label, value === null ? t('N/A') : value * (unit === '%' ? 100 : 1), unit);
      add('Risk scenario', 'Lower monthly rent', changes.rentDropPercent, '%'); add('Risk scenario', 'Additional vacancy allowance', changes.extraVacancyPoints, 'percentage points'); add('Risk scenario', 'Higher operating costs', changes.expenseIncreasePercent, '%'); add('Risk scenario', 'With these changes', stress.monthlyCashFlow, 'USD/month');
      add('Assumptions', 'Florida mortgage documentary stamps', r.floridaTaxes.documentaryStamps, 'USD'); add('Assumptions', 'Florida nonrecurring intangible tax', r.floridaTaxes.intangibleTax, 'USD'); add('Assumptions', 'Total closing costs', r.closingCosts, 'USD');
      rows.push([t('Florida property planning. County taxes and insurance require property-specific estimates. Federal 2026 deduction rules are separate.')]);
      rows.push([t('Planning estimate before income taxes. Returns and financing are not guaranteed.')]);
      const csv = '\uFEFF' + rows.map(row => row.map(value => `"${String(value).replaceAll('"', '""')}"`).join(',')).join('\r\n') + '\r\n';
      downloadClientCsv(csv, 'houseworthit-rental-plan.csv'); setNotice('Your plan download has started.');
    } catch { setNotice('Unable to download. Please try again.'); }
  }
  return <><ClientHeader active="investor"/><main className="wrap investor-main">
    <div className="investor-page-intro"><span className="eyebrow">{t('FOR YOUR NEXT FLORIDA RENTAL INVESTMENT')}</span><h1>{t('Could this property work for you?')}</h1><p className="investor-intro">{t('Start with the price and expected rent. Then review the costs, see what may be left each month, and test what happens if conditions change.')}</p><p className="guide-example">{t('Starting figures are an example in USD. Review all loan and expense assumptions for the property you are considering.')}</p><FloridaPlanningNotice investor/></div>
    <div className="investor-grid">
      <form className="investor-inputs" onSubmit={event => { event.preventDefault(); document.getElementById('investment-results')?.scrollIntoView({ block: 'start' }); }}>
        <fieldset><legend>{t('1. Start with the property')}</legend><div className="field-grid"><GuideNumber label="Purchase price" value={s.price} min={1} required onChange={n => update('price', n)}/><GuideNumber label="Expected monthly rent" value={s.rent} required onChange={n => update('rent', n)} help="Add the monthly rent for all units."/></div></fieldset>
        <details className="client-extra investor-loan"><summary>{t('2. Review financing')}<small>{percent(s.downPercent / 100)} {t('down')} · {s.rate}% · {s.years} {t('years')}</small></summary><div className="field-grid"><GuideNumber label="Down payment" value={downUnit === 'percent' ? s.downPercent : downDollars} max={downUnit === 'percent' ? 100 : s.price} unit={downUnit === 'percent' ? '%' : '$'} onChange={n => { if (downUnit === 'percent') update('downPercent', n); else if (n !== null) setDownDollars(n); }}/><label className="guide-field" htmlFor="investor-down-unit">{t('Down payment input unit')}<select id="investor-down-unit" value={downUnit} onChange={event => changeDownUnit(event.target.value as 'percent' | 'amount')}><option value="percent">{t('% of purchase price')}</option><option value="amount">{t('Dollar amount')}</option></select></label>
        {r.loan > 0 && <><GuideNumber label="Interest rate" value={s.rate} max={25} unit="%" onChange={n => update('rate', n)} help="Example rate, not a lender quote."/><label className="guide-field" htmlFor="investor-loan-years">{t('Loan term')}<select id="investor-loan-years" value={s.years} onChange={event => update('years', Number(event.target.value))}>{[10, 15, 20, 25, 30, 40].map(year => <option key={year} value={year}>{year} {t('years')}</option>)}</select></label></>}</div><button type="button" className="text-button" onClick={() => { setInput(previous => ({ ...previous, downPercent: 100 })); setDownUnit('percent'); setDownDollars(null); }}>{t('Use an all-cash purchase')}</button></details>
        <details className="client-extra"><summary>{t('3. Review property expenses')}<small>{money(r.operatingCosts / 12)} {t('/ month')} {t('operating costs')}</small></summary><p>{t('Annual taxes and insurance are converted to monthly costs in your results.')}</p><div className="field-grid">{expenseFields.map(([key, label, unit, help]) => <GuideNumber key={key} label={label} unit={unit} help={help} max={unit === '%' ? 100 : 1e9} value={s[key]} onChange={n => update(key, n)}/>)}</div></details>
        <details className="client-extra"><summary>{t('4. Review upfront costs')}<small>{money(r.closingCosts + s.rehab + s.reserves)} {t('beyond the down payment')}</small></summary><div className="field-grid">{upfrontFields.map(([key, label]) => <GuideNumber key={key} label={label} value={s[key]} help={key === 'closing' ? 'Exclude Florida mortgage documentary stamps and intangible tax. We add them separately. Include any deed-transfer tax you agree to pay.' : undefined} onChange={n => update(key, n)}/>)}</div></details>
        <div className="client-actions"><button type="submit" className="button">{t('See my cash flow')} <span aria-hidden="true">→</span></button><button type="button" className="text-button" onClick={() => { setInput({ ...investorDefaults, floridaMortgageTaxes: true }); setDownUnit('percent'); setDownDollars(null); setChanges({ ...startingStress }); setNotice('Example restored.'); }}>{t('Reset example')}</button></div>
      </form>
      <section className="investor-results investor-report" id="investment-results" aria-labelledby="investor-results-heading"><header className="client-print-only"><strong>HouseWorthIt</strong><h1>{t('Your rental property plan')}</h1><p>{t('Florida property planning')}</p><p>{t('Purchase price')}: {money(s.price)} · {t('Expected monthly rent')}: {money(s.rent)}</p></header><h2 id="investor-results-heading" className="investor-results-heading">{t('Your property at a glance')}</h2>
        <div className="investor-key-metrics"><article className="investor-primary-metric" data-tone={r.cashFlow < 0 ? 'negative' : 'positive'}><span>{t(r.cashFlow < 0 ? 'Estimated monthly shortfall' : 'Estimated cash left each month')}</span><strong>{money(r.cashFlow / 12)}</strong><small>{money(r.cashFlow)} {t('/ year before income taxes')}</small></article><article><span>{t('Cash needed to start')}</span><strong>{money(r.cashInvested)}</strong><small>{t('Down payment, closing, renovation and starting reserves')}</small></article><article><span>{t('Annual cash return')}</span><strong>{percent(r.cashOnCash)}</strong><small>{t('Yearly cash flow divided by your initial cash investment')}</small></article></div>
        <details className="client-extra" data-print-expand><summary>{t('Florida closing cost breakdown')}</summary><FloridaMortgageBreakdown taxes={r.floridaTaxes}/></details>
        <MonthlyCashFlowGraphic income={r.income / 12} expenses={r.operatingCosts / 12} mortgage={r.payment} reserve={s.capex} cashFlow={r.cashFlow / 12}/>
        <InvestmentRiskExplorer assumptions={s} changes={changes} onChange={setChanges}/>
        <div className="client-actions"><button type="button" className="button" onClick={() => printClientPlan('investor')}>{t('Print / Save PDF')}</button><button type="button" className="button client-secondary" onClick={exportPlan}>{t('Download investment plan (CSV)')}</button></div><p className="status" role="status">{t(notice)}</p>
        <div className="client-print-only"><h3>{t('Your input assumptions')}</h3><dl className="client-plan-assumptions">{([
          ['Purchase price', money(s.price)], ['Expected monthly rent', money(s.rent)], ['Down payment', percent(s.downPercent / 100)], ['Interest rate', `${s.rate}%`], ['Loan term', `${s.years} ${t('years')}`], ...upfrontFields.map(([key, label]) => [label, money(s[key])]), ...expenseFields.map(([key, label, unit]) => [label, unit === '%' ? percent(s[key] / 100) : money(s[key])]),
        ] as [string, string][]).map(([label, value]) => <div key={label}><dt>{t(label)}</dt><dd>{value}</dd></div>)}</dl></div>
        <details className="client-extra investor-technical"><summary>{t('Explore all 11 investment ratios')}</summary><p>{t('For a deeper conversation with your agent or lender. These ratios describe different parts of the same property.')}</p><dl className="client-plan-assumptions">{[['Collected income / year', r.income], ['Operating costs / year', r.operatingCosts], ['Net operating income (NOI)', r.noi], ['Loan payments / year', r.debtService], ['Capital reserve / year', s.capex * 12], ['Cash flow / year', r.cashFlow]].map(([label, value]) => <div key={String(label)}><dt>{t(String(label))}</dt><dd>{money(Number(value))}</dd></div>)}</dl><div className="investor-ratios">{ratios.map(([label, value, unit, formula]) => <article key={label}><h3>{t(label)}</h3><strong>{value === null ? t('N/A') : unit === '%' ? percent(value) : `${new Intl.NumberFormat(locale, { maximumFractionDigits: 2 }).format(value)}${unit}`}</strong><p>{t(formula)}</p></article>)}</div><p className="investor-note">{t('N/A means the denominator is zero, including debt ratios for an all-cash purchase. Negative returns and occupancy above 100% indicate a cash shortfall under these assumptions.')}</p></details>
      </section>
    </div>
    <p><Link className="text-button" href="/guides/rental-break-even">{t('How much vacancy can a rental afford?')}</Link></p>
    <details className="client-extra investor-tax-extra"><summary>{t('Explore potential rental tax deductions')}</summary><p>{t('Optional: review interest, eligible expenses and depreciation after you understand the cash flow.')}</p><RentalTaxEstimate assumptions={s}/></details>
    <details className="client-extra investor-method"><summary>{t('What is included in this estimate?')}</summary><p>{t('NOI excludes financing, capital reserves, depreciation and income tax. Management applies to collected rent and other income; both receive the same vacancy allowance. Initial cash includes down payment, closing, renovation and starting reserves. Capital reserves reduce cash flow, not NOI. Financing assumes a fixed-rate, fully amortizing loan without mortgage insurance; include any such cost in other monthly costs.')}</p><p>{t('This is a first-year rental analysis, not a flip or sale projection. Appreciation, sale proceeds, IRR, equity multiple and after-tax returns require a holding period, exit and tax assumptions. These ratios do not guarantee returns or loan approval.')} <a href="https://mf.freddiemac.com/docs/capitalization_rate_guidance.pdf" target="_blank" rel="noreferrer">{t('Cap rate methodology')} ↗</a></p></details>
  </main></>;
}
