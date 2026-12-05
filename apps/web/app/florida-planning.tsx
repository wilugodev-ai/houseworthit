'use client';

import { useLanguage } from './language';
import './florida-planning.css';

const documentarySource = 'https://floridarevenue.com/taxes/taxesfees/pages/doc_stamp.aspx';
const intangibleSource = 'https://floridarevenue.com/taxes/taxesfees/Pages/nonrecurring_intangible_tax.aspx';

export function FloridaPlanningNotice({ investor = false }: { investor?: boolean }) {
  const { t } = useLanguage();
  return <aside className="florida-planning" aria-label={t('Florida rules and assumptions')}>
    <strong className="florida-label">{t('Florida property planning')}</strong>
    <p>{t('Florida mortgage taxes are added to upfront costs. Property taxes and insurance are estimates you can edit for the actual property.')}</p>
    <details><summary>{t('Florida rules and assumptions')}</summary>
      <dl>
        <div><dt>{t('Mortgage taxes at closing')}</dt><dd>{t('For an ordinary taxable purchase mortgage, we add $0.35 per $100 of loan principal, rounded up to the next $100, plus 0.2% intangible tax. The latter is limited to the modeled Florida property value and is assumed passed from the lender to you.')} <a href={documentarySource} target="_blank" rel="noreferrer">{t('Florida documentary stamp rules')} ↗</a> · <a href={intangibleSource} target="_blank" rel="noreferrer">{t('Florida intangible tax rules')} ↗</a></dd></div>
        <div><dt>{t('Other closing costs')}</dt><dd>{t('Enter other closing costs without these two mortgage taxes, so they are not counted twice. Deed-transfer taxes are separate: add your share to other closing costs if your contract makes you responsible. Miami-Dade has different deed rates. Recording, title, lender fees and prepaid escrows vary. Special exemptions and refinance credits are not modeled.')}</dd></div>
        <div><dt>{t('County property taxes')}</dt><dd>{t('Florida has no single statewide property-tax rate. Use the county appraiser’s estimate after purchase, rather than assuming the seller’s current bill will continue. The example percentage is not an official Florida tax rate.')} <a href="https://floridarevenue.com/property/documents/pt107.pdf" target="_blank" rel="noreferrer">{t('Florida homebuyer tax guide')} ↗</a></dd></div>
        <div><dt>{t('Homestead and assessment limits')}</dt><dd>{t(investor ? 'This model assumes a property used entirely as a rental and does not apply a homestead exemption. Ask the county appraiser about the applicable non-homestead assessment rules.' : 'Homestead, Save Our Homes and portability are not applied automatically. Eligibility, application dates and tax year matter. Enter a county-confirmed annual tax amount that reflects any benefits you qualify for.')} <a href="https://floridarevenue.com/property/Pages/Taxpayers_Exemptions.aspx" target="_blank" rel="noreferrer">{t('Florida property-tax benefits')} ↗</a> <span>{t('For 2027 and later, confirm the updated exemption and assessment rules with the county.')} <a href="https://floridarevenue.com/property/Documents/PTO_BUL_26-21.pdf" target="_blank" rel="noreferrer">{t('Florida 2027 update')} ↗</a></span></dd></div>
        <div><dt>{t('Insurance and property costs')}</dt><dd>{t('Use property-specific quotes, including wind coverage and any separate flood premium in your insurance entry. Include applicable HOA or condo dues. Review CDD charges and special assessments with your agent and add applicable amounts to your property-cost or upfront allowance.')}</dd></div>
        {!investor && <div><dt>{t('Lender qualification')}</dt><dd>{t('The 28% housing and 36% total-debt ratios are planning benchmarks, not Florida law or loan approval rules. Credit, verified income, the loan program and the lender determine qualification.')} <a href="https://guide-selling.fanniemae.com/sel/b3-6-02/debt-income-ratios" target="_blank" rel="noreferrer">{t('Lender DTI guidance')} ↗</a></dd></div>}
      </dl>
      <small>{t('Florida tax rules checked November 15, 2026. Confirm final figures with your lender, title agent and county property appraiser.')}</small>
    </details>
  </aside>;
}

export function FloridaMortgageBreakdown({ taxes }: { taxes: { documentaryStamps: number; intangibleTax: number; total: number } }) {
  const { t, locale } = useLanguage();
  const money = (value: number) => new Intl.NumberFormat(locale, { style: 'currency', currency: 'USD' }).format(value);
  return <div className="florida-closing-breakdown"><strong>{t('Florida mortgage taxes included')}</strong><dl><div><dt>{t('Mortgage documentary stamps')}</dt><dd>{money(taxes.documentaryStamps)}</dd></div><div><dt>{t('Nonrecurring intangible tax')}</dt><dd>{money(taxes.intangibleTax)}</dd></div><div className="florida-tax-total"><dt>{t('Florida mortgage taxes')}</dt><dd>{money(taxes.total)}</dd></div></dl><p>{t('Added once to your other closing costs. An all-cash purchase has no mortgage taxes. Deed-transfer tax is separate.')}</p></div>;
}

export function FloridaFederalTaxNote() {
  const { t } = useLanguage();
  return <p className="florida-federal-note">{t('For Florida property owners: these deductions use U.S. federal 2026 rules. Florida has no personal income tax. Other-state and business-entity taxes are not modeled.')} <a href="https://floridarevenue.com/faq/Pages/FAQDetails.aspx?FAQID=1466" target="_blank" rel="noreferrer">{t('Florida income-tax guidance')} ↗</a></p>;
}
