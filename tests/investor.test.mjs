import { test } from 'node:test';
import assert from 'node:assert/strict';
import { investment, investmentStress, investorDefaults, estimate, defaults, scenarioCsv, validateScenario, buyingPower } from '../packages/calculations/dist/index.js';

const stressProperty = { ...investorDefaults, price: 100000, downPercent: 100, closing: 2000, rehab: 3000, reserves: 5000, rent: 1000, otherIncome: 0, vacancy: 10, management: 10, taxes: 1200, insurance: 600, hoa: 0, utilities: 0, repairs: 50, capex: 100 };
const near = (a, b) => assert.ok(Math.abs(a - b) < .000001, `${a} differs from ${b}`);

test('rental sensitivity reconciles reduced rent, added vacancy and higher operating expenses', () => {
  const r = investmentStress(stressProperty, { rentDropPercent: 10, extraVacancyPoints: 5, expenseIncreasePercent: 10 });
  assert.equal(r.baseMonthlyCashFlow, 510);
  assert.equal(r.rent, 900);
  assert.equal(r.vacancy, 15);
  near(r.monthlyIncome, 765);
  near(r.monthlyOperatingCosts, 304.15);
  near(r.monthlyCashFlow, 360.85);
  near(r.monthlyChange, -149.15);
});

test('zero stress preserves the current plan including financing and capital reserves', () => {
  const r = investment(investorDefaults);
  const stress = investmentStress(investorDefaults, { rentDropPercent: 0, extraVacancyPoints: 0, expenseIncreasePercent: 0 });
  near(stress.annualCashFlow, r.cashFlow);
  near(stress.monthlyChange, 0);
});

test('vacancy stress caps at 100 percent and zero rental income remains a signed shortfall', () => {
  const r = investmentStress(stressProperty, { rentDropPercent: 100, extraVacancyPoints: 100, expenseIncreasePercent: 10 });
  assert.equal(r.vacancy, 100);
  assert.equal(r.monthlyIncome, 0);
  near(r.monthlyCashFlow, -320);
  assert.ok(Object.values(r).every(Number.isFinite));
});

test('rental sensitivity rejects invalid and missing stress assumptions', () => {
  for (const changes of [null, [], {}, undefined]) assert.throws(() => investmentStress(investorDefaults, changes));
  for (const key of ['rentDropPercent', 'extraVacancyPoints', 'expenseIncreasePercent']) {
    for (const bad of [-1, 101, NaN, Infinity, '10']) assert.throws(() => investmentStress(investorDefaults, { rentDropPercent: 10, extraVacancyPoints: 5, expenseIncreasePercent: 10, [key]: bad }));
  }
});

test('investment ratios reconcile against a hand-calculated all-cash rental', () => {
  const r = investment({ ...investorDefaults, price: 100000, downPercent: 100, closing: 2000, rehab: 3000, reserves: 5000, rent: 1000, otherIncome: 0, vacancy: 10, management: 10, taxes: 1200, insurance: 600, hoa: 0, utilities: 0, repairs: 50, capex: 100 });
  assert.equal(r.income, 10800); assert.equal(r.operatingCosts, 3480); assert.equal(r.noi, 7320);
  assert.equal(r.cashFlow, 6120); assert.equal(r.cashInvested, 110000);
  assert.equal(r.capRate, .0732); assert.equal(r.cashOnCash, 6120 / 110000);
  assert.equal(r.dscr, null); assert.equal(r.debtYield, null);
  assert.equal(r.breakEven, 3600 / 10800);
});
test('zero-rate debt, zero income, no cash invested and negative returns remain meaningful', () => {
  const r = investment({ ...investorDefaults, downPercent: 0, rate: 0, closing: 0, rehab: 0, reserves: 0, rent: 0, otherIncome: 0 });
  assert.equal(r.payment, investorDefaults.price / 360);
  assert.equal(r.cashOnCash, null); assert.equal(r.breakEven, null); assert.equal(r.grm, null);
  assert.ok(r.cashFlow < 0); assert.ok(r.dscr < 0);
  assert.throws(() => investment({ ...investorDefaults, vacancy: 101 }));
  assert.throws(() => investment({ ...investorDefaults, rent: NaN }));
});
test('annual tax overrides legacy percentages and survives validation and export', () => {
  const s = { ...defaults, annualTax: 4800 };
  assert.equal(estimate(s).tax, 400);
  assert.equal(estimate({ ...s, price: 600000 }).tax, 400);
  assert.equal(validateScenario(s).annualTax, 4800);
  assert.equal(estimate({ ...s, annualTax: 0 }).tax, 0);
  assert.equal(estimate(defaults).tax, defaults.price * defaults.taxPercent / 1200);
  assert.throws(() => validateScenario({ ...s, annualTax: -1 }));
  assert.throws(() => validateScenario({ ...s, annualTax: NaN }));
  const csv = scenarioCsv(s, { annualIncome: 100000, monthlyDebts: 0, purchaseSavings: 100000, monthlyTakeHome: null, monthlyLivingExpenses: null });
  assert.match(csv, /Annual property tax/); assert.doesNotMatch(csv, /Property tax rate/);
});

test('fixed dollar down payments survive saving, affect PMI and constrain buying power consistently', () => {
  const s = validateScenario(JSON.parse(JSON.stringify({ ...defaults, price: 400000, downAmount: 50000, annualTax: 0, insurance: 0, maintenancePercent: 0, pmiPercent: 0, closingPercent: 0, rate: 0 })));
  assert.equal(s.downAmount, 50000);
  assert.equal(estimate(s).downPayment, 50000);
  assert.equal(estimate({ ...s, price: 600000 }).downPayment, 50000);
  assert.equal(estimate({ ...s, price: 30000 }).principal, 0);
  const power = buyingPower(s, 120000, 0, 50000);
  assert.ok(Math.abs(power.price - 1058000) <= 1, `Expected a $50,000 down payment plus $1,008,000 zero-interest loan; got ${power.price}`);
  assert.equal(estimate({ ...s, price: power.price }).cashToClose, 50000);
  assert.ok(estimate({ ...s, pmiPercent: .5 }).pmi > 0, 'a dollar down payment below 20% incurs modeled PMI');
  assert.equal(estimate({ ...s, price: 250000, pmiPercent: .5 }).pmi, 0, '20% in dollar mode has no modeled PMI');
  const csv = scenarioCsv(s, { annualIncome: 120000, monthlyDebts: 0, purchaseSavings: 50000 });
  assert.match(csv, /"Down payment","50000.00","USD"/);
  assert.throws(() => validateScenario({ ...s, downAmount: -1 }));
  assert.throws(() => validateScenario({ ...s, downAmount: NaN }));
});

test('saved percentage assumptions retain their units and scale when the price changes', () => {
  const s = validateScenario(JSON.parse(JSON.stringify(defaults)));
  assert.equal(s.downAmount, undefined);
  assert.equal(s.annualTax, undefined);
  const higher = estimate({ ...s, price: s.price * 2 });
  assert.equal(higher.downPayment, estimate(s).downPayment * 2);
  assert.equal(higher.tax, estimate(s).tax * 2);
});

test('very small positive rates remain finite and approach the zero-rate payment', () => {
  const home = estimate({ ...defaults, rate: 1e-14 });
  const rental = investment({ ...investorDefaults, rate: 1e-14 });
  assert.ok(Number.isFinite(home.mortgage));
  assert.ok(Number.isFinite(rental.payment));
  assert.ok(Math.abs(home.mortgage - home.principal / 360) < .000001);
  assert.ok(Math.abs(rental.payment - rental.loan / 360) < .000001);
  const price = 10000.03;
  assert.equal(estimate({ ...defaults, price, downAmount: price * .2 }).pmi, 0);
  assert.equal(estimate({ ...defaults, price, downPercent: 20 }).pmi, 0);
});

test('investor calculations reject missing inputs and distinguish NOI from capital reserves', () => {
  const { rent, ...missingRent } = investorDefaults;
  assert.throws(() => investment(missingRent), /rent/);
  assert.throws(() => investment(null));
  const r = investment({ ...investorDefaults, price: 120000, downPercent: 25, rate: 0, years: 10, rent: 2000, otherIncome: 0, vacancy: 0, management: 0, taxes: 0, insurance: 0, hoa: 0, utilities: 0, repairs: 0, capex: 100 });
  assert.equal(r.noi, 24000);
  assert.equal(r.debtService, 9000);
  assert.equal(r.dscr, 24000 / 9000);
  assert.equal(r.cashFlow, 13800);
  assert.equal(r.breakEven, 10200 / 24000);
});
