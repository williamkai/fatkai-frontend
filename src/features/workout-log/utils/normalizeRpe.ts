/** 後端 RPE 寫入限 1–10（送 0 回 422）；既有資料或離線草稿可能存有 0，送出前一律視為未填。 */
export function normalizeRpe<T extends number | null | undefined>(rpe: T): T | null {
  return typeof rpe === 'number' && rpe < 1 ? null : rpe
}
