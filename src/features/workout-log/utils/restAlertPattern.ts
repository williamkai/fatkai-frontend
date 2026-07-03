/** 每聲嗶／震持續時間（ms） */
export const REST_ALERT_ON_MS = 250
/** 聲與聲間隔（ms） */
export const REST_ALERT_GAP_MS = 200
/** 重複幾輪「逼—逼—」；6 輪 × 700ms ≈ 4.2 秒 */
export const REST_ALERT_REPEAT = 6

/** 一輪總時長（ms）：on + gap + on */
export const REST_ALERT_ROUND_MS = REST_ALERT_ON_MS * 2 + REST_ALERT_GAP_MS

/** 振動 pattern：N 輪 [on, gap, on] 串接，與嗶聲節奏一致 */
export function buildVibratePattern(): number[] {
  const round: number[] = [REST_ALERT_ON_MS, REST_ALERT_GAP_MS, REST_ALERT_ON_MS]
  return Array.from({ length: REST_ALERT_REPEAT }, () => round).flat()
}
