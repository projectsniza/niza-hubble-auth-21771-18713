// @ts-expect-error Bun supplies this module when focused tests are run.
import { describe, expect, test } from 'bun:test';
import { buildRows, reasonOf, recordsOf, tokenOf, toPence, type ApiStation } from './feed.ts';

const RUN = '2026-12-28T12:00:00.000Z';
const AT = '2026-12-28T09:00:00.000Z';

const station = (id: string, over: Partial<ApiStation> = {}, loc: Record<string, unknown> = {}): ApiStation => ({
  node_id: id, trading_name: 'Test Garage', brand_name: 'Shell', temporary_closure: false, permanent_closure: null,
  location: { address_line_1: 'A Road', address_line_2: null, city: 'LEEDS', postcode: 'LS1 4AP', latitude: 53.8, longitude: -1.55, ...loc },
  ...over,
});
const price = (id: string, ...list: Array<[string, number | string, string?]>) => ({
  node_id: id, fuel_prices: list.map(([fuel_type, p, at]) => ({ fuel_type, price: p, price_last_updated: at ?? AT })),
});

describe('toPence', () => {
  test('pounds, pence and tenths of a penny become pence; rubbish becomes null', () => {
    expect(toPence('1.399')).toBe(139.9);
    expect(toPence(133.9)).toBe(133.9);
    expect(toPence('0133.9')).toBe(133.9);
    expect(toPence('1339')).toBe(133.9);
    for (const bad of [0, '', null, undefined, 9999, 12]) expect(toPence(bad)).toBeNull();
  });
});

describe('replies', () => {
  test('a plain list and a wrapped list are both read', () => {
    expect(recordsOf([1])).toEqual([1]);
    expect(recordsOf({ data: [2] })).toEqual([2]);
    expect(recordsOf({ success: false })).toBeNull();
  });
  test('the token is found in both layouts', () => {
    expect(tokenOf({ data: { access_token: 'a' } })).toBe('a');
    expect(tokenOf({ access_token: 'b' })).toBe('b');
    expect(tokenOf({ message: 'no' })).toBeNull();
  });
  test('the reason of an error is found wherever it is nested', () => {
    expect(reasonOf({ success: false, data: { message: 'Missing client_id' }, message: { code: 400, details: 'Error in API call' } }))
      .toBe('Missing client_id; Error in API call');
    expect(reasonOf(null)).toBeNull();
    expect(reasonOf({ success: false })).toBeNull();
  });
});

describe('buildRows', () => {
  test('joins a station to its prices', () => {
    const { rows, skipped, newest } = buildRows(
      [station('a', {}, { address_line_1: 'ALTOFTS ROAD, WF6 2AY', postcode: 'wf6 2ay' })],
      [price('a', ['E10', 132.9], ['E5', '149.9', '2026-12-28T10:00:00Z'], ['B7_STANDARD', 141.9], ['B7_PREMIUM', 160.9], ['HVO', 180])],
      RUN,
    );
    expect(skipped).toBe(0);
    expect(newest).toBe('2026-12-28T10:00:00.000Z');
    expect(rows[0]).toEqual({
      id: 'a', brand: 'Shell', name: 'Test Garage', address: 'ALTOFTS ROAD', city: 'LEEDS', postcode: 'WF6 2AY',
      latitude: 53.8, longitude: -1.55, e10: 132.9, e5: 149.9, b7: 141.9, source_updated_at: '2026-12-28T10:00:00.000Z', fetched_at: RUN,
    });
  });
  test('leaves out closed, unpriced, duplicate and badly placed stations, and turns swapped coordinates round', () => {
    const list = [
      station('a'), station('a'), station('b', { temporary_closure: true }), station('c', { permanent_closure: true }),
      station('d'), station('e', {}, { latitude: 10, longitude: 10 }), station('f', {}, { latitude: -2.24, longitude: 53.48 }),
      station('g', { location: null }),
    ];
    const { rows, skipped } = buildRows(list, ['a', 'b', 'c', 'e', 'f', 'g'].map(id => price(id, ['E10', 130])), RUN);
    expect(rows.map(r => r.id)).toEqual(['a', 'f']);
    expect([rows[1].latitude, rows[1].longitude]).toEqual([53.48, -2.24]);
    expect(skipped).toBe(6);
  });
  test('premium diesel is used only without standard, and the newest duplicate price wins', () => {
    const { rows } = buildRows([station('a'), station('b')], [
      price('a', ['B7_PREMIUM', 160.9]),
      price('b', ['E10', 130, '2026-12-01T00:00:00Z']), price('b', ['E10', 135, '2026-12-02T00:00:00Z']),
    ], RUN);
    expect(rows.map(r => [r.e10, r.b7])).toEqual([[null, 160.9], [135, null]]);
  });
  test('a price dated in the future is not reported as the newest', () => {
    expect(buildRows([station('a')], [price('a', ['E10', 130, '2027-05-01T00:00:00Z'])], RUN).newest).toBeNull();
  });
});
