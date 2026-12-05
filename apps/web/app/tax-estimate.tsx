'use client';

import Link from 'next/link';
import { useId, useState } from 'react';
import { estimate, estimateBuildingBasis, investment, mortgageTaxYear, personalTaxEstimate, rentalTaxEstimate, type Scenario, type InvestorInput, type LandAllocationUnit, type TaxFilingStatus } from '@houseworthit/calculations';
import { useLanguage } from './language';
import { BuildingAllocationChart, DeductionBreakdownChart } from './tax-charts';
import { FloridaFederalTaxNote } from './florida-planning';
import './tax-estimate.css';

const standardAmounts: Record<TaxFilingStatus, number> = { single: 16100, joint: 32200, head: 24150, separate: 16100 };
const filingOptions: [TaxFilingStatus, string][] = [['single', 'Single'], ['joint', 'Married filing jointly / qualifying surviving spouse'], ['head', 'Head of household'], ['separate', 'Married filing separately']];
const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

function DollarInput({ label, value, onChange, help, empty = false }: { label: string; value: number | null; onChange: (value: number | null) => void; help?: string; empty?: boolean }) {
  const id = useId();
  const { t } = useLanguage();
  return <label className="tax-field" htmlFor={id}>{t(label)}<div className="unit-input"><input id={id} type="number" min="0" max="1000000000000" step="0.01" value={value === null ? '' : Math.round(value * 100) / 100} placeholder={empty ? t('Enter amount') : undefined} aria-describedby={help ? `${id}-help` : undefined} onChange={event => onChange(event.target.value === '' ? null : Math.min(1e12, Math.max(0, Number(event.target.value) || 0)))}/><span>$</span></div>{help && <small id={`${id}-help`}>{t(help)}</small>}</label>;
}

function TaxSources({ rental = false }: { rental?: boolean }) {
  const { t } = useLanguage();
  const sources = rental ? [
    ['IRS rental deductions & depreciation', 'https://www.irs.gov/publications/p527'],
    ['IRS rental loss limitations', 'https://www.irs.gov/taxtopics/tc415'],
  ] : [
    ['IRS mortgage interest rules', 'https://www.irs.gov/publications/p936'],
    ['IRS corrected 2026 SALT limits', 'https://www.irs.gov/forms-pubs/correction-to-state-and-local-income-tax-deduction-amount-in-the-2026-form-1040-es'],
    ['IRS 2026 deduction guidance', 'https://www.irs.gov/publications/p505'],
  ];
  return <div className="tax-sources">{sources.map(([label, href]) => <a key={href} href={href} target="_blank" rel="noreferrer">{t(label)} <span aria-hidden="true">↗</span></a>)}</div>;
}

export function PersonalTaxEstimate({ scenario, annualIncome }: { scenario: Scenario; annualIncome: number }) {
  const { t, locale } = useLanguage();
  const [filingStatus, setFilingStatus] = useState<TaxFilingStatus>('single');
  const [magiOverride, setMagi] = useState<number | null>(null);
  const [otherTaxes, setOtherTaxes] = useState(0);
  const [otherItemized, setOtherItemized] = useState(0);
  const [standardOverride, setStandard] = useState<number | null>(null);
  const costs = estimate(scenario);
  const magi = magiOverride ?? annualIncome;
  const result = personalTaxEstimate({ loan: costs.principal, rate: scenario.rate, years: scenario.years, annualPropertyTax: costs.tax * 12, filingStatus, magi, otherStateLocalTaxes: otherTaxes, otherItemizedDeductions: otherItemized, standardDeduction: standardOverride ?? undefined });
  const highIncome = magi > (filingStatus === 'joint' ? 768700 : filingStatus === 'separate' ? 384350 : 640600);
  const money = (n: number) => new Intl.NumberFormat(locale, { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(n);
  return <section className="tax-estimate" id="home-tax-deductions" aria-labelledby="home-tax-heading">
    <div className="tax-heading"><div><span className="eyebrow">{t('U.S. FEDERAL TAXES · 2026')}</span><h2 id="home-tax-heading">{t('What could you deduct?')}</h2></div><Link href="/investors#rental-tax-deductions">{t('Explore rental deductions')} ↗</Link></div>
    <p className="tax-intro">{t('Estimate mortgage-interest and property-tax deductions for a personal home. A deduction reduces taxable income; it is not a refund.')}</p>
    <FloridaFederalTaxNote/>
    <div className="tax-grid"><div className="tax-inputs"><div className="field-grid">
      <label className="tax-field" htmlFor="tax-filing-status">{t('Filing status')}<select id="tax-filing-status" value={filingStatus} onChange={event => { setFilingStatus(event.target.value as TaxFilingStatus); setStandard(null); }}>{filingOptions.map(([value, label]) => <option value={value} key={value}>{t(label)}</option>)}</select></label>
      <DollarInput label="Modified adjusted gross income (MAGI)" value={magi} onChange={setMagi} help="Starts with your gross income above as an example. Replace it with your estimated tax MAGI."/>
      <DollarInput label="Other state & local taxes / year" value={otherTaxes} onChange={value => setOtherTaxes(value ?? 0)} help="Eligible income OR sales taxes and other property taxes. Exclude this home's property tax."/>
      <DollarInput label="Other eligible itemized deductions" value={otherItemized} onChange={value => setOtherItemized(value ?? 0)} help="After applicable limits, including the 2026 charity floor. Exclude state/local taxes and this mortgage interest."/>
    </div><details className="tax-details"><summary>{t('Adjust your standard deduction')}</summary><DollarInput label="Standard deduction used" value={standardOverride ?? standardAmounts[filingStatus]} onChange={setStandard} help="Default is the 2026 base amount. Adjust for age, blindness or dependent status. Enter 0 if filing separately and your spouse itemizes."/><button className="text-button" type="button" onClick={() => setStandard(null)}>{t('Use the base standard deduction')}</button></details></div>
    <div className="tax-results"><div className="tax-total"><span>{t('Potential property deductions')}</span><strong>{money(result.propertyDeductions)}</strong><small>{t('Mortgage interest + eligible property tax, before other limits')}</small></div>
      <dl className="tax-breakdown"><div><dt>{t('Estimated interest · first 12 payments')}</dt><dd>{money(result.annualInterest)}</dd></div><div><dt>{t('Mortgage interest after debt limit')}</dt><dd>{money(result.deductibleInterest)}</dd></div><div><dt>{t('Property tax within remaining SALT limit')}</dt><dd>{money(result.deductiblePropertyTax)}</dd></div><div><dt>{t('Your combined SALT limit')}</dt><dd>{money(result.saltCap)}</dd></div></dl>
      <div className="tax-benefit"><span>{t('Additional deduction from this home')}</span><strong>{money(result.additionalDeduction)}</strong><p>{t('Compares your larger standard or itemized deduction with and without this home. Before other tax limits; not tax savings.')}</p></div>
      <dl className="tax-breakdown tax-comparison"><div><dt>{t('Deduction without this home')}</dt><dd>{money(result.baselineDeduction)}</dd></div><div><dt>{t('Deduction with this home')}</dt><dd>{money(result.deductionWithProperty)}</dd></div></dl>
      {result.additionalDeduction === 0 && <p className="tax-note">{t('These assumptions do not increase your deduction beyond what is already available without this home.')}</p>}
      {highIncome && <p className="tax-notice">{t('High-income estimate: the 2026 itemized-deduction reduction is not calculated. Your allowed deduction may be lower; taxable-income details are needed.')}</p>}
    </div></div>
    <details className="tax-details tax-method"><summary>{t('Tax assumptions & IRS sources')}</summary><p>{t('Uses the first 12 scheduled payments on the loan above, with no extra payments. Assumes one new mortgage used entirely to buy, build or substantially improve this secured personal home. The debt limit uses the estimated average balance. Actual tax-year interest can differ.')}</p><p>{t('Property tax shares the SALT cap with other eligible state/local taxes. Only the remaining cap is attributed to this home. Enter qualifying taxes paid, excluding special assessments and service charges.')}</p><p>{t('Mortgage-insurance deductions, points, other mortgages, AMT, tax credits and the 2026 high-income itemized-deduction reduction are not included. Personal-home principal, insurance, HOA and maintenance are not deducted. Mixed rental/personal use and state income-tax returns are outside this estimate.')}</p><TaxSources/></details>
  </section>;
}

type RentalAmountKey = 'annualIncome' | 'annualInterest' | 'annualPropertyTax' | 'annualInsurance' | 'annualHoa' | 'annualUtilities' | 'annualManagement' | 'annualRepairs' | 'otherAnnualExpenses';
const rentalLabels: [RentalAmountKey, string][] = [
  ['annualIncome', 'Rental income received / year'], ['annualInterest', 'Rental mortgage interest / year'], ['annualPropertyTax', 'Rental property tax / year'], ['annualInsurance', 'Rental insurance / year'], ['annualHoa', 'Deductible rental HOA / year'], ['annualUtilities', 'Rental utilities / year'], ['annualManagement', 'Rental management fees / year'], ['annualRepairs', 'Qualifying repairs paid / year'], ['otherAnnualExpenses', 'Other eligible rental expenses / year'],
];

export function RentalTaxEstimate({ assumptions }: { assumptions: InvestorInput }) {
  const { t, locale } = useLanguage();
  const basisId = useId();
  const [basisMode, setBasisMode] = useState<'estimate' | 'manual'>('estimate');
  const [manualBasis, setManualBasis] = useState<number | null>(null);
  const [landAllocation, setLandAllocation] = useState<number | null>(null);
  const [landUnit, setLandUnit] = useState<LandAllocationUnit>('percent');
  const [firstServiceMonth, setFirstServiceMonth] = useState<number | null>(null);
  const [overrides, setOverrides] = useState<Partial<Record<RentalAmountKey, number>>>({});
  const landLimit = landUnit === 'percent' ? 100 : assumptions.price;
  const invalidLand = landAllocation !== null && landAllocation > landLimit;
  const allocation = estimateBuildingBasis(assumptions.price, invalidLand ? null : landAllocation, landUnit);
  const buildingBasis = basisMode === 'manual' ? manualBasis : allocation?.buildingBasis ?? null;
  const investor = investment(assumptions);
  const loan = mortgageTaxYear(investor.loan, assumptions.rate, assumptions.years);
  const defaults: Record<RentalAmountKey, number> = { annualIncome: investor.income, annualInterest: loan.annualInterest, annualPropertyTax: assumptions.taxes, annualInsurance: assumptions.insurance, annualHoa: assumptions.hoa * 12, annualUtilities: assumptions.utilities * 12, annualManagement: investor.income * assumptions.management / 100, annualRepairs: 0, otherAnnualExpenses: 0 };
  const amounts = { ...defaults, ...overrides };
  const result = buildingBasis === null ? null : rentalTaxEstimate({ loan: investor.loan, rate: assumptions.rate, years: assumptions.years, ...amounts, buildingBasis, firstServiceMonth });
  const money = (n: number) => new Intl.NumberFormat(locale, { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(n);
  function updateAmount(key: RentalAmountKey, value: number | null) { setOverrides(previous => { const next = { ...previous }; if (value === null) delete next[key]; else next[key] = value; return next; }); }
  function changeBasisMode(mode: 'estimate' | 'manual') {
    if (mode === 'manual' && manualBasis === null) setManualBasis(allocation?.buildingBasis ?? null);
    setBasisMode(mode);
  }
  function changeLandUnit(unit: LandAllocationUnit) {
    if (landAllocation !== null && unit !== landUnit) setLandAllocation(unit === 'amount' ? assumptions.price * (landAllocation / 100) : landAllocation / assumptions.price * 100);
    setLandUnit(unit);
  }
  return <section className="tax-estimate" id="rental-tax-deductions" aria-labelledby="rental-tax-heading">
    <div className="tax-heading"><div><span className="eyebrow">{t('U.S. FEDERAL TAXES · 2026')}</span><h2 id="rental-tax-heading">{t('See your rental deductions.')}</h2></div><Link href="/homebuyers#home-tax-deductions">{t('Explore personal-home deductions')} ↗</Link></div>
    <p className="tax-intro">{t('Estimate eligible expenses, mortgage interest and building depreciation for a property used entirely as a residential rental.')}</p>
    <FloridaFederalTaxNote/>
    <div className="tax-grid"><div className="tax-inputs"><div className="tax-basis">
      <label className="tax-field" htmlFor={`${basisId}-mode`}>{t('Building basis method')}<select id={`${basisId}-mode`} value={basisMode} onChange={event => changeBasisMode(event.target.value as 'estimate' | 'manual')}><option value="estimate">{t('Estimate from purchase price')}</option><option value="manual">{t('Enter building basis directly')}</option></select></label>
      {basisMode === 'estimate' ? <>
        <dl className="tax-breakdown tax-basis-price"><div><dt>{t('Purchase price from investor calculator')}</dt><dd>{money(assumptions.price)}</dd></div></dl>
        <div className="field-grid tax-land-fields">
          <label className="tax-field" htmlFor={`${basisId}-land`}>{t('Land allocation')}<div className="unit-input"><input id={`${basisId}-land`} type="number" min="0" max={landLimit} step="any" value={landAllocation === null ? '' : Math.round(landAllocation * 100) / 100} placeholder={t('Enter amount')} aria-invalid={invalidLand} aria-describedby={`${basisId}-land-help${invalidLand ? ` ${basisId}-land-error` : ''}`} onChange={event => setLandAllocation(event.target.value === '' ? null : Math.min(1e12, Math.max(0, Number(event.target.value) || 0)))}/><span>{landUnit === 'percent' ? '%' : '$'}</span></div></label>
          <label className="tax-field" htmlFor={`${basisId}-unit`}>{t('Land allocation unit')}<select id={`${basisId}-unit`} value={landUnit} onChange={event => changeLandUnit(event.target.value as LandAllocationUnit)}><option value="percent">{t('% of purchase price')}</option><option value="amount">{t('Dollar amount')}</option></select></label>
        </div>
        <p className="tax-note" id={`${basisId}-land-help`}>{t('Use the land share at purchase from an appraisal, or the land-to-total ratio on your property-tax assessment. No land percentage is assumed.')}{landUnit === 'amount' && <> {t('Enter the part of the purchase price allocated to land, not a raw assessed land value.')}</>}</p>
        {invalidLand && <p className="tax-notice" role="alert" id={`${basisId}-land-error`}>{t('Land allocation cannot exceed the purchase price. Check the amount or percentage.')}</p>}
        {allocation && <dl className="tax-breakdown tax-basis-result"><div><dt>{t('Allocated land cost')}</dt><dd>{money(allocation.landAmount)}</dd></div><div><dt>{t('Estimated building basis')}</dt><dd><output aria-live="polite">{money(allocation.buildingBasis)}</output></dd></div></dl>}
        <p className="tax-note">{t('Purchase price minus allocated land cost. For eligible closing costs, improvements or other basis adjustments, enter your building basis directly.')}</p>
      </> : <DollarInput label="Depreciable building basis · excludes land" value={manualBasis} onChange={setManualBasis} empty help="Enter the eligible building basis, not the whole purchase price. Land is never depreciated. Enter 0 only if no depreciation is being modeled."/>}
    </div><div className="field-grid">
      <label className="tax-field" htmlFor="rental-service-month">{t('Ready and available for rent')}<select id="rental-service-month" value={firstServiceMonth ?? 'prior'} onChange={event => setFirstServiceMonth(event.target.value === 'prior' ? null : Number(event.target.value))}><option value="prior">{t('Before 2026 · full year')}</option>{months.map((month, index) => <option key={month} value={index + 1}>{t(month)} 2026</option>)}</select><small>{t('The first service month changes depreciation only. Enter actual annual income and expenses for that rental period below.')}</small></label>
    </div><details className="tax-details" open><summary>{t('Review annual rental income & expenses')}</summary><p>{t('Figures follow the investor calculator until edited here. Interest starts with 12 scheduled payments. Replace these with eligible amounts for your tax year; clearing a field restores its calculator value.')}</p><div className="field-grid">{rentalLabels.map(([key, label]) => <DollarInput key={key} label={label} value={amounts[key]} onChange={value => updateAmount(key, value)} help={key === 'annualRepairs' ? 'Starts at 0. Include qualifying repairs actually paid, not savings set aside or capital improvements.' : undefined}/>)}</div><button type="button" className="text-button" onClick={() => setOverrides({})}>{t('Reset annual tax amounts')}</button></details></div>
    <div className="tax-results">
      {result ? <>
        {basisMode === 'estimate' && <BuildingAllocationChart allocation={allocation}/>}
        <div className="tax-total"><span>{t('Estimated eligible rental deductions')}</span><strong>{money(result.totalDeductions)}</strong><small>{t('Before individual deduction and loss limitations')}</small></div>
        <DeductionBreakdownChart interest={result.annualInterest} expenses={result.ordinaryExpenses} depreciation={result.depreciation}/>
        <dl className="tax-breakdown"><div><dt>{t('Rental income received')}</dt><dd>{money(amounts.annualIncome)}</dd></div></dl>
        <div className="tax-benefit"><span>{t('Rental income after modeled deductions')}</span><strong>{money(result.taxableRentalIncome)}</strong><p>{t('Before passive-activity, at-risk and other individual tax limits. This does not change the cash-flow estimate above.')}</p></div>
        {result.taxableRentalIncome < 0 && <p className="tax-notice">{t('A rental loss is not automatically deductible against salary or other income. Some or all may be suspended under passive-activity or at-risk rules.')}</p>}
      </> : <div className="tax-empty">
        {basisMode === 'estimate' ? <BuildingAllocationChart allocation={null}/> : <span className="tax-empty-icon" aria-hidden="true">⌂</span>}
        <h3>{t(basisMode === 'estimate' ? 'Enter the land allocation to see your estimate.' : 'Add the building basis to see your estimate.')}</h3><p>{t('We do not guess the land value or count the whole purchase price as depreciable.')}</p>
      </div>}
    </div></div>
    <details className="tax-details tax-method"><summary>{t('Tax assumptions & IRS sources')}</summary><p>{t('Models ordinary residential rental buildings using 27.5-year straight-line depreciation. First-year depreciation uses the mid-month convention; full-year treatment assumes the building was already in service before 2026 and remains in service all year.')}</p><p>{t('Only qualifying rental expenses are included. Mortgage principal, down payment, cash reserves and capital-reserve contributions are not deductions. Initial renovation and closing costs are not automatically deducted; eligible capital costs may belong in basis.')}</p><p>{t('Assumes 100% rental use. Land, mixed personal use, conversion from a personal home, separate assets, accelerated depreciation, ADS, QBI, NIIT, state taxes and individual loss limitations are not modeled. Confirm the basis and deductible amounts with a qualified tax professional before filing.')}</p><TaxSources rental/></details>
  </section>;
}
