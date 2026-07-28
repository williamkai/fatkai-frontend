import { formatUtcIsoToLocalHm } from '@/core/utils/date'
import type { WorkoutLogItem } from '../types'

/**
 * 訓練時長（分鐘）：優先使用後端 duration_minutes；為空時以 end_time − start_time 推算。
 */
export function getWorkoutDurationMinutes(log: WorkoutLogItem): number | null {
  if (
    typeof log.duration_minutes === 'number' &&
    Number.isFinite(log.duration_minutes) &&
    log.duration_minutes >= 0
  ) {
    return log.duration_minutes
  }
  if (!log.end_time) return null

  const startMs = new Date(log.start_time).getTime()
  let endMs = new Date(log.end_time).getTime()
  if (Number.isNaN(startMs) || Number.isNaN(endMs)) return null

  // 結束早於開始：常見為舊資料／錯誤補登將「跨午夜」存成同一曆日（例：同日 23:00→00:30）
  // 顯示用將結束視為「結束時間的隔天」再算分鐘差；仍異常則放棄。
  if (endMs < startMs) {
    const adjusted = new Date(log.end_time)
    adjusted.setDate(adjusted.getDate() + 1)
    endMs = adjusted.getTime()
    if (endMs < startMs) return null
  }

  return Math.round((endMs - startMs) / 60000)
}

/** 將分鐘數格式化為中文（例如 90 → 「1 小時 30 分」） */
export function formatDurationMinutesLabel(totalMinutes: number): string {
  if (totalMinutes < 0) return '—'
  if (totalMinutes < 60) return `${totalMinutes} 分鐘`
  const h = Math.floor(totalMinutes / 60)
  const m = totalMinutes % 60
  if (m === 0) return `${h} 小時`
  return `${h} 小時 ${m} 分`
}

/**
 * 列表用：有時長則顯示時長；無法取得時改顯示開始時刻。
 */
export function formatWorkoutDurationLine(log: WorkoutLogItem): string {
  const minutes = getWorkoutDurationMinutes(log)
  if (minutes !== null) {
    return formatDurationMinutesLabel(minutes)
  }
  const startClock = formatUtcIsoToLocalHm(log.start_time)
  return startClock ? `${startClock} 開始` : '—'
}
