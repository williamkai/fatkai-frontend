import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ref } from 'vue'
import { usePersonLifeStats } from './usePersonLifeStats'

describe('usePersonLifeStats', () => {
  afterEach(() => {
    vi.useRealTimers()
  })

  it('input 為 null 時 stats 為 null、unitCells 為空陣列', () => {
    const { stats, unitCells } = usePersonLifeStats(ref(null), ref('month'))

    expect(stats.value).toBeNull()
    expect(unitCells.value).toEqual([])
  })

  it('birthday 為無法解析的日期字串時 stats 為 null', () => {
    const { stats } = usePersonLifeStats(
      ref({ birthday: 'not-a-date', expectedAge: 80 }),
      ref('month'),
    )

    expect(stats.value).toBeNull()
  })

  it('expectedAge 為 0（expectedEndDate 等於 birthday）時 totalMs 不為正，stats 為 null', () => {
    const { stats } = usePersonLifeStats(
      ref({ birthday: '2000-01-01', expectedAge: 0 }),
      ref('month'),
    )

    expect(stats.value).toBeNull()
  })

  describe('以年為單位的短週期範例（birthday=2020-01-01, expectedAge=1）驗證邊界', () => {
    const BIRTHDAY = '2020-01-01'
    const input = ref({ birthday: BIRTHDAY, expectedAge: 1 })
    const granularity = ref<'year'>('year')

    // 與 usePersonLifeStats 內部相同的方式推導 birthDate/expectedEndDate，避免手寫 ISO
    // 字串在非 UTC 測試環境（例如本專案預設的 Asia/Taipei）因 local/UTC 解析差異而對不齊。
    const birthDate = new Date(BIRTHDAY)
    const expectedEndDate = new Date(birthDate)
    expectedEndDate.setFullYear(expectedEndDate.getFullYear() + 1)

    beforeEach(() => {
      vi.useFakeTimers()
    })

    it('now 剛好等於 birthday：尚未經過任何時間，daysLived/percentUsed/unitsLived 皆為 0', () => {
      vi.setSystemTime(birthDate)

      const { stats, unitCells } = usePersonLifeStats(input, granularity)

      expect(stats.value).not.toBeNull()
      expect(stats.value?.daysLived).toBe(0)
      expect(stats.value?.percentUsed).toBe(0)
      expect(stats.value?.unitsLived).toBe(0)
      expect(stats.value?.totalUnits).toBe(1)
      expect(unitCells.value).toEqual([{ isPast: false }])
    })

    it('now 早於 birthday（時鐘異常）：livedMs 被夾在下限 0，不會出現負值', () => {
      vi.setSystemTime(new Date(birthDate.getTime() - 30 * 24 * 60 * 60 * 1000))

      const { stats } = usePersonLifeStats(input, granularity)

      expect(stats.value?.daysLived).toBe(0)
      expect(stats.value?.percentUsed).toBe(0)
    })

    it('now 剛好等於 expectedEndDate：已滿一整個週期，percentUsed 為 100，unitsLived 等於 totalUnits', () => {
      vi.setSystemTime(expectedEndDate)

      const { stats, unitCells } = usePersonLifeStats(input, granularity)

      expect(stats.value?.percentUsed).toBe(100)
      expect(stats.value?.unitsLived).toBe(stats.value?.totalUnits)
      expect(stats.value?.daysRemaining).toBe(0)
      expect(unitCells.value).toEqual([{ isPast: true }])
    })

    it('now 晚於 expectedEndDate（已超過預計壽命）：livedMs 被夾在上限 totalMs，不會超過 100%', () => {
      vi.setSystemTime(new Date(expectedEndDate.getTime() + 900 * 24 * 60 * 60 * 1000))

      const { stats } = usePersonLifeStats(input, granularity)

      expect(stats.value?.percentUsed).toBe(100)
      expect(stats.value?.unitsLived).toBe(stats.value?.totalUnits)
      expect(stats.value?.daysRemaining).toBe(0)
    })
  })

  it('granularity 改變時 stats 會重新計算（totalUnits 隨單位天數不同而不同）', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2020-06-01T00:00:00'))
    const input = ref({ birthday: '2020-01-01', expectedAge: 1 })
    const granularity = ref<'year' | 'month'>('year')

    const { stats } = usePersonLifeStats(input, granularity)
    const totalUnitsAsYear = stats.value?.totalUnits

    granularity.value = 'month'
    const totalUnitsAsMonth = stats.value?.totalUnits

    expect(totalUnitsAsYear).toBe(1)
    expect(totalUnitsAsMonth).toBeGreaterThan(totalUnitsAsYear ?? 0)
  })
})
