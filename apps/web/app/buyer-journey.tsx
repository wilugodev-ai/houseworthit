'use client';

import { useRef, useState, type ReactNode } from 'react';
import { buyingPower, defaults, estimate, scenarioCsv, type Scenario } from '@houseworthit/calculations';
import { GuideNumber, downloadClientCsv, printClientPlan } from './client-guide';
import { useLanguage } from './language';
import { FloridaMortgageBreakdown, FloridaPlanningNotice } from './florida-planning';
import MortgageAmortization from './homebuyers/mortgage-amortization';

type Finances = { annualIncome: number; monthlyDebts: number; purchaseSavings: number };
type Plan = { power: ReturnType<typeof buyingPower>; scenario: Scenario; finances: Finances; costs: ReturnType<typeof estimate> | null; example: boolean };
type BuyerStep = 1 | 2 | 3;

export default function BuyerJourney({ onApply, onExplore, paymentPreview, onSave, notice }: { onApply: (scenario: Scenario, finances: Finances) => void; onExplore: (tab: 'home' | 'finances') => void; paymentPreview: ReactNode; onSave: (scenario: Scenario) => void; notice: string }) {
  const { t, locale } = useLanguage();
  const [step, setStep] = useState<BuyerStep>(1);
  const [furthestStep, setFurthestStep] = useState<BuyerStep>(1);
  const formRef = useRef<HTMLFormElement>(null);
  const [gross, setGross] = useState<number | null>(null);
  const [period, setPeriod] = useState<'year' | 'month'>('year');
  const [debts, setDebts] = useState<number | null>(null);
  const [savings, setSavings] = useState<number | null>(null);
  const [downUnit, setDownUnit] = useState<'percent' | 'amount'>('percent');
  const [downPercent, setDownPercent] = useState<number | null>(5);
  const [downAmount, setDownAmount] = useState<number | null>(null);
  const [rate, setRate] = useState<number | null>(defaults.rate);
  const [years, setYears] = useState(30);
  const [taxUnit, setTaxUnit] = useState<'percent' | 'amount'>('percent');
  const [annualTax, setAnnualTax] = useState<number | null>(null);
  const [costs, setCosts] = useState({ taxPercent: defaults.taxPercent, insurance: defaults.insurance, hoa: 0, maintenancePercent: defaults.maintenancePercent, pmiPercent: defaults.pmiPercent, closingPercent: defaults.closingPercent });
  const [example, setExample] = useState(false);
  const [plan, setPlan] = useState<Plan | null>(null);
  const [exportNotice, setExportNotice] = useState('');
  const money = (n: number) => new Intl.NumberFormat(locale, { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(n);
  function go(next: BuyerStep) { setStep(next); setFurthestStep(previous => Math.max(previous, next) as BuyerStep); setExportNotice(''); requestAnimationFrame(() => document.getElementById(`buyer-step-${next}`)?.focus()); }
  function navigate(next: BuyerStep) {
    if (next === step || next > furthestStep) return;
    if (next < step) { go(next); return; }
    if (!formRef.current?.reportValidity()) return;
    if (next === 3) calculate(); else go(next);
  }
  function calculate() {
    if (gross === null || debts === null || savings === null) { go(1); return; }
    if (rate === null || (downUnit === 'percent' ? downPercent === null : downAmount === null) || (taxUnit === 'amount' && annualTax === null)) { go(2); requestAnimationFrame(() => formRef.current?.reportValidity()); return; }
    const finances = { annualIncome: gross * (period === 'month' ? 12 : 1), monthlyDebts: debts, purchaseSavings: savings };
    const assumptions: Scenario = { ...defaults, ...costs, floridaMortgageTaxes: true, ...(taxUnit === 'amount' ? { annualTax: annualTax! } : {}), downPercent: downPercent ?? 0, ...(downUnit === 'amount' ? { downAmount: downAmount! } : {}), rate, years };
    const power = buyingPower(assumptions, finances.annualIncome, debts, savings);
    const scenario = { ...assumptions, price: power.price || assumptions.price };
    const result = { power, scenario, finances, costs: power.price ? estimate(scenario) : null, example };
    setPlan(result); onApply(scenario, finances); go(3);
  }
  const monthlyRows = plan?.costs ? [
    { label: 'Principal & interest', amount: plan.costs.mortgage, color: 'var(--guide-income)' },
    { label: 'Property taxes', amount: plan.costs.tax, color: '#83a6b0' },
    { label: 'Home insurance', amount: plan.costs.insurance, color: '#b69b68' },
    { label: 'HOA & mortgage insurance', amount: plan.costs.hoa + plan.costs.pmi, color: '#a493bd' },
    { label: 'Maintenance reserve', amount: plan.costs.maintenance, color: '#c38b76' },
  ] : [];
  return <section className="wrap buyer-journey" id="calculator" aria-labelledby="buyer-guide-title"><div className="client-section-heading"><span className="eyebrow">{t('FOR YOUR FIRST FLORIDA HOME OR YOUR NEXT HOME')}</span><h1 id="buyer-guide-title">{t('Start with a home budget.')}</h1><p>{t('Three short steps to understand your starting point. Your lender will confirm what you qualify for.')}</p><FloridaPlanningNotice/></div>
    <ol className="client-stepper" aria-label={t('Home budget steps')}>{['Your finances', 'Your loan plan', 'Your estimated budget'].map((label, index) => <li key={label} data-complete={furthestStep > index + 1}><button type="button" aria-current={step === index + 1 ? 'step' : undefined} disabled={index + 1 > furthestStep} aria-controls="buyer-guide-panel" onClick={() => navigate((index + 1) as BuyerStep)}><span aria-hidden="true">{furthestStep > index + 1 && step !== index + 1 ? '✓' : index + 1}</span>{t(label)}</button></li>)}</ol>
    <p className="buyer-edit-help">{t('Select a completed step to edit your answers. Your other entries stay in place.')}</p>
    {step === 1 && paymentPreview}
    <div className="buyer-guide-panel" id="buyer-guide-panel">
      {step > 1 && <div className="buyer-step-actions"><button type="button" className="button client-secondary" onClick={() => go(step === 3 ? 2 : 1)}><span aria-hidden="true">←</span> {t(step === 3 ? 'Back to my loan plan' : 'Back to my finances')}</button>{step === 3 && <button type="button" className="button client-secondary" onClick={() => go(1)}>{t('Edit my finances')}</button>}</div>}
      {step === 1 && <form ref={formRef} onSubmit={event => { event.preventDefault(); go(2); }}><div className="guide-form-heading"><h3 id="buyer-step-1" tabIndex={-1}>{t('Tell us about your household.')}</h3><p>{t('Buying together? Use your combined income, debts and available savings.')}</p></div>
        <div className="guide-choice" role="group" aria-label={t('Income period')}>{(['year', 'month'] as const).map(unit => <button type="button" key={unit} aria-pressed={period === unit} onClick={() => { if (period !== unit && gross !== null) setGross(unit === 'month' ? gross / 12 : gross * 12); setPeriod(unit); }}>{t(unit === 'year' ? 'Yearly income' : 'Monthly income')}</button>)}</div><div className="buyer-finance-grid"><GuideNumber label={period === 'year' ? 'Household income before taxes / year' : 'Household income before taxes / month'} value={gross} onChange={setGross} min={.01} max={period === 'year' ? 1e8 : 1e8 / 12} required help="Use income before taxes and payroll deductions."/>
        <GuideNumber label="Other debt payments / month" value={debts} onChange={setDebts} max={1e8} required help="Car loans, student loans and credit-card minimums. Exclude your current rent. Enter 0 if none."/>
        <GuideNumber label="Savings available for this purchase" value={savings} onChange={setSavings} max={1e8} required help="Money for your down payment and closing costs. Keep your emergency savings separate."/>
        </div><div className="client-actions"><button type="submit" className="button">{t('Next: your loan plan')} <span aria-hidden="true">→</span></button><button type="button" className="text-button" onClick={() => { setGross(110000); setPeriod('year'); setDebts(400); setSavings(100000); setExample(true); }}>{t('Try an example')}</button></div>{example && <p className="guide-example">{t('Example numbers are filled in. Replace them with your own when you are ready.')}</p>}
      </form>}
      {step === 2 && <form ref={formRef} onInvalidCapture={event => { if (event.target instanceof HTMLElement) event.target.closest('details')?.setAttribute('open', ''); }} onSubmit={event => { event.preventDefault(); calculate(); }}><div className="guide-form-heading"><h3 id="buyer-step-2" tabIndex={-1}>{t('Choose your starting loan assumptions.')}</h3><p>{t('The rate and costs are examples. You can refine them with your agent or lender.')}</p></div>
        <div className="field-grid"><GuideNumber label="Down payment" value={downUnit === 'percent' ? downPercent : downAmount} onChange={downUnit === 'percent' ? setDownPercent : setDownAmount} unit={downUnit === 'percent' ? '%' : '$'} max={downUnit === 'percent' ? 100 : 1e7} required help="This is the amount you put toward the home price. Closing costs are added separately."/>
        <label className="guide-field" htmlFor="buyer-down-unit">{t('Down payment input unit')}<select id="buyer-down-unit" value={downUnit} onChange={e => setDownUnit(e.target.value as 'percent' | 'amount')}><option value="percent">{t('% of home price')}</option><option value="amount">{t('Dollar amount')}</option></select></label>
        <GuideNumber label="Mortgage interest rate" value={rate} onChange={setRate} unit="%" max={25} required/>
        <label className="guide-field" htmlFor="buyer-loan-years">{t('Loan term')}<select id="buyer-loan-years" value={years} onChange={e => setYears(Number(e.target.value))}>{[10, 15, 20, 25, 30, 40].map(year => <option value={year} key={year}>{year} {t('years')}</option>)}</select></label></div>
        <details className="client-extra"><summary>{t('Adjust taxes, insurance and other costs')}</summary><p>{t('These starting estimates vary by property and location. Update them before relying on your plan.')}</p><div className="field-grid">
        <GuideNumber label={taxUnit === 'amount' ? 'Annual property tax after purchase' : 'Estimated property tax / year'} value={taxUnit === 'amount' ? annualTax : costs.taxPercent} onChange={taxUnit === 'amount' ? setAnnualTax : n => setCosts(previous => ({ ...previous, taxPercent: n ?? 0 }))} unit={taxUnit === 'amount' ? '$' : '%'} max={taxUnit === 'amount' ? 1e8 : 100} required={taxUnit === 'amount'} help={taxUnit === 'amount' ? 'Use a county-confirmed annual tax estimate after the ownership change and any exemptions you qualify for.' : 'Example percentage, not a Florida statewide rate. Confirm a post-purchase estimate with the county appraiser.'}/>
        <label className="guide-field" htmlFor="buyer-tax-unit">{t('Property-tax input unit')}<select id="buyer-tax-unit" value={taxUnit} onChange={event => setTaxUnit(event.target.value as 'percent' | 'amount')}><option value="percent">{t('% of home price')}</option><option value="amount">{t('Annual dollar amount')}</option></select></label>
        {([
          ['insurance', 'Home insurance / month', '$', 10000], ['hoa', 'HOA / month', '$', 10000], ['maintenancePercent', 'Maintenance / year', '%', 10], ['pmiPercent', 'PMI / year of loan', '%', 5], ['closingPercent', 'Other closing cost allowance', '%', 15],
        ] as const).map(([key, label, unit, max]) => <GuideNumber key={key} label={label} unit={unit} max={max} help={key === 'closingPercent' ? 'Exclude Florida mortgage documentary stamps and intangible tax. We add them separately. Include any deed-transfer tax you agree to pay.' : key === 'insurance' ? 'Include wind coverage and any separate flood insurance premium. Use a property-specific quote.' : undefined} value={costs[key]} onChange={n => setCosts(prev => ({ ...prev, [key]: n ?? 0 }))}/>)}</div></details>
        <div className="client-actions"><button type="submit" className="button">{t('See my estimated budget')} <span aria-hidden="true">→</span></button><button type="button" className="text-button" onClick={() => go(1)}>{t('Back to my finances')}</button></div>
      </form>}
      {step === 3 && plan && <div className="buyer-plan-result"><div className="guide-form-heading"><span className="guide-tag">{t(plan.example ? 'EXAMPLE PLAN' : 'YOUR PLANNING ESTIMATE')}</span><h3 id="buyer-step-3" tabIndex={-1}>{t('A starting point for your home search.')}</h3></div>
        <div className="buyer-answer"><div><span>{t('Estimated home price limit')}</span><strong>{plan.power.price ? <>{t(plan.power.capped ? 'At least' : 'Up to')} {money(plan.power.price)}</> : t('More room to prepare')}</strong><p>{t(plan.power.price ? 'Based on your income, debt payments, savings and the loan assumptions you selected.' : 'No home price in the modeled range fits yet. Review your savings, debts and down payment assumptions with your lender.')}</p></div>
        {plan.costs && <div className="buyer-answer-metrics"><div><span>{t('Estimated monthly home cost')}</span><strong>{money(plan.costs.monthly)}</strong><small>{t('Includes maintenance, taxes and insurance')}</small></div><div><span>{t('Estimated cash to close')}</span><strong>{money(plan.costs.cashToClose)}</strong><small>{t('Down payment + estimated closing costs')}</small></div></div>}</div>
        {plan.costs && <figure className="buyer-cost-graphic"><figcaption>{t('Where your monthly payment goes')}</figcaption><div className="guide-cost-stack" role="img" aria-label={monthlyRows.map(row => `${t(row.label)}: ${money(row.amount)}`).join('; ')}>{monthlyRows.map(row => <span key={row.label} style={{ width: `${plan.costs!.monthly ? row.amount / plan.costs!.monthly * 100 : 0}%`, background: row.color }}/>)}</div><dl>{monthlyRows.map(row => <div key={row.label}><dt><i style={{ background: row.color }}/>{t(row.label)}</dt><dd>{money(row.amount)}</dd></div>)}</dl></figure>}
        {plan.costs && <FloridaMortgageBreakdown taxes={plan.costs.floridaTaxes}/>}
        {plan.costs && <MortgageAmortization scenario={plan.scenario} example={plan.example} onEdit={() => go(2)}/>}
        <div className="client-next-step"><strong>{t('Your next step')}</strong><p>{t('Talk through this budget with your agent and request a lender preapproval. Credit, verified income and the loan program determine what you qualify for.')}</p><a href="https://www.consumerfinance.gov/owning-a-home/explore/get-a-preapproval-letter/" target="_blank" rel="noreferrer">{t('Understand lender preapproval')} ↗</a></div>
        <div className="client-actions">{plan.costs && <><button className="button" type="button" onClick={() => onExplore('home')}>{t('Check a specific home')} <span aria-hidden="true">→</span></button><button className="button client-secondary" type="button" onClick={() => printClientPlan('buyer')}>{t('Print / Save PDF')}</button><button className="text-button" type="button" onClick={() => { try { downloadClientCsv(scenarioCsv(plan.scenario, plan.finances), 'houseworthit-home-budget.csv'); setExportNotice('Your plan download has started.'); } catch { setExportNotice('Unable to download. Please try again.'); } }}>{t('Download my plan (CSV)')}</button><button className="text-button" type="button" onClick={() => onSave(plan.scenario)}>{t('Save this home plan')}</button></>}<button className="button client-secondary" type="button" onClick={() => go(1)}>{t('Edit my finances')}</button><button className="button client-secondary" type="button" onClick={() => go(2)}>{t('Edit my loan plan')}</button></div>
        <details className="client-extra" data-print-expand><summary>{t('How was this estimated?')}</summary><p>{t('Uses 28% of gross income for housing and 36% for housing plus other debts, together with your purchase savings. These are planning benchmarks. Lender requirements and your everyday living expenses may differ.')}</p><dl className="client-plan-assumptions"><div><dt>{t('Annual income before taxes')}</dt><dd>{money(plan.finances.annualIncome)}</dd></div><div><dt>{t('Other monthly debt payments')}</dt><dd>{money(plan.finances.monthlyDebts)}</dd></div><div><dt>{t('Savings available for purchase')}</dt><dd>{money(plan.finances.purchaseSavings)}</dd></div><div><dt>{t('Down payment')}</dt><dd>{plan.scenario.downAmount === undefined ? `${plan.scenario.downPercent}%` : money(plan.scenario.downAmount)}</dd></div><div><dt>{t('Mortgage interest rate')}</dt><dd>{plan.scenario.rate}%</dd></div><div><dt>{t('Loan term')}</dt><dd>{plan.scenario.years} {t('years')}</dd></div></dl><button type="button" className="text-button" onClick={() => onExplore('finances')}>{t('Review my take-home budget and property costs')} →</button></details>
        <p className="guide-fine-print">{t('Planning estimate. No credit check or lender approval. Prepaid adjustments, credits, deposits, moving costs and emergency reserves are not included in cash to close.')}</p>
      </div>}
      <p className="status" role="status">{t(exportNotice || notice)}</p>
    </div>
  </section>;
}
