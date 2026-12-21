// @ts-expect-error Bun supplies this module when focused tests are run.
import { expect, test } from 'bun:test';
import { fetchInBatches } from './supabasePagination';

test('batches keep their order and are limited in parallel', async () => {
  const ids = Array.from({ length: 1050 }, (_, i) => i);
  let running = 0;
  let most = 0;
  const rows = await fetchInBatches(ids, async part => {
    most = Math.max(most, ++running);
    await new Promise(resolve => setTimeout(resolve, part[0] === 0 ? 15 : 1));
    running--;
    return part;
  }, 3);
  expect(rows).toEqual(ids);
  expect(most).toBe(3);
  expect(await fetchInBatches([], async part => part)).toEqual([]);
});

test('one failed batch fails the whole load', async () => {
  const load = fetchInBatches(Array.from({ length: 300 }, (_, i) => i), async part => {
    if (part[0] === 100) throw new Error('connection lost');
    return part;
  });
  expect(load).rejects.toThrow('connection lost');
});
