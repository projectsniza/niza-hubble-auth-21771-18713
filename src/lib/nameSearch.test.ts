// @ts-expect-error Bun supplies this module when focused tests are run.
import { describe, expect, test } from 'bun:test';
import { matchesNameSearch } from './nameSearch';

describe('matchesNameSearch', () => {
  test('empty query matches everyone', () => {
    expect(matchesNameSearch('John Smith', '')).toBe(true);
    expect(matchesNameSearch('John Smith', '   ')).toBe(true);
  });
  test('any order, case and spacing', () => {
    expect(matchesNameSearch('John Smith', 'smith john')).toBe(true);
    expect(matchesNameSearch('John Smith', ' John  Smith ')).toBe(true);
    expect(matchesNameSearch('John Smith', 'jo sm')).toBe(true);
  });
  test('non-matching name', () => {
    expect(matchesNameSearch('John Smith', 'bridget')).toBe(false);
    expect(matchesNameSearch(null, 'john')).toBe(false);
  });
});
