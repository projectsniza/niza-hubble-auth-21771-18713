// @ts-expect-error Bun supplies this module when focused tests are run.
import { describe, expect, it } from 'bun:test';
import { listBirthdays, nextBirthday, isWithinDays, type BirthdayEmployee } from './birthdays';
import { eventScopeFilter, eventClockTime } from './eventScope';
import { payslipFigures, recentMonths } from './payslipLines';
import { weightedRating } from './performanceRating';
import { safeFileName } from './safeFileName';

describe('payslips', () => {
  const categories = [
    { id: 'a', name: 'Bonus', category_type: 'addition' },
    { id: 'd', name: 'Loan', category_type: 'deduction' },
  ];
  const record = { basic_salary: 1000, total_allowances: 50, total_deductions: 20, net_salary: 1030 };

  it('lists the lines when they add up to the saved totals', () => {
    const f = payslipFigures(record, [{ category_id: 'a', amount: 50 }, { category_id: 'd', amount: 20 }], categories);
    expect(f.additions).toEqual([{ name: 'Bonus', amount: 50 }]);
    expect(f.deductions).toEqual([{ name: 'Loan', amount: 20 }]);
    expect([f.totalEarnings, f.totalDeductions, f.net]).toEqual([1050, 20, 1030]);
  });
  it('keeps the saved figures when lines were changed or deleted afterwards', () => {
    const f = payslipFigures(record, [{ category_id: 'a', amount: 500 }], categories);
    expect(f.additions).toEqual([{ name: 'Total allowances', amount: 50 }]);
    expect(f.deductions).toEqual([{ name: 'Total deductions', amount: 20 }]);
    expect(f.net).toBe(1030);
  });
  it('never repeats or skips a month on the 31st', () => {
    const months = recentMonths(12, new Date(2026, 4, 31)).map(d => `${d.getFullYear()}-${d.getMonth() + 1}`);
    expect(new Set(months).size).toBe(12);
    expect(months.slice(0, 5)).toEqual(['2026-5', '2026-4', '2026-3', '2026-2', '2026-1']);
  });
});

describe('birthdays', () => {
  const person = (id: string, dob: string | null, extra = {}): BirthdayEmployee => ({
    id, first_name: id, last_name: 'Test', date_of_birth: dob, organization_id: null, branch_id: null, status: 'active', ...extra,
  } as BirthdayEmployee);

  it('finds the next birthday, today included', () => {
    expect(nextBirthday('1990-12-28', '2026-12-28')).toBe('2026-12-28');
    expect(nextBirthday('1990-12-27', '2026-12-28')).toBe('2027-12-27');
    expect(nextBirthday('2000-02-29', '2026-12-28')).toBe('2027-03-01');
    expect(nextBirthday('2000-02-29', '2027-12-28')).toBe('2028-02-29');
  });
  it('lists current staff soonest first and names those with no date', () => {
    const { birthdays, missing } = listBirthdays(
      [person('Zed', '1990-01-02'), person('Amy', '1991-12-30'), person('Nod', null), person('Left', '1990-01-01')],
      new Set(['Left']), '2026-12-28');
    expect(birthdays.map(b => [b.name, b.date])).toEqual([['Amy Test', '2026-12-30'], ['Zed Test', '2027-01-02']]);
    expect(missing).toEqual(['Nod Test']);
  });
  it('counts 7 days across the new year', () => {
    expect(isWithinDays('2027-01-04', '2026-12-28', 7)).toBe(true);
    expect(isWithinDays('2027-01-05', '2026-12-28', 7)).toBe(false);
  });
});

describe('event scope', () => {
  it('never asks for an undefined organisation or branch', () => {
    expect(eventScopeFilter({ role: 'hr', hrAccessLevel: 'organization', organizationId: 'o1' } as never)).toBe('visibility.eq.company,organization_id.eq.o1');
    expect(eventScopeFilter({ role: 'hr', hrAccessLevel: 'branch', branchId: 'b1' } as never)).toBe('visibility.eq.company,and(visibility.eq.branch,branch_id.in.(b1))');
    expect(eventScopeFilter({ role: 'manager' } as never)).toBe('visibility.eq.company');
    expect(eventScopeFilter({ role: 'hr', hrAccessLevel: 'full' } as never)).toBeNull();
    expect(eventScopeFilter({ role: 'super_admin' } as never)).toBeNull();
  });
  it('keeps the time that was typed, in summer too', () => {
    expect(eventClockTime('2026-07-01T14:30:00+00:00').getHours()).toBe(14);
  });
});

describe('review score', () => {
  const criteria = [{ id: 'a', weight: 2 }, { id: 'b', weight: 1 }];
  it('ignores removed criteria', () => {
    expect(weightedRating([{ criteriaId: 'a', rating: 5 }, { criteriaId: 'b', rating: 5 }, { criteriaId: 'gone', rating: 5 }], criteria)).toBe(5);
    expect(weightedRating([{ criteriaId: 'a', rating: 4 }, { criteriaId: 'b', rating: 1 }], criteria)).toBe(3);
    expect(weightedRating([{ criteriaId: 'gone', rating: 5 }], criteria)).toBeNull();
  });
});

describe('file names', () => {
  it('keeps only characters storage accepts', () => {
    const name = safeFileName('Reçu #4 [final] é.PDF');
    expect(name).toMatch(/^[A-Za-z0-9._-]+$/);
    expect(name.toLowerCase().endsWith('.pdf')).toBe(true);
    expect(safeFileName('写真')).not.toBe('');
  });
});
