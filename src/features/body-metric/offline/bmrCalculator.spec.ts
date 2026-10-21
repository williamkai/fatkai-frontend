import { describe, expect, it } from 'vitest'

import { ActivityLevel } from '@/features/body-metric/types'
import { calculateOfflineBmr } from './bmrCalculator'

describe('calculateOfflineBmr', () => {
  it('男性：套用 +5 公式並算出 tdee／目標熱量', () => {
    const result = calculateOfflineBmr({
      weight: 70,
      height: 175,
      gender: 'M',
      birthday: '1994-08-20',
      recordDate: '2026-07-31',
      activityLevel: ActivityLevel.MODERATE,
      calorieOffset: -500,
    })

    expect(result.bmr).toBe(1643.75)
    expect(result.tdee).toBe(2547.81)
    expect(result.targetCalories).toBe(2048)
  })

  it('N33：體重小數半位以 HALF_UP 捨入，不受 Math.round 的浮點誤差影響', () => {
    const input = {
      weight: 70.005,
      height: 175,
      gender: 'M' as const,
      birthday: '1994-08-20',
      recordDate: '2026-07-31',
      activityLevel: ActivityLevel.MODERATE,
      calorieOffset: 0,
    }
    expect(calculateOfflineBmr(input)).toEqual(calculateOfflineBmr({ ...input, weight: 70.01 }))
  })

  it('身高×6.25 出現三位小數平手時以精確十進位 HALF_UP（浮點會得到 1389.07）', () => {
    const result = calculateOfflineBmr({
      weight: 59.62,
      height: 150.06,
      gender: 'M',
      birthday: '1996-01-01',
      recordDate: '2026-10-21',
      activityLevel: ActivityLevel.SEDENTARY,
      calorieOffset: 0,
    })

    expect(result.bmr).toBe(1389.08)
  })

  it('女性／其他：套用 -161 公式', () => {
    const result = calculateOfflineBmr({
      weight: 70,
      height: 175,
      gender: 'F',
      birthday: '1994-08-20',
      recordDate: '2026-07-31',
      activityLevel: ActivityLevel.MODERATE,
      calorieOffset: -500,
    })

    expect(result.bmr).toBe(1477.75)
    expect(result.tdee).toBe(2290.51)
    expect(result.targetCalories).toBe(1791)
  })

  it('目標熱量不得低於 bmr（缺口過大時夾到 bmr）', () => {
    const result = calculateOfflineBmr({
      weight: 70,
      height: 175,
      gender: 'M',
      birthday: '1994-08-20',
      recordDate: '2026-07-31',
      activityLevel: ActivityLevel.SEDENTARY,
      calorieOffset: -2000,
    })

    expect(result.targetCalories).toBe(Math.round(result.bmr as number))
  })

  it('生日還沒到（本年度）時年齡少算一歲', () => {
    const beforeBirthday = calculateOfflineBmr({
      weight: 70,
      height: 175,
      gender: 'M',
      birthday: '1994-09-01',
      recordDate: '2026-07-31',
      activityLevel: ActivityLevel.MODERATE,
      calorieOffset: 0,
    })
    const afterBirthday = calculateOfflineBmr({
      weight: 70,
      height: 175,
      gender: 'M',
      birthday: '1994-07-31',
      recordDate: '2026-07-31',
      activityLevel: ActivityLevel.MODERATE,
      calorieOffset: 0,
    })

    expect((afterBirthday.bmr as number) - (beforeBirthday.bmr as number)).toBe(-5)
  })

  it.each([
    ['height', { height: null }],
    ['gender', { gender: null }],
    ['birthday', { birthday: null }],
    ['activityLevel', { activityLevel: null }],
    ['calorieOffset', { calorieOffset: null }],
  ])('缺少 %s 時回傳全 null，不丟例外', (_label, partial) => {
    const result = calculateOfflineBmr({
      weight: 70,
      height: 175,
      gender: 'M',
      birthday: '1994-08-20',
      recordDate: '2026-07-31',
      activityLevel: ActivityLevel.MODERATE,
      calorieOffset: 0,
      ...partial,
    })

    expect(result).toEqual({ bmr: null, tdee: null, targetCalories: null })
  })
})
