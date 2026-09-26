import type { ComputedRef, Ref } from 'vue'

import { GRANULARITY_DAYS, type LifeCalculatorGranularity } from '../constants'

const MS_PER_DAY = 24 * 60 * 60 * 1000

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
  const stats = computed<LifeCalculatorStats | null>(() => {
    const current = input.value
    if (!current) return null
    const birthDate = parseLocalDateOnly(current.birthday)
    if (!birthDate) return null

    const expectedEndDate = new Date(birthDate)
    expectedEndDate.setFullYear(expectedEndDate.getFullYear() + current.expectedAge)

    const totalMs = expectedEndDate.getTime() - birthDate.getTime()
    if (totalMs <= 0) return null

    const now = Date.now()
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

  const unitCells = computed<UnitCell[]>(() => {
    const current = stats.value
    if (!current) return []
    return Array.from({ length: current.totalUnits }, (_, index) => ({
      isPast: index < current.unitsLived,
    }))
  })

  return { stats, unitCells }
}
