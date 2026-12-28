export interface PayslipItem { category_id: string; amount: number | null }
export interface PayslipCategory { id: string; name: string; category_type: string }
export interface PayslipLine { name: string; amount: number }

const sum = (lines: PayslipLine[]) => lines.reduce((total, line) => total + line.amount, 0);

/** The month's own lines, or one total line when they no longer add up to what was saved. */
const linesFor = (lines: PayslipLine[], saved: number | null | undefined, totalName: string) => {
  if (saved === null || saved === undefined) return { lines, total: sum(lines) };
  if (Math.abs(sum(lines) - saved) < 0.005) return { lines, total: saved };
  return { lines: saved === 0 ? [] : [{ name: totalName, amount: saved }], total: saved };
};

/**
 * What a payslip shows. The totals and net pay are always the ones saved when payroll was generated,
 * so a payslip never changes because an adjustment or category was edited or deleted afterwards.
 */
export function payslipFigures(
  record: { basic_salary?: number | null; total_allowances?: number | null; total_deductions?: number | null; net_salary?: number | null },
  items: PayslipItem[],
  categories: PayslipCategory[],
) {
  const byType = (type: string, fallback: string): PayslipLine[] =>
    items.flatMap(item => {
      const category = categories.find(c => c.id === item.category_id);
      return category?.category_type === type ? [{ name: category.name || fallback, amount: Number(item.amount || 0) }] : [];
    });
  const basic = Number(record.basic_salary || 0);
  const additions = linesFor(byType('addition', 'Allowance'), record.total_allowances, 'Total allowances');
  const deductions = linesFor(byType('deduction', 'Deduction'), record.total_deductions, 'Total deductions');
  return {
    basic,
    additions: additions.lines,
    deductions: deductions.lines,
    totalEarnings: basic + additions.total,
    totalDeductions: deductions.total,
    net: record.net_salary ?? basic + additions.total - deductions.total,
  };
}

/** The last `count` months, newest first. Counted from the 1st, so the 29th to 31st never repeat or skip one. */
export function recentMonths(count: number, today = new Date()): Date[] {
  return Array.from({ length: count }, (_, i) => new Date(today.getFullYear(), today.getMonth() - i, 1));
}
