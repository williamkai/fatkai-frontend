import type { DietAnalyticsMonthBucket } from '../types'

export function buildDietMonthBucketMap(
  buckets: DietAnalyticsMonthBucket[],
): Map<string, DietAnalyticsMonthBucket> {
  return new Map(buckets.map((bucket) => [`${bucket.year}-${bucket.month}`, bucket]))
}
