const POSTGREST_PAGE_SIZE = 1000;

export async function fetchAllPages<T = any>(
  buildQuery: (from: number, to: number) => PromiseLike<{ data: T[] | null; error: any }>,
): Promise<T[]> {
  const rows: T[] = [];
  for (let from = 0; ; from += POSTGREST_PAGE_SIZE) {
    const { data, error } = await buildQuery(from, from + POSTGREST_PAGE_SIZE - 1);
    if (error) throw error;
    const page = data || [];
    rows.push(...page);
    if (page.length < POSTGREST_PAGE_SIZE) return rows;
  }
}

export function chunkValues<T>(values: T[], size = 100): T[][] {
  const chunks: T[][] = [];
  for (let index = 0; index < values.length; index += size) {
    chunks.push(values.slice(index, index + size));
  }
  return chunks;
}

/**
 * Loads rows for a long list of ids: 100 ids per request, a few requests at a time.
 * The rows come back in the same order as loading the batches one after another.
 */
export async function fetchInBatches<V, R = any>(
  values: V[],
  load: (ids: V[]) => Promise<R[]>,
  parallel = 6,
): Promise<R[]> {
  const batches = chunkValues(values);
  const results: R[][] = new Array(batches.length);
  let next = 0;
  const worker = async () => {
    while (next < batches.length) {
      const index = next++;
      results[index] = await load(batches[index]);
    }
  };
  await Promise.all(Array.from({ length: Math.min(parallel, batches.length) }, worker));
  return results.flat();
}
