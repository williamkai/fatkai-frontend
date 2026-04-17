import type { WorkoutLogItem } from '../types'

/**
 * 訓練時長（分鐘）：優先使用後端 duration_minutes；為空時以 end_time − start_time 推算。
 */
export function getWorkoutDurationMinutes(log: WorkoutLogItem): number | null {
  if (typeof log.duration_minutes === 'number' && !Number.isNaN(log.duration_minutes)) {
    return log.duration_minutes
  }
  if (!log.end_time) return null

  const startMs = new Date(log.start_time).getTime()
  const endMs = new Date(log.end_time).getTime()
  if (Number.isNaN(startMs) || Number.isNaN(endMs) || endMs < startMs) return null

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
  const startClock = log.start_time.split('T')[1]?.slice(0, 5)
  return startClock ? `${startClock} 開始` : '—'
}
