import test from 'node:test';
import assert from 'node:assert/strict';
import { amortizationSchedule, defaults, estimate } from '../packages/calculations/dist/index.js';

const cents = amount => Math.round(amount * 100);

test('a 30-year loan shows each payment, year-end balance, and lifetime cost', () => {
  const plan = amortizationSchedule({ ...defaults, price: 375000, downPercent: 20, rate: 6, years: 30 });
  assert.equal(plan.loanAmount, 300000);
  assert.equal(cents(plan.monthlyPayment), 179865);
  assert.equal(cents(plan.totalInterest), 34751457);
  assert.equal(cents(plan.totalPaid), 64751457);
  assert.equal(plan.months.length, 360);
  assert.equal(plan.years.length, 30);
  const first = plan.months[0];
  assert.equal(cents(first.interest), 150000);
  assert.equal(cents(first.principal), 29865);
  assert.equal(cents(first.balance), 29970135);
  assert.equal(cents(plan.years[0].balance), 29631596);
  assert.equal(cents(plan.months.at(-1).interest), 895);
  assert.equal(plan.months.at(-1).balance, 0);
});

test('monthly and yearly breakdowns reconcile with the calculator at supported rate and term limits', () => {
  for (const [rate, years] of [[0, 1], [1e-14, 15], [6.5, 30], [25, 40]]) {
    const scenario = { ...defaults, price: 654321.98, downAmount: 54321.98, rate, years };
    const costs = estimate(scenario);
    const plan = amortizationSchedule(scenario);
    assert.equal(plan.loanAmount, 600000);
    assert.equal(plan.monthlyPayment, costs.mortgage);
    assert.equal(plan.totalInterest, costs.totalInterest);
    assert.equal(plan.months.length, years * 12);
    assert.equal(plan.years.length, years);
    let openingBalance = plan.loanAmount;
    for (const [i, row] of plan.months.entries()) {
      assert.equal(row.month, i + 1);
      assert.equal(cents(row.interest), cents(openingBalance * rate / 1200));
      assert.equal(cents(row.payment), cents(plan.monthlyPayment));
      assert.equal(cents(row.payment), cents(row.principal + row.interest));
      assert.equal(cents(row.balance), cents(openingBalance - row.principal));
      assert.ok(row.balance >= 0 && row.balance < openingBalance);
      openingBalance = row.balance;
    }
    assert.equal(openingBalance, 0);
    for (const [i, year] of plan.years.entries()) {
      assert.equal(year.year, i + 1);
      const rows = plan.months.slice(i * 12, (i + 1) * 12);
      for (const key of ['payment', 'principal', 'interest']) {
        assert.equal(cents(year[key]), cents(rows.reduce((sum, row) => sum + row[key], 0)));
      }
      assert.equal(year.balance, rows.at(-1).balance);
    }
    for (const [key, total] of [['principal', plan.loanAmount], ['interest', plan.totalInterest], ['payment', plan.totalPaid]]) {
      assert.equal(cents(plan.years.reduce((sum, year) => sum + year[key], 0)), cents(total));
    }
  }
});

test('cash purchases have an empty schedule and homeowner expenses do not enter the loan', () => {
  for (const down of [{ downPercent: 100 }, { downAmount: 5000000 }]) {
    assert.deepEqual(amortizationSchedule({ ...defaults, price: 10485.762, ...down }), {
      loanAmount: 0, monthlyPayment: 0, totalInterest: 0, totalPaid: 0, months: [], years: [],
    });
  }
  const loan = { ...defaults, downPercent: 5 };
  assert.deepEqual(amortizationSchedule({ ...loan, annualTax: 7200, insurance: 500, hoa: 90, pmiPercent: 2, maintenancePercent: 2, floridaMortgageTaxes: true }), amortizationSchedule(loan));
  assert.throws(() => amortizationSchedule({ ...defaults, years: 0 }));
});

test('recurring extra principal lowers interest from the second month and pays off in a partial year', () => {
  const base = amortizationSchedule(defaults);
  const extra = amortizationSchedule(defaults, 100);
  assert.deepEqual(amortizationSchedule(defaults, 0), base);
  assert.equal(extra.monthlyPayment, base.monthlyPayment);
  assert.equal(extra.months[0].interest, base.months[0].interest);
  assert.equal(cents(extra.months[0].principal - base.months[0].principal), 10000);
  assert.ok(extra.months[1].interest < base.months[1].interest);
  assert.equal(extra.months.length, 317);
  assert.equal(extra.years.length, 27);
  assert.equal(cents(base.totalInterest - extra.totalInterest), 6233223);
  assert.equal(cents(extra.totalPaid), 71131903);
  assert.equal(cents(extra.months.at(-1).payment), 62515);
  assert.equal(extra.months.at(-1).balance, 0);
  for (const [i, row] of extra.years.entries()) {
    const months = extra.months.slice(i * 12, (i + 1) * 12);
    for (const key of ['payment', 'principal', 'interest']) {
      assert.equal(cents(row[key]), cents(months.reduce((sum, month) => sum + month[key], 0)));
    }
    assert.equal(row.balance, months.at(-1).balance);
  }
  assert.equal(cents(extra.totalPaid), cents(extra.months.reduce((sum, row) => sum + row.payment, 0)));
});

test('accelerated payments stop on exact payoff, cap excess, and accept cash purchases', () => {
  const zeroInterest = { ...defaults, price: 10000, downPercent: 0, rate: 0, years: 1 };
  const halfTerm = amortizationSchedule(zeroInterest, 10000 / 12);
  assert.equal(halfTerm.months.length, 6);
  assert.equal(halfTerm.totalInterest, 0);
  assert.equal(halfTerm.years[0].payment, 10000);
  const paidImmediately = amortizationSchedule(defaults, Number.MAX_VALUE);
  assert.equal(paidImmediately.months.length, 1);
  assert.equal(cents(paidImmediately.months[0].payment), cents(paidImmediately.loanAmount * (1 + defaults.rate / 1200)));
  assert.equal(paidImmediately.years[0].balance, 0);
  const smallLoan = amortizationSchedule({ ...zeroInterest, downAmount: 9999.99 }, 100);
  assert.equal(smallLoan.months.length, 1);
  assert.equal(cents(smallLoan.totalPaid), 1);
  assert.deepEqual(amortizationSchedule({ ...defaults, downPercent: 100 }, 250).months, []);
  for (const extra of [-1, NaN, Infinity]) assert.throws(() => amortizationSchedule(defaults, extra));
});
