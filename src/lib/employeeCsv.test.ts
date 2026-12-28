// @ts-expect-error Bun supplies this module when focused tests are run.
import { describe, expect, test } from 'bun:test';
import { parseEmployeeCsv, readCsvDate } from './employeeCsv';

const HEAD = 'first_name,last_name,email,job_title,join_date\n';

describe('parseEmployeeCsv', () => {
  test('keeps commas inside quoted cells in the same column', () => {
    const { employees, problems } = parseEmployeeCsv(HEAD + 'Ann,Lee,ann@x.com,"Manager, Nights",2024-01-15\r\n');
    expect(problems).toEqual([]);
    expect(employees[0].job_title).toBe('Manager, Nights');
    expect(employees[0].join_date).toBe('2024-01-15');
  });

  test('says why a row was left out instead of dropping it', () => {
    const { employees, problems } = parseEmployeeCsv(HEAD + 'Ann,,ann@x.com,,\nBob,Ray,not-an-email,,\n\nCy,Fox,cy@x.com,,31/02/2024\n');
    expect(employees).toHaveLength(0);
    expect(problems).toHaveLength(3);
    expect(problems[0]).toContain('last name missing');
    expect(problems[2]).toContain('Row 5');
  });

  test('imports the same email once', () => {
    const { employees, problems } = parseEmployeeCsv(HEAD + 'Ann,Lee,ann@x.com,,\nAnn,Lee,ANN@x.com,,\n');
    expect(employees).toHaveLength(1);
    expect(problems[0]).toContain('more than once');
  });

  test('empty file', () => {
    expect(parseEmployeeCsv('')).toEqual({ employees: [], problems: [] });
  });
});

test('dates are read day first', () => {
  expect(readCsvDate('03/04/2024')).toBe('2024-04-03');
  expect(readCsvDate('2024-4-3')).toBe('2024-04-03');
  expect(readCsvDate('30/02/2024')).toBeNull();
  expect(readCsvDate('April')).toBeNull();
});
