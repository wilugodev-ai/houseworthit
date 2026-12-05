/** Simplified 2026 U.S. federal deduction estimates, before other tax limitations. */
export type TaxFilingStatus = 'single' | 'joint' | 'head' | 'separate';

function amount(value: unknown, name: string): asserts value is number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0 || value > 1e12) {
    throw new Error(`Invalid ${name}: expected a finite amount from 0 to 1000000000000.`);
  }
}

function inputObject(value: unknown): asserts value is Record<string, unknown> {
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Tax assumptions are required.');
}

export type LandAllocationUnit = 'percent' | 'amount';

/** Purchase-price allocation only; land is supplied, never guessed. */
export function estimateBuildingBasis(purchasePrice: number, landAllocation: number | null, unit: LandAllocationUnit) {
  amount(purchasePrice, 'purchase price');
  if (purchasePrice === 0) throw new Error('Purchase price must be greater than zero.');
  if (unit !== 'percent' && unit !== 'amount') throw new Error('Invalid land allocation unit.');
  if (landAllocation === null) return null;
  amount(landAllocation, 'land allocation');
  if (landAllocation > (unit === 'percent' ? 100 : purchasePrice)) throw new Error('Land allocation cannot exceed the purchase price.');
  const landAmount = unit === 'percent' ? purchasePrice * (landAllocation / 100) : landAllocation;
  return { purchasePrice, landAmount, buildingBasis: Math.max(0, purchasePrice - landAmount) };
}

/** First 12 scheduled payments on a new fixed-rate, fully amortizing loan. */
export function mortgageTaxYear(principal: number, ratePercent: number, years: number) {
  amount(principal, 'loan');
  if (typeof ratePercent !== 'number' || !Number.isFinite(ratePercent) || ratePercent < 0 || ratePercent > 25) throw new Error('Invalid interest rate.');
  if (!Number.isInteger(years) || years < 1 || years > 40) throw new Error('Invalid loan term.');
  const monthlyRate = ratePercent / 1200;
  const months = years * 12;
  const payment = principal === 0 ? 0 : monthlyRate === 0 ? principal / months
    : principal * monthlyRate / -Math.expm1(-months * Math.log1p(monthlyRate));
  let balance = principal;
  let openingBalances = 0;
  let annualInterest = 0;
  let annualPrincipal = 0;
  for (let month = 0; month < 12; month++) {
    openingBalances += balance;
    const interest = balance * monthlyRate;
    const paidPrincipal = Math.min(balance, Math.max(0, payment - interest));
    annualInterest += interest;
    annualPrincipal += paidPrincipal;
    balance = Math.max(0, balance - paidPrincipal);
  }
  const averageBalance = monthlyRate > 0 ? annualInterest / (ratePercent / 100) : openingBalances / 12;
  return { annualInterest, annualPrincipal, averageBalance, payment };
}

export interface PersonalTaxInput {
  loan: number;
  rate: number;
  years: number;
  annualPropertyTax: number;
  filingStatus: TaxFilingStatus;
  magi: number;
  otherStateLocalTaxes: number;
  otherItemizedDeductions: number;
  standardDeduction?: number;
}

/** Assumes the modeled loan is the taxpayer's only qualified acquisition debt. */
export function personalTaxEstimate(input: PersonalTaxInput) {
  inputObject(input);
  const standards: Record<TaxFilingStatus, number> = { single: 16100, joint: 32200, head: 24150, separate: 16100 };
  if (typeof input.filingStatus !== 'string' || !Object.hasOwn(standards, input.filingStatus)) throw new Error('Invalid filing status.');
  for (const key of ['annualPropertyTax', 'magi', 'otherStateLocalTaxes', 'otherItemizedDeductions'] as const) amount(input[key], key);
  if (input.standardDeduction !== undefined) amount(input.standardDeduction, 'standard deduction');
  const loan = mortgageTaxYear(input.loan, input.rate, input.years);
  const separate = input.filingStatus === 'separate';
  const debtLimit = separate ? 375000 : 750000;
  const deductibleInterest = loan.annualInterest * (loan.averageBalance > 0 ? Math.min(1, debtLimit / loan.averageBalance) : 0);
  // For MFS, halve the cap after reducing it using the separate MAGI threshold.
  const fullCap = Math.max(10000, 40400 - 0.30 * Math.max(0, input.magi - (separate ? 252500 : 505000)));
  const saltCap = separate ? fullCap / 2 : fullCap;
  const saltWithoutProperty = Math.min(saltCap, input.otherStateLocalTaxes);
  const saltWithProperty = Math.min(saltCap, input.otherStateLocalTaxes + input.annualPropertyTax);
  const deductiblePropertyTax = saltWithProperty - saltWithoutProperty;
  const standardDeduction = input.standardDeduction ?? standards[input.filingStatus];
  const propertyDeductions = deductibleInterest + deductiblePropertyTax;
  const totalItemized = input.otherItemizedDeductions + saltWithProperty + deductibleInterest;
  const baselineDeduction = Math.max(standardDeduction, input.otherItemizedDeductions + saltWithoutProperty);
  const deductionWithProperty = Math.max(standardDeduction, totalItemized);
  const additionalDeduction = Math.max(0, deductionWithProperty - baselineDeduction);
  return { ...loan, deductibleInterest, deductiblePropertyTax, saltCap, saltWithProperty, saltWithoutProperty,
    standardDeduction, propertyDeductions, totalItemized, baselineDeduction, deductionWithProperty, additionalDeduction };
}

export interface RentalTaxInput {
  loan: number;
  rate: number;
  years: number;
  /** Optional actual/estimated interest for the tax year, including partial years. */
  annualInterest?: number;
  annualIncome: number;
  annualPropertyTax: number;
  annualInsurance: number;
  annualHoa: number;
  annualUtilities: number;
  annualManagement: number;
  annualRepairs: number;
  otherAnnualExpenses: number;
  buildingBasis: number;
  /** null: already in service before 2026; otherwise the first service month in 2026. */
  firstServiceMonth: number | null;
}

/** Residential rental estimate; supplied annual amounts are not prorated. */
export function rentalTaxEstimate(input: RentalTaxInput) {
  inputObject(input);
  const expenseKeys = ['annualPropertyTax', 'annualInsurance', 'annualHoa', 'annualUtilities', 'annualManagement', 'annualRepairs', 'otherAnnualExpenses'] as const;
  for (const key of ['annualIncome', 'buildingBasis', ...expenseKeys] as const) amount(input[key], key);
  if (input.annualInterest !== undefined) amount(input.annualInterest, 'annual interest');
  if (input.firstServiceMonth !== null && (!Number.isInteger(input.firstServiceMonth) || input.firstServiceMonth < 1 || input.firstServiceMonth > 12)) throw new Error('Invalid first service month.');
  const loan = mortgageTaxYear(input.loan, input.rate, input.years);
  const annualInterest = input.annualInterest ?? loan.annualInterest;
  const ordinaryExpenses = expenseKeys.reduce((total, key) => total + input[key], 0);
  const depreciationFraction = input.firstServiceMonth === null ? 1 : (12.5 - input.firstServiceMonth) / 12;
  const depreciation = input.buildingBasis / 27.5 * depreciationFraction;
  const totalDeductions = annualInterest + ordinaryExpenses + depreciation;
  const taxableRentalIncome = input.annualIncome - totalDeductions;
  return { ...loan, annualInterest, modeledAnnualInterest: loan.annualInterest, ordinaryExpenses, depreciation, depreciationFraction, totalDeductions, taxableRentalIncome };
}
