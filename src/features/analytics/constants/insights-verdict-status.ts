import type { InsightsVerdictStatus } from '../types'

export const INSIGHTS_VERDICT_STATUS_LABEL: Record<InsightsVerdictStatus, string> = {
  on_track: '符合目標',
  mixed: '待觀察',
  off_track: '偏離目標',
  insufficient_data: '資料不足',
}

/** Tailwind 類別：邊框/背景/文字（banner 用） */
export const INSIGHTS_VERDICT_STATUS_THEME: Record<
  InsightsVerdictStatus,
  { border: string; bg: string; text: string }
> = {
  on_track: {
    border: 'border-emerald-200 dark:border-emerald-800',
    bg: 'bg-emerald-50 dark:bg-emerald-950/40',
    text: 'text-emerald-800 dark:text-emerald-200',
  },
  mixed: {
    border: 'border-amber-200 dark:border-amber-800',
    bg: 'bg-amber-50 dark:bg-amber-950/40',
    text: 'text-amber-800 dark:text-amber-200',
  },
  off_track: {
    border: 'border-rose-200 dark:border-rose-800',
    bg: 'bg-rose-50 dark:bg-rose-950/40',
    text: 'text-rose-800 dark:text-rose-200',
  },
  insufficient_data: {
    border: 'border-gray-200 dark:border-zinc-700',
    bg: 'bg-gray-50 dark:bg-zinc-900/60',
    text: 'text-gray-600 dark:text-zinc-400',
  },
}
