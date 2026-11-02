import {
  encodeTpeYmdAndTimeToApiIsoUtc,
  formatUtcIsoToTpeHm,
  toTpeCalendarDateYmd,
} from '@/core/utils/date'

import type {
  MealSessionCreate,
  MealSessionFormValue,
  MealSessionRead,
  MealSessionUpdate,
} from '../types'

export const emptyMealSessionForm = (): MealSessionFormValue => ({
  service_date: '',
  meal_type: 'lunch',
  cutoff_date: '',
  cutoff_time: '',
  pickup_start_time: '',
  pickup_end_time: '',
})

export const mealSessionToForm = (session: MealSessionRead): MealSessionFormValue => ({
  service_date: session.service_date,
  meal_type: session.meal_type,
  cutoff_date: toTpeCalendarDateYmd(session.order_cutoff_at),
  cutoff_time: formatUtcIsoToTpeHm(session.order_cutoff_at),
  pickup_start_time: formatUtcIsoToTpeHm(session.pickup_start_at),
  pickup_end_time: formatUtcIsoToTpeHm(session.pickup_end_at),
})

export const toMealSessionCreate = (form: MealSessionFormValue): MealSessionCreate => ({
  service_date: form.service_date,
  meal_type: form.meal_type,
  order_cutoff_at: encodeTpeYmdAndTimeToApiIsoUtc(form.cutoff_date, form.cutoff_time),
  pickup_start_at: encodeTpeYmdAndTimeToApiIsoUtc(form.service_date, form.pickup_start_time),
  pickup_end_at: encodeTpeYmdAndTimeToApiIsoUtc(form.service_date, form.pickup_end_time),
})

/** 比較表單精度，保留未編輯欄位原有的秒與毫秒。 */
export function toMealSessionUpdate(
  original: MealSessionRead,
  form: MealSessionFormValue,
): MealSessionUpdate {
  const before = mealSessionToForm(original)
  const patch: MealSessionUpdate = {}
  if (form.service_date !== before.service_date) patch.service_date = form.service_date
  if (form.meal_type !== before.meal_type) patch.meal_type = form.meal_type
  if (form.cutoff_date !== before.cutoff_date || form.cutoff_time !== before.cutoff_time) {
    patch.order_cutoff_at = encodeTpeYmdAndTimeToApiIsoUtc(form.cutoff_date, form.cutoff_time)
  }
  if (
    form.service_date !== before.service_date ||
    form.pickup_start_time !== before.pickup_start_time
  ) {
    patch.pickup_start_at = encodeTpeYmdAndTimeToApiIsoUtc(
      form.service_date,
      form.pickup_start_time,
    )
  }
  if (
    form.service_date !== before.service_date ||
    form.pickup_end_time !== before.pickup_end_time
  ) {
    patch.pickup_end_at = encodeTpeYmdAndTimeToApiIsoUtc(form.service_date, form.pickup_end_time)
  }
  return patch
}

/** 使用合併後的實際時間驗證；截止未變動時允許修改已截止餐次的取餐時間。 */
export function validateMealSessionForm(
  form: MealSessionFormValue,
  original: MealSessionRead | null,
  nowMs: number,
): string | null {
  if (
    !form.service_date ||
    !form.cutoff_date ||
    !form.cutoff_time ||
    !form.pickup_start_time ||
    !form.pickup_end_time
  )
    return '請完整填寫日期與時間'
  let merged: MealSessionCreate
  let cutoffChanged = true
  try {
    const created = toMealSessionCreate(form)
    const patch = original ? toMealSessionUpdate(original, form) : created
    merged = original ? { ...original, ...patch } : created
    cutoffChanged = !original || patch.order_cutoff_at !== undefined
  } catch {
    return '請輸入有效的日期與時間'
  }
  if (form.service_date < '2000-01-01' || form.service_date > '2100-12-31') {
    return '供餐日需介於 2000-01-01～2100-12-31'
  }
  if (Date.parse(merged.order_cutoff_at) > Date.parse(merged.pickup_start_at)) {
    return '收單截止不能晚於取餐開始時間'
  }
  if (Date.parse(merged.pickup_end_at) <= Date.parse(merged.pickup_start_at)) {
    return '取餐結束時間必須晚於取餐開始時間'
  }
  if (
    toTpeCalendarDateYmd(merged.pickup_start_at) !== merged.service_date ||
    toTpeCalendarDateYmd(merged.pickup_end_at) !== merged.service_date
  ) {
    return '取餐時間必須在供餐日當天（台北時間）'
  }
  if (cutoffChanged && Date.parse(merged.order_cutoff_at) <= nowMs) {
    return '收單截止必須晚於現在'
  }
  return null
}

export function isMealSessionCutoffEarlier(
  form: MealSessionFormValue,
  original: MealSessionRead | null,
): boolean {
  if (!original || (original.status !== 'published' && original.status !== 'closed')) return false
  try {
    const patch = toMealSessionUpdate(original, form)
    return (
      patch.order_cutoff_at !== undefined &&
      Date.parse(patch.order_cutoff_at) < Date.parse(original.order_cutoff_at)
    )
  } catch {
    return false // 尚未填完的日期或時間不顯示提前截止提示；送出時另做完整驗證。
  }
}
