import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { mount } from '@vue/test-utils'
import { defineComponent, h, ref } from 'vue'
import { usePersonLifeStats } from './usePersonLifeStats'

describe('usePersonLifeStats', () => {
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllEnvs()
  })

  it('input 為 null 時 stats 為 null、unitCells 為空陣列', () => {
    const { stats, unitCells } = usePersonLifeStats(ref(null), ref('month'))

    expect(stats.value).toBeNull()
    expect(unitCells.value).toEqual([])
  })

  it('以台北本地曆日計算生日，隔天午夜已經過一天', () => {
    vi.stubEnv('TZ', 'Asia/Taipei')
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2020, 0, 2, 0, 0, 0))

    const { stats } = usePersonLifeStats(
      ref({ birthday: '2020-01-01', expectedAge: 80 }),
      ref('month'),
    )

    expect(stats.value?.daysLived).toBe(1)
  })

  it('N39：時間刷新使 stats 重算、但格數不變時，unitCells 維持同一個陣列', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 5, 15, 12, 0, 0))
    let captured: ReturnType<typeof usePersonLifeStats> | null = null
    const wrapper = mount(
      defineComponent({
        setup() {
          captured = usePersonLifeStats(
            ref({ birthday: '1990-01-01', expectedAge: 80 }),
            ref('year'),
          )
          return () => h('div')
        },
      }),
    )
    const state = captured as unknown as ReturnType<typeof usePersonLifeStats>
    const cellsBefore = state.unitCells.value
    const statsBefore = state.stats.value

    vi.setSystemTime(new Date(2026, 5, 16, 12, 0, 0))
    document.dispatchEvent(new Event('visibilitychange'))

    expect(state.stats.value).not.toBe(statsBefore)
    expect(state.unitCells.value).toBe(cellsBefore)
    wrapper.unmount()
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

    // birthday 是本地曆日，測試時鐘也固定在本地午夜。
    const birthDate = new Date(2020, 0, 1)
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

  describe('L-043：跨日後自動更新（掛載在元件內時）', () => {
    function mountStats(): {
      daysLived: () => number | undefined
      unmount: () => void
    } {
      let captured: ReturnType<typeof usePersonLifeStats> | null = null
      const wrapper = mount(
        defineComponent({
          setup() {
            captured = usePersonLifeStats(
              ref({ birthday: '2020-01-01', expectedAge: 80 }),
              ref('month'),
            )
            return () => h('div')
          },
        }),
      )
      const state = captured as unknown as ReturnType<typeof usePersonLifeStats>
      return { daysLived: () => state.stats.value?.daysLived, unmount: () => wrapper.unmount() }
    }

    it('停留在頁面跨過午夜後，已經歷天數會前進，不需重新整理', () => {
      vi.stubEnv('TZ', 'Asia/Taipei')
      vi.useFakeTimers()
      vi.setSystemTime(new Date(2020, 0, 2, 23, 59, 30))
      const { daysLived, unmount } = mountStats()
      expect(daysLived()).toBe(1)

      vi.setSystemTime(new Date(2020, 0, 3, 0, 0, 30))
      vi.advanceTimersByTime(60_000)

      expect(daysLived()).toBe(2)
      unmount()
    })

    it('切回前景（visibilitychange）時立即校正休眠期間跨過的日期', () => {
      vi.stubEnv('TZ', 'Asia/Taipei')
      vi.useFakeTimers()
      vi.setSystemTime(new Date(2020, 0, 2, 12, 0, 0))
      const { daysLived, unmount } = mountStats()

      vi.setSystemTime(new Date(2020, 0, 5, 12, 0, 0)) // 休眠期間計時器沒跑
      document.dispatchEvent(new Event('visibilitychange'))

      expect(daysLived()).toBe(4)
      unmount()
    })

    it('卸載後清除計時器與事件監聽，不再更新', () => {
      vi.stubEnv('TZ', 'Asia/Taipei')
      vi.useFakeTimers()
      vi.setSystemTime(new Date(2020, 0, 2, 12, 0, 0))
      const { daysLived, unmount } = mountStats()
      expect(daysLived()).toBe(1)
      unmount()

      vi.setSystemTime(new Date(2020, 0, 6, 12, 0, 0))
      vi.advanceTimersByTime(120_000)
      document.dispatchEvent(new Event('visibilitychange'))

      expect(daysLived()).toBe(1)
      expect(vi.getTimerCount()).toBe(0)
    })
  })
})
