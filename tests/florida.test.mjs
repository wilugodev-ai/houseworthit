import test from 'node:test';
import assert from 'node:assert/strict';
import { floridaMortgageTaxes, estimate, buyingPower, defaults, validateScenario, scenarioCsv, investment, investorDefaults } from '../packages/calculations/dist/index.js';

test('Florida purchase-mortgage taxes match DOR rates and $100 stamp units', () => {
  assert.deepEqual(floridaMortgageTaxes(151250, 200000), { documentaryStamps: 529.55, intangibleTax: 302.5, total: 832.05 });
  assert.deepEqual(floridaMortgageTaxes(100, 100), { documentaryStamps: 0.35, intangibleTax: 0.2, total: 0.55 });
  assert.deepEqual(floridaMortgageTaxes(100.01, 200), { documentaryStamps: 0.7, intangibleTax: 0.2, total: 0.9 });
  assert.equal(floridaMortgageTaxes(100.000000001, 200).documentaryStamps, 0.35);
  assert.equal(floridaMortgageTaxes(1_000_000).documentaryStamps, 3500, 'Recorded mortgages do not use the unsecured-note $2,450 cap');
});

test('Florida intangible tax respects collateral value and cash purchases have no mortgage taxes', () => {
  assert.equal(floridaMortgageTaxes(151250, 150000).intangibleTax, 300);
  assert.deepEqual(floridaMortgageTaxes(0, 500000), { documentaryStamps: 0, intangibleTax: 0, total: 0 });
  for (const invalid of [-1, NaN, Infinity, '100', null, 1e13]) assert.throws(() => floridaMortgageTaxes(invalid));
  assert.throws(() => floridaMortgageTaxes(100, -1));
});

test('Florida home closing fees are added once, separate from other costs and monthly payments', () => {
  const base = { ...defaults, price: 400000, downPercent: 20, closingPercent: 3 };
  const legacy = estimate(base);
  const florida = estimate({ ...base, floridaMortgageTaxes: true });
  assert.equal(florida.otherClosingCosts, 12000);
  assert.equal(florida.floridaTaxes.total, 1760);
  assert.equal(florida.closingCosts, 13760);
  assert.equal(florida.cashToClose, 93760);
  assert.equal(florida.monthly, legacy.monthly);
  assert.equal(florida.tax, legacy.tax, 'No county rate or homestead benefit is invented');
  assert.equal(estimate({ ...base, floridaMortgageTaxes: false }).cashToClose, legacy.cashToClose);
  assert.equal(estimate({ ...base, downPercent: 100, floridaMortgageTaxes: true }).floridaTaxes.total, 0);
});

test('Scenario validation preserves the Florida setting and rejects invalid flags', () => {
  assert.equal(validateScenario({ ...defaults, floridaMortgageTaxes: true }).floridaMortgageTaxes, true);
  assert.equal(validateScenario({ ...defaults, floridaMortgageTaxes: false }).floridaMortgageTaxes, false);
  assert.equal(validateScenario(defaults).floridaMortgageTaxes, undefined);
  for (const invalid of [1, 'true', null, {}]) assert.throws(() => validateScenario({ ...defaults, floridaMortgageTaxes: invalid }));
});

test('Florida cash-to-close taxes reduce savings-limited buying power', () => {
  const base = { ...defaults, downPercent: 20, closingPercent: 3 };
  const florida = { ...base, floridaMortgageTaxes: true };
  const regularPower = buyingPower(base, 1000000, 0, 50000);
  const floridaPower = buyingPower(florida, 1000000, 0, 50000);
  assert.ok(floridaPower.price < regularPower.price);
  assert.ok(estimate({ ...florida, price: floridaPower.price }).cashToClose <= 50000);
  assert.ok(estimate({ ...florida, price: floridaPower.price + 1 }).cashToClose > 50000);
});

test('Florida cash planning works with fixed down-payment and annual county-tax amounts', () => {
  const input = { ...defaults, floridaMortgageTaxes: true, downAmount: 20000, annualTax: 6000 };
  const power = buyingPower(input, 150000, 100, 40000);
  const result = estimate({ ...input, price: power.price });
  assert.equal(result.downPayment, 20000);
  assert.equal(result.tax, 500);
  assert.ok(result.cashToClose <= 40000);
  assert.ok(result.floridaTaxes.total > 0);
});

test('Florida CSV includes jurisdiction and the separate fees in the total', () => {
  const csv = scenarioCsv({ ...defaults, price: 400000, downPercent: 20, floridaMortgageTaxes: true }, { annualIncome: 150000, monthlyDebts: 0, purchaseSavings: 100000 });
  for (const text of ['Florida', 'Florida mortgage documentary stamps', '1120.00', 'Florida nonrecurring intangible tax', '640.00', '13760.00', 'Other closing cost allowance']) assert.ok(csv.includes(text), text);
});

test('Rental initial cash and returns include Florida fees, with cash flow unchanged', () => {
  const regular = investment(investorDefaults);
  const florida = investment({ ...investorDefaults, floridaMortgageTaxes: true });
  assert.equal(florida.floridaTaxes.total, 1237.5);
  assert.equal(florida.closingCosts, 10237.5);
  assert.equal(florida.cashInvested, regular.cashInvested + 1237.5);
  assert.equal(florida.cashFlow, regular.cashFlow);
  assert.equal(florida.capRate, regular.capRate);
  assert.ok(florida.cashOnCash < regular.cashOnCash);
  assert.ok(florida.yieldOnCost < regular.yieldOnCost);
  assert.equal(investment({ ...investorDefaults, downPercent: 100, floridaMortgageTaxes: true }).floridaTaxes.total, 0);
  assert.throws(() => investment({ ...investorDefaults, floridaMortgageTaxes: 'true' }));
});
