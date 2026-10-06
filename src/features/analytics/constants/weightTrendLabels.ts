/** 體重趨勢分頁對使用者可見文案（後端 enum → 中文）；對照後端 `WeightRateClass`／`GoalEtaReason`／`WeightDayFlag` */
import type { WeightTrendDayFlag, WeightTrendGoalReason, WeightTrendRateClass } from '../types'

export const WEIGHT_TREND_RATE_CLASS_LABELS: Record<WeightTrendRateClass, string> = {
  gaining: '體重上升中',
  very_slow: '非常緩慢',
  slow: '緩慢',
  moderate: '穩健',
  fast: '偏快',
}

export const WEIGHT_TREND_GOAL_REASON_LABELS: Record<WeightTrendGoalReason, string> = {
  no_trend_weight: '尚無趨勢體重，無法預估達標日',
  insufficient_data: '近 28 天資料不足（至少 4 筆），暫時無法預估達標日',
  wrong_direction: '目前體重走向與目標相反，無法預估達標日',
  goal_reached: '已達成目標體重',
}

export const WEIGHT_TREND_FLAG_LABELS: Record<WeightTrendDayFlag, string> = {
  likely_water_fluctuation: '可能是水分波動',
}

export const WEIGHT_TREND_REASSURANCE = '單日波動屬正常，請以趨勢線為準'
export const WEIGHT_TREND_PLATEAU_MESSAGE = '近三週體重持平，可檢視飲食與活動量是否需要調整'
export const WEIGHT_TREND_LOW_CONFIDENCE = '資料不足'
