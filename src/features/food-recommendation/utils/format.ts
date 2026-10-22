import { roundHalfUp } from '@/core/utils/numeric'

/** 營養數字顯示到小數 1 位（後端 Decimal 在 JSON 是 number，這裡只做顯示用的四捨五入） */
export function formatAmount(value: number): string {
  return String(roundHalfUp(value, 1))
}

interface RangeSummaryInput {
  mode: 'target' | 'cap' | 'none'
  min: number | null
  max: number | null
}

/** 範圍摘要列用：「熱量 300–400 · 蛋白質 ≤ 30」；不限制或沒有數值的營養素略過 */
export function summarizeRanges(
  inputs: Record<string, RangeSummaryInput>,
  nutrients: ReadonlyArray<{ key: string; label: string }>,
): string {
  const parts: string[] = []
  for (const { key, label } of nutrients) {
    const input = inputs[key]
    if (!input || input.mode === 'none') continue
    if (input.min !== null && input.max !== null) parts.push(`${label} ${input.min}–${input.max}`)
    else if (input.max !== null) parts.push(`${label} ≤ ${input.max}`)
    else if (input.min !== null) parts.push(`${label} ≥ ${input.min}`)
  }
  return parts.join(' · ')
}
