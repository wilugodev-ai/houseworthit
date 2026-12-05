import { floridaMortgageTaxes } from './florida';

export const investorDefaults = {
  price: 300000, downPercent: 25, rate: 7, years: 30, closing: 9000, rehab: 10000, reserves: 5000,
  rent: 2800, otherIncome: 100, vacancy: 5, management: 8, taxes: 3600, insurance: 1800,
  hoa: 0, utilities: 100, repairs: 150, capex: 150,
};
export type InvestorInput = typeof investorDefaults & { floridaMortgageTaxes?: boolean };

export type InvestmentStressInput = { rentDropPercent: number; extraVacancyPoints: number; expenseIncreasePercent: number };

/** Illustrative sensitivity analysis; percentages do not represent probabilities. */
export function investmentStress(s: InvestorInput, changes: InvestmentStressInput) {
  const base = investment(s);
  if (!changes || typeof changes !== 'object' || Array.isArray(changes)) throw new Error('Stress assumptions are required.');
  for (const key of ['rentDropPercent', 'extraVacancyPoints', 'expenseIncreasePercent'] as const) {
    const value = changes[key];
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > 100) throw new Error(`Invalid ${key}`);
  }
  const rent = s.rent * (1 - changes.rentDropPercent / 100);
  const vacancy = Math.min(100, s.vacancy + changes.extraVacancyPoints);
  const adjusted = investment({ ...s, rent, vacancy });
  const annualOperatingCosts = adjusted.operatingCosts * (1 + changes.expenseIncreasePercent / 100);
  const annualCashFlow = adjusted.income - annualOperatingCosts - adjusted.debtService - s.capex * 12;
  return {
    baseMonthlyCashFlow: base.cashFlow / 12,
    monthlyCashFlow: annualCashFlow / 12,
    annualCashFlow,
    monthlyChange: (annualCashFlow - base.cashFlow) / 12,
    rent, vacancy,
    monthlyIncome: adjusted.income / 12,
    monthlyOperatingCosts: annualOperatingCosts / 12,
  };
}

export function investment(s: InvestorInput) {
  if (!s || typeof s !== 'object' || Array.isArray(s)) throw new Error('Investment assumptions are required');
  for (const key of Object.keys(investorDefaults) as (keyof typeof investorDefaults)[]) {
    const value = s[key];
    if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > 1e9) throw new Error(`Invalid ${key}`);
  }
  if (s.price <= 0 || s.years < 1 || s.years > 40 || !Number.isInteger(s.years) || s.downPercent > 100 || s.vacancy > 100 || s.management > 100 || s.rate > 25) throw new Error('Invalid investment assumptions');
  if (s.floridaMortgageTaxes !== undefined && typeof s.floridaMortgageTaxes !== 'boolean') throw new Error('Invalid Florida mortgage tax setting.');
  const divide = (a: number, b: number) => b > 0 ? a / b : null;
  const loan = s.price * (1 - s.downPercent / 100);
  const rate = s.rate / 1200;
  const payment = loan === 0 ? 0 : rate === 0 ? loan / (s.years * 12) : loan * rate / -Math.expm1(-s.years * 12 * Math.log1p(rate));
  const gross = 12 * (s.rent + s.otherIncome);
  const income = gross * (1 - s.vacancy / 100);
  const fixedCosts = s.taxes + s.insurance + 12 * (s.hoa + s.utilities + s.repairs);
  const operatingCosts = fixedCosts + income * s.management / 100;
  const noi = income - operatingCosts;
  const debtService = payment * 12;
  const cashFlow = noi - debtService - s.capex * 12;
  const floridaTaxes = floridaMortgageTaxes(s.floridaMortgageTaxes ? loan : 0, s.price);
  const closingCosts = s.closing + floridaTaxes.total;
  const cashInvested = s.price - loan + closingCosts + s.rehab + s.reserves;
  return { loan, payment, gross, income, operatingCosts, noi, debtService, cashFlow, cashInvested, closingCosts, floridaTaxes,
    capRate: divide(noi, s.price), cashOnCash: divide(cashFlow, cashInvested), dscr: divide(noi, debtService),
    grossYield: divide(s.rent * 12, s.price), grm: divide(s.price, s.rent * 12), ltv: divide(loan, s.price),
    debtYield: divide(noi, loan), expenseRatio: divide(operatingCosts, income),
    breakEven: divide(fixedCosts + debtService + s.capex * 12, gross * (1 - s.management / 100)),
    yieldOnCost: divide(noi, s.price + closingCosts + s.rehab), rentToPrice: divide(s.rent, s.price),
  };
}
