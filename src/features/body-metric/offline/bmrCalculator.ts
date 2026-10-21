/**
 * 離線 BMR/TDEE/目標熱量計算，逐字移植自 fatkai-api
 * `app/features/health/services/body_metric_service.py`（見 docs/local-mirror-sync-design.md §三）。
 * 年齡採標準「以生日為界的整數歲」演算法——此為移植假設，未逐行對照後端 Python 原始碼。
 */
import { roundHalfUp, multiplyRoundHalfUp } from '@/core/utils/numeric'
import { ActivityLevel } from '@/features/body-metric/types'

export interface CalculateOfflineBmrInput {
  weight: number
  height: number | null
  gender: 'M' | 'F' | 'O' | null
  birthday: string | null
  recordDate: string
  activityLevel: ActivityLevel | null
  calorieOffset: number | null
}

export interface OfflineBmrResult {
  bmr: number | null
  tdee: number | null
  targetCalories: number | null
}

const ACTIVITY_MULTIPLIER: Record<ActivityLevel, number> = {
  [ActivityLevel.SEDENTARY]: 1.2,
  [ActivityLevel.LIGHT]: 1.375,
  [ActivityLevel.MODERATE]: 1.55,
  [ActivityLevel.ACTIVE]: 1.725,
  [ActivityLevel.VERY_ACTIVE]: 1.9,
}

const round2 = (value: number): number => roundHalfUp(value, 2)

/** `YYYY-MM-DD` 生日與紀錄日之間，以生日為界的整數歲（floor） */
function calculateAge(birthday: string, recordDate: string): number {
  const [birthYearStr, birthMonthStr, birthDayStr] = birthday.split('-')
  const [recordYearStr, recordMonthStr, recordDayStr] = recordDate.split('-')
  const birthYear = Number.parseInt(birthYearStr ?? '', 10)
  const birthMonth = Number.parseInt(birthMonthStr ?? '', 10)
  const birthDay = Number.parseInt(birthDayStr ?? '', 10)
  const recordYear = Number.parseInt(recordYearStr ?? '', 10)
  const recordMonth = Number.parseInt(recordMonthStr ?? '', 10)
  const recordDay = Number.parseInt(recordDayStr ?? '', 10)

  let age = recordYear - birthYear
  const hasHadBirthdayThisYear =
    recordMonth > birthMonth || (recordMonth === birthMonth && recordDay >= birthDay)
  if (!hasHadBirthdayThisYear) age -= 1
  return age
}

/**
 * Mifflin-St Jeor：10×體重 + 6.25×身高 − 5×年齡 + 常數，對齊後端 Decimal 運算。
 * 體重／身高已是 2 位小數，改以 1e-4 為單位的整數計算再 HALF_UP 到 2 位，
 * 避免 `6.25 * 150.06` 這類浮點乘積讓三位小數平手值落到下界（差 0.01）。
 */
function calculateBmrExact(weight: number, height: number, age: number, constant: number): number {
  const weightCents = Math.round(weight * 100)
  const heightCents = Math.round(height * 100)
  const scaled = 1000 * weightCents + 625 * heightCents + (constant - 5 * age) * 10000
  const absCents = Math.floor((Math.abs(scaled) + 50) / 100)
  return (Math.sign(scaled) * absCents) / 100
}

/** 缺資料（gender／birthday／height／activityLevel／calorieOffset 任一為 null）時回傳全 null，非例外 */
export function calculateOfflineBmr(input: CalculateOfflineBmrInput): OfflineBmrResult {
  const { weight, height, gender, birthday, recordDate, activityLevel, calorieOffset } = input

  if (
    height == null ||
    gender == null ||
    birthday == null ||
    activityLevel == null ||
    calorieOffset == null
  ) {
    return { bmr: null, tdee: null, targetCalories: null }
  }

  const roundedWeight = round2(weight)
  const roundedHeight = round2(height)
  const age = calculateAge(birthday, recordDate)

  const bmr = calculateBmrExact(roundedWeight, roundedHeight, age, gender === 'M' ? 5 : -161)

  const tdee = multiplyRoundHalfUp(bmr, ACTIVITY_MULTIPLIER[activityLevel], 2)
  const targetCalories = roundHalfUp(Math.max(tdee + calorieOffset, bmr), 0)

  return { bmr, tdee, targetCalories }
}
