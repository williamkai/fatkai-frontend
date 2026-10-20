import { MAX_HISTORY_ENTRIES } from '../constants'
import type { HistoryEntry, RecommendationHistory } from '../types'

/** 歷史堆疊純函式：一律回傳新物件，不修改輸入；清空歷史即再取 `createHistory()` */
export function createHistory(): RecommendationHistory {
  return { entries: [], index: -1 }
}

export function currentEntry(history: RecommendationHistory): HistoryEntry | null {
  return history.entries[history.index] ?? null
}

export function canGoPrevious(history: RecommendationHistory): boolean {
  return history.index > 0
}

export function canGoNext(history: RecommendationHistory): boolean {
  return history.index >= 0 && history.index < history.entries.length - 1
}

export function goPrevious(history: RecommendationHistory): RecommendationHistory {
  return canGoPrevious(history) ? { ...history, index: history.index - 1 } : history
}

export function goNext(history: RecommendationHistory): RecommendationHistory {
  return canGoNext(history) ? { ...history, index: history.index + 1 } : history
}

/** 推入新批次：先截斷目前位置之後的項目，超過上限再丟最舊的 */
export function pushHistory(
  history: RecommendationHistory,
  entry: HistoryEntry,
): RecommendationHistory {
  const entries = [...history.entries.slice(0, history.index + 1), entry].slice(
    -MAX_HISTORY_ENTRIES,
  )
  return { entries, index: entries.length - 1 }
}
