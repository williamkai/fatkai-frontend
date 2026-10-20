import { roundHalfUp } from '@/core/utils/numeric'

/** 營養數字顯示到小數 1 位（後端 Decimal 在 JSON 是 number，這裡只做顯示用的四捨五入） */
export function formatAmount(value: number): string {
  return String(roundHalfUp(value, 1))
}
