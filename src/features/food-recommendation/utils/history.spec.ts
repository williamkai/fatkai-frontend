import { describe, expect, it } from 'vitest'
import { DEFAULT_RECOMMENDATION_REQUEST, MAX_HISTORY_ENTRIES } from '../constants'
import { makeResult } from '../test/fixtures'
import type { HistoryEntry, RecommendationHistory } from '../types'
import {
  canGoNext,
  canGoPrevious,
  createHistory,
  currentEntry,
  goNext,
  goPrevious,
  pushHistory,
} from './history'

const entry = (seed: number): HistoryEntry => ({
  request: { ...DEFAULT_RECOMMENDATION_REQUEST },
  result: makeResult({ seed }),
})

const seeds = (history: RecommendationHistory): Array<number | null | undefined> =>
  history.entries.map((item) => item.result.seed)

function pushed(count: number): RecommendationHistory {
  let history = createHistory()
  for (let seed = 1; seed <= count; seed++) history = pushHistory(history, entry(seed))
  return history
}

describe('推薦歷史堆疊', () => {
  it('空堆疊沒有目前批次，也不能上一批或下一批', () => {
    const history = createHistory()

    expect(currentEntry(history)).toBeNull()
    expect(canGoPrevious(history)).toBe(false)
    expect(canGoNext(history)).toBe(false)
  })

  it('推入後目前批次為最新一批，並保留 seed', () => {
    const history = pushed(3)

    expect(seeds(history)).toEqual([1, 2, 3])
    expect(currentEntry(history)?.result.seed).toBe(3)
  })

  it('單一批次時兩端皆到頭', () => {
    const history = pushed(1)

    expect(canGoPrevious(history)).toBe(false)
    expect(canGoNext(history)).toBe(false)
    expect(goPrevious(history)).toBe(history)
    expect(goNext(history)).toBe(history)
  })

  it('上一批、下一批依序移動並回到相同的批次', () => {
    const first = pushed(3)
    const back = goPrevious(first)
    const backTwice = goPrevious(back)

    expect(currentEntry(back)?.result.seed).toBe(2)
    expect(currentEntry(backTwice)?.result.seed).toBe(1)
    expect(currentEntry(goNext(backTwice))).toBe(first.entries[1])
  })

  it('到頭再按上一批、到尾再按下一批維持原狀', () => {
    const atStart = goPrevious(goPrevious(pushed(2)))
    const atEnd = pushed(2)

    expect(currentEntry(atStart)?.result.seed).toBe(1)
    expect(canGoPrevious(atStart)).toBe(false)
    expect(goPrevious(atStart)).toBe(atStart)
    expect(canGoNext(atEnd)).toBe(false)
    expect(goNext(atEnd)).toBe(atEnd)
  })

  it('超過上限丟最舊的，目前批次仍是最新一批', () => {
    const history = pushed(MAX_HISTORY_ENTRIES + 2)

    expect(history.entries).toHaveLength(MAX_HISTORY_ENTRIES)
    expect(seeds(history)[0]).toBe(3)
    expect(currentEntry(history)?.result.seed).toBe(MAX_HISTORY_ENTRIES + 2)
  })

  it('剛好等於上限時不丟任何一批', () => {
    const history = pushed(MAX_HISTORY_ENTRIES)

    expect(seeds(history)[0]).toBe(1)
    expect(history.entries).toHaveLength(MAX_HISTORY_ENTRIES)
  })

  it('在中間位置推入會截斷其後的項目', () => {
    const middle = goPrevious(goPrevious(pushed(4)))

    const history = pushHistory(middle, entry(99))

    expect(seeds(history)).toEqual([1, 2, 99])
    expect(currentEntry(history)?.result.seed).toBe(99)
    expect(canGoNext(history)).toBe(false)
  })

  it('不修改傳入的堆疊', () => {
    const before = pushed(2)
    pushHistory(before, entry(3))
    goPrevious(before)

    expect(seeds(before)).toEqual([1, 2])
    expect(before.index).toBe(1)
  })
})
