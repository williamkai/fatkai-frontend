import { getCurrentInstance, onUnmounted, ref, computed } from 'vue'
import type { ComputedRef, Ref } from 'vue'

import { tpeWallClockAsLocalDate } from '@/core/utils/date'
import { GRANULARITY_DAYS, type LifeCalculatorGranularity } from '../constants'

const MS_PER_DAY = 24 * 60 * 60 * 1000
/** 「現在」的刷新間隔：長時間停留頁面時跨日要能更新已經歷天數 */
const NOW_REFRESH_INTERVAL_MS = 60_000

export interface PersonLifeInput {
  birthday: string
  expectedAge: number
}

export interface LifeCalculatorStats {
  expectedEndDate: Date
  daysLived: number
  daysRemaining: number
  unitsLived: number
  totalUnits: number
  percentUsed: number
}

export interface UnitCell {
  isPast: boolean
}

export interface UsePersonLifeStatsReturn {
  stats: ComputedRef<LifeCalculatorStats | null>
  unitCells: ComputedRef<UnitCell[]>
}

function parseLocalDateOnly(dateString: string): Date | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateString)
  if (!match) return null

  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const date = new Date(year, month - 1, day)
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) {
    return null
  }
  return date
}

/** 純計算：依生日/預計壽命/格子單位算出天數統計與視覺化格子，不持有任何狀態。 */
export function usePersonLifeStats(
  input: Ref<PersonLifeInput | null>,
  granularity: Ref<LifeCalculatorGranularity>,
): UsePersonLifeStatsReturn {
  // Date.now() 不是響應式來源：用 nowMs 承載並定時／切回前景時刷新，stats 才會在跨日後重新計算
  // 以台北鐘面換成本地欄位的 Date 比較（生日是曆日，與裝置時區無關）
  const tpeNowMs = (): number => tpeWallClockAsLocalDate().getTime()
  const nowMs = ref(tpeNowMs())
  const refreshNow = (): void => {
    nowMs.value = tpeNowMs()
  }
  // 純計算（測試等）可能在元件外呼叫：只有在元件內才建立計時器並在卸載時清除
  if (getCurrentInstance()) {
    const timer = setInterval(refreshNow, NOW_REFRESH_INTERVAL_MS)
    document.addEventListener('visibilitychange', refreshNow)
    onUnmounted(() => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', refreshNow)
    })
  }

  const stats = computed<LifeCalculatorStats | null>(() => {
    const current = input.value
    if (!current) return null
    const birthDate = parseLocalDateOnly(current.birthday)
    if (!birthDate) return null

    const expectedEndDate = new Date(birthDate)
    expectedEndDate.setFullYear(expectedEndDate.getFullYear() + current.expectedAge)

    const totalMs = expectedEndDate.getTime() - birthDate.getTime()
    if (totalMs <= 0) return null

    const now = nowMs.value
    const livedMs = Math.min(Math.max(now - birthDate.getTime(), 0), totalMs)

    const unitMs = GRANULARITY_DAYS[granularity.value] * MS_PER_DAY
    const totalUnits = Math.round(totalMs / unitMs)
    const unitsLived = Math.min(Math.round(livedMs / unitMs), totalUnits)

    return {
      expectedEndDate,
      daysLived: Math.floor(livedMs / MS_PER_DAY),
      daysRemaining: Math.ceil((totalMs - livedMs) / MS_PER_DAY),
      unitsLived,
      totalUnits,
      percentUsed: Math.round((livedMs / totalMs) * 1000) / 10,
    }
  })

  // 拆成原始值 computed：每分鐘 stats 重算時，只要格數沒變就不會重建上千個格子物件（N39）
  const totalUnits = computed(() => stats.value?.totalUnits ?? 0)
  const unitsLived = computed(() => stats.value?.unitsLived ?? 0)
  const unitCells = computed<UnitCell[]>(() =>
    Array.from({ length: totalUnits.value }, (_, index) => ({ isPast: index < unitsLived.value })),
  )

  return { stats, unitCells }
}
