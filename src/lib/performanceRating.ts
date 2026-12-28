export interface RatedCriterion { criteriaId: string; rating: number }
export interface WeightedCriterion { id: string; weight: number }

/**
 * The weighted average of the criteria that are both in use and rated, or null when there are none.
 * Ratings for a criterion that was removed are left out of the sum and of the weights alike; counting
 * them on one side only could push a score above 5.
 */
export function weightedRating(ratings: RatedCriterion[], criteria: WeightedCriterion[]): number | null {
  let sum = 0;
  let weight = 0;
  for (const { criteriaId, rating } of ratings) {
    const criterion = criteria.find(c => c.id === criteriaId);
    if (!criterion) continue;
    const w = criterion.weight || 1;
    sum += rating * w;
    weight += w;
  }
  return weight > 0 ? Math.round(sum / weight) : null;
}
