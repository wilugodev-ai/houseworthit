import test from 'node:test';
import assert from 'node:assert/strict';
import { cashAfterClosing, fiveYearBorrowingCost } from '../packages/calculations/dist/index.js';

test('moving costs and immediate repairs reduce the reserve and retain a cash shortfall', () => {
  assert.deepEqual(cashAfterClosing(100000, 80000, 2000, 6000, 4000), { cashRemaining: 12000, monthsOfExpenses: 3 });
  assert.deepEqual(cashAfterClosing(10000, 9000, 800, 2500, 4000), { cashRemaining: -2300, monthsOfExpenses: 0 });
  assert.deepEqual(cashAfterClosing(10000, 8500, 1000, 500), { cashRemaining: 0, monthsOfExpenses: null });
  assert.deepEqual(cashAfterClosing(1000, 999.9, 0.1, 0, 1000), { cashRemaining: 0, monthsOfExpenses: 0 });
  assert.equal(cashAfterClosing(5000, 0, 0, 0, 0).monthsOfExpenses, null);
  assert.throws(() => cashAfterClosing(2500, 0, -1, 0));
  assert.throws(() => cashAfterClosing(2500, 0, 0, 0, NaN));
});

test('five-year comparison uses the total paid minus principal repaid on the Loan Estimate', () => {
  assert.equal(fiveYearBorrowingCost(120000, 28000), 92000);
  assert.equal(fiveYearBorrowingCost(121000, 31000), 90000);
  assert.equal(fiveYearBorrowingCost(60000, 60000), 0);
  assert.equal(fiveYearBorrowingCost(0, 0), 0);
  for (const pair of [[10000, 10001], [-1, 0], [0, -1], [Infinity, 0], [9000, NaN]]) {
    assert.throws(() => fiveYearBorrowingCost(...pair));
  }
});
