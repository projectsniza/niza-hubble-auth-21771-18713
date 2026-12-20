export interface MonthBalance {
  totalDue: number;
  amountPaid: number;
  isPaid: boolean;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

/**
 * The month's paid amount and paid flag after a recorded payment is corrected
 * or removed. `before` and `after` are the sums of the month's payments.
 *
 *  - Normally the stored amount moves by the same difference as the payments.
 *  - A month approved as "fully paid" stores the full amount even when the
 *    payment was smaller; there, the payments themselves are used.
 *  - A month marked paid by hand without full payments stays marked as paid.
 */
export function balanceAfterPaymentChange(month: MonthBalance, before: number, after: number): { amountPaid: number; isPaid: boolean } {
  const settledInFull = month.isPaid && month.amountPaid >= month.totalDue && before < month.amountPaid;
  const markedByHand = month.isPaid && month.amountPaid < month.totalDue;
  const amountPaid = settledInFull
    ? round2(after)
    : Math.max(0, round2(month.amountPaid + after - before));
  return {
    amountPaid,
    isPaid: markedByHand || (amountPaid > 0 && amountPaid >= month.totalDue),
  };
}
