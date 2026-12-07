export { investment, investmentStress, investorDefaults, type InvestorInput, type InvestmentStressInput } from './investor';
export { estimateBuildingBasis, mortgageTaxYear, personalTaxEstimate, rentalTaxEstimate, type LandAllocationUnit, type TaxFilingStatus, type PersonalTaxInput, type RentalTaxInput } from './tax';
import { floridaMortgageTaxes } from './florida';
export { floridaMortgageTaxes } from './florida';
export type Scenario = {
  price: number; downPercent: number; downAmount?: number; rate: number; years: number;
  taxPercent: number; annualTax?: number; insurance: number; hoa: number; maintenancePercent: number;
  pmiPercent: number; closingPercent: number; floridaMortgageTaxes?: boolean;
};
export const defaults: Scenario = { price: 425000, downPercent: 20, rate: 6.5, years: 30, taxPercent: 1.1, insurance: 150, hoa: 0, maintenancePercent: 1, pmiPercent: 0.5, closingPercent: 3 };
export const bounds: Record<Exclude<keyof Scenario, 'floridaMortgageTaxes'>, [number, number]> = {
  price: [10000, 10000000], downPercent: [0, 100], downAmount: [0, 10000000], rate: [0, 25], years: [1, 40],
  taxPercent: [0, 100], annualTax: [0, 100000000], insurance: [0, 10000], hoa: [0, 10000],
  maintenancePercent: [0, 10], pmiPercent: [0, 5], closingPercent: [0, 15]
};
export function validateScenario(input: unknown): Scenario {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('A scenario object is required.');
  const result = {} as Scenario;
  for (const key of Object.keys(bounds) as (keyof typeof bounds)[]) {
    const value = (input as Record<string, unknown>)[key];
    if ((key === 'annualTax' || key === 'downAmount') && value === undefined) continue;
    const [min, max] = bounds[key];
    if (typeof value !== 'number' || !Number.isFinite(value) || value < min || value > max || (key === 'years' && !Number.isInteger(value))) throw new Error(`Invalid ${key}: expected ${min}–${max}${key === 'years' ? ' whole years' : ''}.`);
    result[key] = value;
  }
  const florida = (input as Record<string, unknown>).floridaMortgageTaxes;
  if (florida !== undefined) {
    if (typeof florida !== 'boolean') throw new Error('Invalid Florida mortgage tax setting.');
    result.floridaMortgageTaxes = florida;
  }
  return result;
}
export function estimate(input: Scenario) {
  const s = validateScenario(input);
  const downPayment = s.downAmount === undefined ? s.price * (s.downPercent / 100) : Math.min(s.price, s.downAmount);
  const principal = s.price - downPayment;
  const months = s.years * 12;
  const rate = s.rate / 1200;
  const mortgage = rate === 0 ? principal / months : principal * (rate / -Math.expm1(-months * Math.log1p(rate)));
  const tax = s.annualTax === undefined ? s.price * s.taxPercent / 1200 : s.annualTax / 12;
  const maintenance = s.price * s.maintenancePercent / 1200;
  const pmi = downPayment + Number.EPSILON * s.price < s.price * 0.2 ? principal * s.pmiPercent / 1200 : 0;
  const otherClosingCosts = s.price * s.closingPercent / 100;
  const floridaTaxes = floridaMortgageTaxes(s.floridaMortgageTaxes ? principal : 0, s.price);
  const closingCosts = otherClosingCosts + floridaTaxes.total;
  return { mortgage, tax, insurance: s.insurance, hoa: s.hoa, maintenance, pmi,
    monthly: mortgage + tax + s.insurance + s.hoa + maintenance + pmi,
    downPayment, principal, closingCosts, otherClosingCosts, floridaTaxes, cashToClose: downPayment + closingCosts,
    totalInterest: Math.max(0, mortgage * months - principal) };
}

type AmortizationAmounts = { payment: number; principal: number; interest: number; balance: number };
export type AmortizationMonth = AmortizationAmounts & { month: number };
export type AmortizationYear = AmortizationAmounts & { year: number };

/** Fixed-rate payments before display rounding. Any extra principal starts with payment one. */
export function amortizationSchedule(input: Scenario, extraMonthlyPrincipal = 0) {
  if (!Number.isFinite(extraMonthlyPrincipal) || extraMonthlyPrincipal < 0) throw new Error('Extra principal must be a nonnegative finite amount.');
  const { principal: loanAmount, mortgage: monthlyPayment, totalInterest: scheduledInterest } = estimate(input);
  const months: AmortizationMonth[] = [];
  const years: AmortizationYear[] = [];
  const termMonths = loanAmount > 0 ? input.years * 12 : 0;
  const monthlyRate = input.rate / 1200;
  let balance = loanAmount;
  let annualPrincipal = 0;
  let annualInterest = 0;
  let accruedInterest = 0;

  for (let month = 1; month <= termMonths && balance > 0; month++) {
    const interest = balance * monthlyRate;
    const plannedPrincipal = monthlyPayment - interest + extraMonthlyPrincipal;
    // A rounding residual on an exact payoff must not create another installment.
    const precision = Number.EPSILON * loanAmount * month;
    const principal = month === termMonths || balance - plannedPrincipal <= precision ? balance : plannedPrincipal;
    balance -= principal;
    months.push({ month, payment: principal + interest, principal, interest, balance });
    annualPrincipal += principal;
    annualInterest += interest;
    accruedInterest += interest;

    if (month % 12 === 0 || balance === 0) {
      years.push({ year: Math.ceil(month / 12), payment: annualPrincipal + annualInterest, principal: annualPrincipal, interest: annualInterest, balance });
      annualPrincipal = 0;
      annualInterest = 0;
    }
  }

  const totalInterest = extraMonthlyPrincipal === 0 ? scheduledInterest : Math.min(scheduledInterest, accruedInterest);
  return { loanAmount, monthlyPayment, totalInterest, totalPaid: loanAmount + totalInterest, months, years };
}

export function cashAfterClosing(savings: number, cashToClose: number, movingCosts: number, repairs: number, monthlyExpenses: number | null = null) {
  const amounts = [savings, cashToClose, movingCosts, repairs, monthlyExpenses ?? 0];
  if (amounts.some(amount => !Number.isFinite(amount) || amount < 0)) throw new Error('Savings and costs must be nonnegative finite amounts.');
  const afterCosts = savings - cashToClose - movingCosts - repairs;
  // Sub-cent residue should not turn a balanced budget into a reported shortfall.
  const cashRemaining = Math.abs(afterCosts) < 0.005 ? 0 : afterCosts;
  const monthsOfExpenses = monthlyExpenses !== null && monthlyExpenses > 0 ? Math.max(0, cashRemaining) / monthlyExpenses : null;
  return { cashRemaining, monthsOfExpenses };
}

/** Compare the two “In 5 years” amounts from page 3 of a lender's Loan Estimate. */
export function fiveYearBorrowingCost(totalPaid: number, principalRepaid: number) {
  if (!Number.isFinite(totalPaid) || !Number.isFinite(principalRepaid) || principalRepaid < 0 || totalPaid < principalRepaid) {
    throw new Error('Five-year amounts must be finite, with principal repaid between zero and the total paid.');
  }
  return totalPaid - principalRepaid;
}

export function buyingPower(input: Scenario, annualIncome: number, monthlyDebts: number, savings: number) {
  const s = validateScenario(input);
  for (const value of [annualIncome, monthlyDebts, savings]) if (!Number.isFinite(value) || value < 0) throw new Error('Finances must be nonnegative finite numbers.');
  const gross = annualIncome / 12;
  const housingBudget = Math.max(0, Math.min(gross * 0.28, gross * 0.36 - monthlyDebts));
  const fits = (price: number) => { const r = estimate({ ...s, price }); return r.monthly - r.maintenance <= housingBudget && r.cashToClose <= savings; };
  if (!fits(10000) || annualIncome === 0) return { price: 0, housingBudget, capped: false };
  let low = 10000; let high = 10000000;
  for (let i = 0; i < 60; i++) { const mid = (low + high) / 2; if (fits(mid)) low = mid; else high = mid; }
  return { price: Math.floor(low), housingBudget, capped: fits(10000000) };
}

export type HouseholdFinances = {
  annualIncome: number;
  monthlyDebts: number;
  purchaseSavings: number;
  monthlyTakeHome?: number | null;
  monthlyLivingExpenses?: number | null;
};

export function financialSnapshot(input: Scenario, finances: HouseholdFinances) {
  const { annualIncome, monthlyDebts, purchaseSavings, monthlyTakeHome = null, monthlyLivingExpenses = null } = finances;
  for (const value of [annualIncome, monthlyDebts, purchaseSavings]) {
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) throw new Error('Finances must be nonnegative finite numbers.');
  }
  for (const value of [monthlyTakeHome, monthlyLivingExpenses]) {
    if (value !== null && (typeof value !== 'number' || !Number.isFinite(value) || value < 0)) throw new Error('Monthly budget amounts must be nonnegative finite numbers or omitted.');
  }
  const costs = estimate(input);
  const grossMonthly = annualIncome / 12;
  const housingPayment = costs.mortgage + costs.tax + costs.insurance + costs.hoa + costs.pmi;

  return {
    estimatedLtv: costs.principal / input.price * 100,
    housingRatio: grossMonthly > 0 ? housingPayment / grossMonthly * 100 : null,
    debtToIncome: grossMonthly > 0 ? (housingPayment + monthlyDebts) / grossMonthly * 100 : null,
    cashAfterClosing: purchaseSavings - costs.cashToClose,
    monthlyBreathingRoom: monthlyTakeHome !== null && monthlyLivingExpenses !== null
      ? monthlyTakeHome - costs.monthly - monthlyDebts - monthlyLivingExpenses
      : null,
  };
}

export function scenarioCsv(input: Scenario, finances: HouseholdFinances) {
  const s = validateScenario(input);
  const snapshot = financialSnapshot(s, finances);
  const costs = estimate(s);
  const power = buyingPower(s, finances.annualIncome, finances.monthlyDebts, finances.purchaseSavings);
  const rows: string[][] = [['Section', 'Metric', 'Value', 'Unit', 'Notes']];
  const add = (section: string, metric: string, value: number | string | null | undefined, unit = '', notes = '') => {
    rows.push([section, metric, typeof value === 'number' ? value.toFixed(unit === 'years' ? 0 : 2) : value ?? '', unit, notes]);
  };
  add('Home assumptions', 'Home price', s.price, 'USD');
  if (s.downAmount === undefined) add('Home assumptions', 'Down payment', s.downPercent, '%');
  else add('Home assumptions', 'Down payment', s.downAmount, 'USD', 'Fixed dollar amount; capped at the price for an all-cash purchase.');
  add('Home assumptions', 'Mortgage interest rate', s.rate, '%/year', 'Interest rate, not APR.');
  add('Home assumptions', 'Loan term', s.years, 'years');
  if (s.annualTax === undefined) add('Home assumptions', 'Property tax rate', s.taxPercent, '%/year');
  else add('Home assumptions', 'Annual property tax', s.annualTax, 'USD/year');
  add('Home assumptions', 'Home insurance', s.insurance, 'USD/month');
  add('Home assumptions', 'HOA', s.hoa, 'USD/month');
  add('Home assumptions', 'Maintenance reserve rate', s.maintenancePercent, '%/year');
  add('Home assumptions', 'PMI rate', s.pmiPercent, '%/year', 'Applied to loan principal only below 20% down.');
  add('Home assumptions', s.floridaMortgageTaxes ? 'Other closing cost allowance' : 'Closing cost allowance', s.closingPercent, '%', s.floridaMortgageTaxes ? 'Percentage of home price, excluding the Florida mortgage taxes added separately. Include buyer-paid deed transfer tax if applicable.' : 'Percentage of home price.');
  if (s.floridaMortgageTaxes) add('Home assumptions', 'Jurisdiction', 'Florida', '', 'Ordinary taxable purchase mortgage. Assumes borrower pays documentary stamps and lender passes on intangible tax. Homestead and county tax rates are not automatically determined.');
  add('Household finances', 'Annual gross income', finances.annualIncome, 'USD/year');
  add('Household finances', 'Other debt payments', finances.monthlyDebts, 'USD/month');
  add('Household finances', 'Purchase savings', finances.purchaseSavings, 'USD');
  add('Household finances', 'Monthly take-home pay', finances.monthlyTakeHome, 'USD/month', finances.monthlyTakeHome == null ? 'Not entered.' : 'After taxes and payroll deductions.');
  add('Household finances', 'Other living expenses', finances.monthlyLivingExpenses, 'USD/month', finances.monthlyLivingExpenses == null ? 'Not entered.' : 'Excludes current rent and home costs and debts counted elsewhere.');
  add('Monthly cost', 'Principal and interest', costs.mortgage, 'USD/month');
  add('Monthly cost', 'Property taxes', costs.tax, 'USD/month');
  add('Monthly cost', 'Home insurance', costs.insurance, 'USD/month');
  add('Monthly cost', 'HOA', costs.hoa, 'USD/month');
  add('Monthly cost', 'Estimated PMI', costs.pmi, 'USD/month');
  add('Monthly cost', 'Maintenance reserve', costs.maintenance, 'USD/month');
  add('Monthly cost', 'Total home cost', costs.monthly, 'USD/month', 'Includes maintenance.');
  add('Cash to close', 'Loan amount', costs.principal, 'USD');
  add('Cash to close', 'Down payment amount', costs.downPayment, 'USD');
  if (s.floridaMortgageTaxes) {
    add('Cash to close', 'Other closing cost allowance', costs.otherClosingCosts, 'USD');
    add('Cash to close', 'Florida mortgage documentary stamps', costs.floridaTaxes.documentaryStamps, 'USD', '$0.35 per $100 or fraction of mortgage principal; no mortgage tax cap.');
    add('Cash to close', 'Florida nonrecurring intangible tax', costs.floridaTaxes.intangibleTax, 'USD', '0.2% of secured debt, limited to modeled Florida property value. Assumed passed to borrower.');
  }
  add('Cash to close', 'Estimated closing costs', costs.closingCosts, 'USD');
  add('Cash to close', 'Estimated cash to close', costs.cashToClose, 'USD', 'Excludes prepaid adjustments and credits and deposits.');
  add('Financial indicators', 'Estimated LTV', snapshot.estimatedLtv, '%', 'Loan divided by home price; appraisal and lender rules may differ.');
  add('Financial indicators', 'Housing ratio', snapshot.housingRatio, '%', snapshot.housingRatio === null ? 'Gross income is required.' : 'Excludes maintenance and other debts; uses gross monthly income.');
  add('Financial indicators', 'Debt-to-income ratio', snapshot.debtToIncome, '%', snapshot.debtToIncome === null ? 'Gross income is required.' : 'Includes housing and other debts; excludes maintenance.');
  add('Financial indicators', 'Cash after closing', snapshot.cashAfterClosing, 'USD', 'Negative values indicate a purchase savings shortfall.');
  add('Financial indicators', 'Monthly breathing room', snapshot.monthlyBreathingRoom, 'USD/month', snapshot.monthlyBreathingRoom === null ? 'Enter take-home pay and living expenses to calculate.' : 'Negative values indicate a monthly budget shortfall.');
  add('Income-based budget', 'Estimated home price limit', power.price, 'USD', !power.price ? 'No price in the modeled range fits these assumptions.' : power.capped ? 'At least this amount; search limit reached.' : 'Uses the 28% housing and 36% total debt planning benchmarks and purchase savings.');
  add('Income-based budget', 'Housing payment limit', power.housingBudget, 'USD/month');
  add('Loan totals', 'Estimated total mortgage interest', costs.totalInterest, 'USD', 'Over the full scheduled loan term.');
  add('Notes', 'Estimate limitations', 'Planning estimate, not a lender quote or credit decision.');
  add('Notes', 'Input scope', 'Current calculator inputs; starting figures may be examples.');

  return '\uFEFF' + rows.map(row => row.map(value => `"${value.replaceAll('"', '""')}"`).join(',')).join('\r\n') + '\r\n';
}
