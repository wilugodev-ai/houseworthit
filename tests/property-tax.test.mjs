import { test } from 'node:test';
import assert from 'node:assert/strict';
import { estimateBuildingBasis, mortgageTaxYear, personalTaxEstimate, rentalTaxEstimate } from '../packages/calculations/dist/index.js';

const close = (actual, expected, tolerance = .000001) => assert.ok(Math.abs(actual - expected) < tolerance, `${actual} differs from ${expected}`);
const personal = { loan: 0, rate: 6, years: 30, annualPropertyTax: 0, filingStatus: 'single', magi: 100000, otherStateLocalTaxes: 0, otherItemizedDeductions: 0 };
const rental = { loan: 0, rate: 6, years: 30, annualIncome: 36000, annualPropertyTax: 3600, annualInsurance: 1800, annualHoa: 1200, annualUtilities: 2400, annualManagement: 2880, annualRepairs: 1200, otherAnnualExpenses: 420, buildingBasis: 275000, firstServiceMonth: null };

test('building allocation matches the IRS purchase-price example in percentage and dollar modes', () => {
  // Pub. 527: assessed land 24,000 / total 160,000 = 15% of a 200,000 purchase.
  const allocation = estimateBuildingBasis(200000, 24_000 / 160_000 * 100, 'percent');
  assert.deepEqual(allocation, { purchasePrice: 200000, landAmount: 30000, buildingBasis: 170000 });
  assert.deepEqual(estimateBuildingBasis(200000, 30000, 'amount'), allocation);
});

test('building estimate tracks the price with the chosen land allocation and never fills missing land', () => {
  assert.equal(estimateBuildingBasis(200000, null, 'percent'), null);
  assert.equal(estimateBuildingBasis(200000, null, 'amount'), null);
  assert.equal(estimateBuildingBasis(400000, 15, 'percent').buildingBasis, 340000);
  assert.equal(estimateBuildingBasis(400000, 30000, 'amount').buildingBasis, 370000);
  assert.equal(estimateBuildingBasis(200000, 0, 'percent').buildingBasis, 200000);
  assert.equal(estimateBuildingBasis(200000, 100, 'percent').buildingBasis, 0);
  assert.equal(estimateBuildingBasis(200000, 200000, 'amount').buildingBasis, 0);
});

test('land is excluded before computing full-year and first-year rental depreciation', () => {
  const allocation = estimateBuildingBasis(350000, 75000, 'amount');
  const full = rentalTaxEstimate({ ...rental, buildingBasis: allocation.buildingBasis });
  assert.equal(full.depreciation, 10000);
  close(rentalTaxEstimate({ ...rental, buildingBasis: allocation.buildingBasis, firstServiceMonth: 7 }).depreciation, 10000 * 5.5 / 12);
});

test('building allocation rejects invalid amounts and land exceeding the purchase price', () => {
  for (const bad of [-1, NaN, Infinity, '100', 1e12 + 1]) {
    assert.throws(() => estimateBuildingBasis(bad, 20, 'percent'));
    assert.throws(() => estimateBuildingBasis(200000, bad, 'amount'));
  }
  assert.throws(() => estimateBuildingBasis(0, 20, 'percent'));
  assert.throws(() => estimateBuildingBasis(200000, 101, 'percent'));
  assert.throws(() => estimateBuildingBasis(200000, 200001, 'amount'));
  assert.throws(() => estimateBuildingBasis(200000, undefined, 'percent'));
  for (const unit of [undefined, null, 'dollars']) assert.throws(() => estimateBuildingBasis(200000, null, unit));
});

test('first-year mortgage interest matches a known amortization and excludes principal', () => {
  const r = mortgageTaxYear(300000, 6, 30);
  close(r.payment, 1798.6515754582708);
  close(r.annualInterest, 17899.783768669015);
  close(r.annualPrincipal, 3684.0351368302363);
  close(r.averageBalance, 298329.7294778169);
  close(r.annualInterest + r.annualPrincipal, r.payment * 12);
  assert.ok(r.annualInterest < r.payment * 12);
});

test('cash, zero-interest and near-zero-rate loans have finite first-year results', () => {
  assert.deepEqual(mortgageTaxYear(0, 6, 30), { annualInterest: 0, annualPrincipal: 0, averageBalance: 0, payment: 0 });
  assert.deepEqual(mortgageTaxYear(120000, 0, 10), { annualInterest: 0, annualPrincipal: 12000, averageBalance: 114500, payment: 1000 });
  const tiny = mortgageTaxYear(120000, 1e-14, 10);
  close(tiny.payment, 1000);
  close(tiny.averageBalance, 114500);
  for (const value of Object.values(tiny)) assert.ok(Number.isFinite(value));
  close(mortgageTaxYear(12000, 6, 1).annualPrincipal, 12000);
});

test('personal deduction compares itemizing against the standard deduction without implying tax savings', () => {
  const none = personalTaxEstimate({ ...personal, annualPropertyTax: 5000 });
  assert.equal(none.propertyDeductions, 5000);
  assert.equal(none.additionalDeduction, 0);
  const partial = personalTaxEstimate({ ...personal, annualPropertyTax: 10000, otherItemizedDeductions: 10000 });
  assert.equal(partial.totalItemized, 20000);
  assert.equal(partial.baselineDeduction, 16100);
  assert.equal(partial.deductionWithProperty, 20000);
  assert.equal(partial.additionalDeduction, 3900);
  const full = personalTaxEstimate({ ...personal, annualPropertyTax: 5000, otherItemizedDeductions: 20000 });
  assert.equal(full.additionalDeduction, 5000);
  assert.equal(Object.hasOwn(full, 'taxSavings'), false);
});

test('2026 standard deductions and explicit overrides are respected', () => {
  for (const [filingStatus, expected] of [['single', 16100], ['separate', 16100], ['joint', 32200], ['head', 24150]]) {
    assert.equal(personalTaxEstimate({ ...personal, filingStatus }).standardDeduction, expected);
  }
  assert.equal(personalTaxEstimate({ ...personal, annualPropertyTax: 20000, standardDeduction: 40000 }).additionalDeduction, 0);
  assert.equal(personalTaxEstimate({ ...personal, annualPropertyTax: 1000, standardDeduction: 0 }).additionalDeduction, 1000);
});

test('2026 SALT phaseout uses the separate threshold before halving the cap for MFS', () => {
  for (const [filingStatus, magi, expected] of [
    ['joint', 505000, 40400], ['joint', 520000, 35900], ['joint', 1000000, 10000],
    ['separate', 252500, 20200], ['separate', 262500, 18700], ['separate', 500000, 5000],
  ]) assert.equal(personalTaxEstimate({ ...personal, filingStatus, magi }).saltCap, expected);
});

test('property tax allocation only counts unused room under the SALT cap', () => {
  const partial = personalTaxEstimate({ ...personal, annualPropertyTax: 5000, otherStateLocalTaxes: 39000 });
  assert.equal(partial.saltWithoutProperty, 39000);
  assert.equal(partial.saltWithProperty, 40400);
  assert.equal(partial.deductiblePropertyTax, 1400);
  assert.equal(partial.additionalDeduction, 1400);
  const exhausted = personalTaxEstimate({ ...personal, annualPropertyTax: 5000, otherStateLocalTaxes: 50000 });
  assert.equal(exhausted.deductiblePropertyTax, 0);
  assert.equal(exhausted.additionalDeduction, 0);
});

test('acquisition-debt limit uses the average balance and halves for MFS', () => {
  const belowAverageCap = personalTaxEstimate({ ...personal, loan: 753000 });
  assert.ok(belowAverageCap.averageBalance < 750000);
  assert.equal(belowAverageCap.deductibleInterest, belowAverageCap.annualInterest);
  close(personalTaxEstimate({ ...personal, loan: 1000000 }).deductibleInterest, 45000);
  close(personalTaxEstimate({ ...personal, loan: 1000000, filingStatus: 'separate' }).deductibleInterest, 22500);
});

test('rental deductions reconcile annual operating costs and explicit building-only basis', () => {
  const r = rentalTaxEstimate(rental);
  assert.equal(r.ordinaryExpenses, 13500);
  assert.equal(r.depreciation, 10000);
  assert.equal(r.totalDeductions, 23500);
  assert.equal(r.taxableRentalIncome, 12500);
  assert.equal(rentalTaxEstimate({ ...rental, buildingBasis: 0 }).depreciation, 0);
  // Extra purchase-price, land and reserve metadata must not become deductions.
  const extras = rentalTaxEstimate({ ...rental, landValue: 75000, price: 350000, reserves: 5000, capex: 1200, rehab: 10000 });
  assert.deepEqual(extras, r);
});

test('rental depreciation uses mid-month first-service timing without prorating annual amounts', () => {
  const january = rentalTaxEstimate({ ...rental, firstServiceMonth: 1 });
  const december = rentalTaxEstimate({ ...rental, firstServiceMonth: 12 });
  close(january.depreciation, 10000 * 11.5 / 12);
  close(december.depreciation, 10000 * .5 / 12);
  assert.equal(january.ordinaryExpenses, 13500);
  assert.equal(december.ordinaryExpenses, 13500);
  close(december.taxableRentalIncome, 36000 - 13500 - 10000 * .5 / 12);
});

test('rental actual-interest override permits partial-year estimates and does not deduct principal', () => {
  const r = rentalTaxEstimate({ ...rental, loan: 300000, firstServiceMonth: 12, annualInterest: 1500 });
  assert.equal(r.annualInterest, 1500);
  close(r.modeledAnnualInterest, 17899.783768669015);
  close(r.totalDeductions, 13500 + 1500 + 10000 * .5 / 12);
  assert.ok(r.annualPrincipal > 0);
  assert.equal(rentalTaxEstimate({ ...rental, loan: 300000, annualInterest: 0 }).annualInterest, 0);
  const modeled = rentalTaxEstimate({ ...rental, loan: 300000 });
  assert.equal(modeled.annualInterest, modeled.modeledAnnualInterest);
});

test('rental losses remain signed amounts and do not automatically calculate a refund', () => {
  const r = rentalTaxEstimate({ ...rental, annualIncome: 0 });
  assert.equal(r.taxableRentalIncome, -23500);
  assert.equal(Object.hasOwn(r, 'refund'), false);
  assert.equal(Object.hasOwn(r, 'taxSavings'), false);
});

test('tax estimates reject missing, nonfinite, invalid-enum and out-of-range assumptions', () => {
  for (const value of [null, [], {}]) {
    assert.throws(() => personalTaxEstimate(value));
    assert.throws(() => rentalTaxEstimate(value));
  }
  for (const bad of [-1, NaN, Infinity, '1', 1e12 + 1]) {
    assert.throws(() => mortgageTaxYear(bad, 6, 30));
    for (const key of ['loan', 'annualPropertyTax', 'magi', 'otherStateLocalTaxes', 'otherItemizedDeductions', 'standardDeduction']) assert.throws(() => personalTaxEstimate({ ...personal, [key]: bad }));
    for (const key of ['loan', 'annualIncome', 'annualInterest', 'annualPropertyTax', 'annualInsurance', 'annualHoa', 'annualUtilities', 'annualManagement', 'annualRepairs', 'otherAnnualExpenses', 'buildingBasis']) assert.throws(() => rentalTaxEstimate({ ...rental, [key]: bad }));
  }
  for (const bad of [null, 'toString', 'married', 1]) assert.throws(() => personalTaxEstimate({ ...personal, filingStatus: bad }));
  for (const bad of [-1, 26, NaN, Infinity, '6']) assert.throws(() => mortgageTaxYear(100000, bad, 30));
  for (const bad of [0, 41, 1.5, NaN, '30']) assert.throws(() => mortgageTaxYear(100000, 6, bad));
  for (const bad of [undefined, 0, 13, 1.5, NaN, '1']) assert.throws(() => rentalTaxEstimate({ ...rental, firstServiceMonth: bad }));
  assert.throws(() => rentalTaxEstimate({ ...rental, annualInterest: null }));
  assert.throws(() => personalTaxEstimate({ ...personal, standardDeduction: null }));
});
