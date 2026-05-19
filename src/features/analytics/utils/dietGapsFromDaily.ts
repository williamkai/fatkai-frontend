import type { ConsumedSource, InsightsDailyPoint } from '../types'

/** 連續缺飲食或僅 imputed 的曆日區間（供圖表 markArea 等） */
export interface DietGapRange {
  start: string
  end: string
  days: number
}

function isDietGapDay(source: ConsumedSource | null): boolean {
  return source === null || source === 'imputed'
}

/**
 * 由 daily[] 合併連續缺口區間；邏輯對齊後端已移除的 meta.gaps。
 */
export function buildDietGapRanges(daily: InsightsDailyPoint[]): DietGapRange[] {
  const gaps: DietGapRange[] = []
  let gapStart: string | null = null
  let gapEnd: string | null = null

  const flushGap = (): void => {
    if (gapStart !== null && gapEnd !== null) {
      const startMs = new Date(`${gapStart}T00:00:00`).getTime()
      const endMs = new Date(`${gapEnd}T00:00:00`).getTime()
      const days = Math.round((endMs - startMs) / 86_400_000) + 1
      gaps.push({ start: gapStart, end: gapEnd, days })
    }
    gapStart = null
    gapEnd = null
  }

  for (const point of daily) {
    if (isDietGapDay(point.consumed_source)) {
      if (gapStart === null) {
        gapStart = point.target_date
      }
      gapEnd = point.target_date
    } else {
      flushGap()
    }
  }
  flushGap()
  return gaps
}

/** 是否為非實際紀錄日（圖表標灰用） */
export function isNonRecordedDietDay(source: ConsumedSource | null): boolean {
  return isDietGapDay(source)
}
