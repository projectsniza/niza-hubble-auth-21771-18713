// @ts-expect-error Bun supplies this module when focused tests are run.
import { describe, expect, test } from 'bun:test';
import { balanceAfterPaymentChange } from './customerBalance';

describe('balanceAfterPaymentChange', () => {
  test('editing a part payment moves the balance by the difference', () => {
    expect(balanceAfterPaymentChange({ totalDue: 100, amountPaid: 50, isPaid: false }, 50, 30)).toEqual({ amountPaid: 30, isPaid: false });
  });
  test('raising a payment to the full amount marks the month paid', () => {
    expect(balanceAfterPaymentChange({ totalDue: 100, amountPaid: 50, isPaid: false }, 50, 100)).toEqual({ amountPaid: 100, isPaid: true });
  });
  test('deleting the only payment reopens the month', () => {
    expect(balanceAfterPaymentChange({ totalDue: 100, amountPaid: 100, isPaid: true }, 100, 0)).toEqual({ amountPaid: 0, isPaid: false });
  });
  test('a month settled in full for less falls back to its real payments', () => {
    expect(balanceAfterPaymentChange({ totalDue: 100, amountPaid: 100, isPaid: true }, 60, 0)).toEqual({ amountPaid: 0, isPaid: false });
  });
  test('a month marked paid by hand stays paid', () => {
    expect(balanceAfterPaymentChange({ totalDue: 100, amountPaid: 30, isPaid: true }, 30, 20)).toEqual({ amountPaid: 20, isPaid: true });
  });
  test('pennies do not drift', () => {
    expect(balanceAfterPaymentChange({ totalDue: 0.3, amountPaid: 0.1, isPaid: false }, 0.1, 0.1 + 0.2)).toEqual({ amountPaid: 0.3, isPaid: true });
  });
});
