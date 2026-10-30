/**
 * 對照後端 `app/use_cases/dashboard/get_daily_dashboard.py`，逐函式 port，供本機優先模式下
 * 由 `diet_log_mirror` 直接算出跟 API 一樣形狀的 `DailyDietDashboard`，不用打後端。
 */
import { localIdFromClientUuid } from '@/offline/storage/localId'
import { toTpeCalendarDateYmd } from '@/core/utils/date'
import { roundHalfUp } from '@/core/utils/numeric'
import { MEAL_TYPE_LABEL } from '../types'
import type {
  DailyDietDashboard,
  DietLogItem,
  MacroDetail,
  MacroRatio,
  MealGroupSummary,
  MealType,
  NutritionTargetComparison,
} from '../types'
import type { DietLogMirrorRecord } from './types'

/** 使用者未設定 profile 時的後端 fallback（`get_daily_dashboard.py:63-65`） */
export interface MacroRatioPreference {
  proteinRatio: number
  fatRatio: number
  carbsRatio: number
}

const DEFAULT_MACRO_RATIO_PREFERENCE: MacroRatioPreference = {
  proteinRatio: 20,
  fatRatio: 30,
  carbsRatio: 50,
}

export function recordToDietLogItem(record: DietLogMirrorRecord): DietLogItem {
  const id = record.serverId ?? localIdFromClientUuid(record.clientUuid)
  const brandPrefix = record.snapshotBrand ? `${record.snapshotBrand} ` : ''
  return {
    id,
    client_uuid: record.clientUuid,
    food_item_id: record.foodServerId,
    record_at: record.recordAt,
    meal_type: record.mealType,
    meal_type_label: MEAL_TYPE_LABEL[record.mealType],
    serving_count: record.servingCount,
    snapshot_food_name: record.snapshotFoodName,
    snapshot_brand: record.snapshotBrand,
    snapshot_unit: record.snapshotUnit,
    logged_calories: record.loggedCalories,
    logged_protein: record.loggedProtein,
    logged_fat: record.loggedFat,
    logged_carbs: record.loggedCarbs,
    logged_sodium: record.loggedSodium,
    display_title: `${brandPrefix}${record.snapshotFoodName} (x${record.servingCount})`,
    updated_at: '',
  }
}

/** 篩出鏡像裡台北曆日等於 targetDate 的紀錄，比對後端 `get_logs_by_date` 的 TPE 曆日分組。
 *  待同步刪除的紀錄使用者已經刪掉，不顯示也不計入加總（同 finance 的做法）。
 *  依 record_at 升冪排序（Dexie toArray 是主鍵 UUID 順序），回傳新陣列，不改輸入。 */
export function selectDayRecords(
  records: DietLogMirrorRecord[],
  targetDate: string,
): DietLogMirrorRecord[] {
  return records
    .filter(
      (record) =>
        record.syncStatus !== 'pending_delete' &&
        toTpeCalendarDateYmd(record.recordAt) === targetDate,
    )
    .sort((a, b) => Date.parse(a.recordAt) - Date.parse(b.recordAt)) // 同後端 order_by(record_at)；sort 穩定
}

/** `get_daily_dashboard.py:83-108` */
export function buildMacroRatio(logs: DietLogItem[]): MacroRatio {
  const proteinCal = logs.reduce((sum, log) => sum + log.logged_protein, 0) * 4
  const fatCal = logs.reduce((sum, log) => sum + log.logged_fat, 0) * 9
  const carbsCal = logs.reduce((sum, log) => sum + log.logged_carbs, 0) * 4
  const total = proteinCal + fatCal + carbsCal

  if (total === 0) {
    return {
      protein_calories: 0,
      fat_calories: 0,
      carbs_calories: 0,
      protein_ratio: 0,
      fat_ratio: 0,
      carbs_ratio: 0,
    }
  }

  return {
    protein_calories: roundHalfUp(proteinCal, 2),
    fat_calories: roundHalfUp(fatCal, 2),
    carbs_calories: roundHalfUp(carbsCal, 2),
    protein_ratio: roundHalfUp((proteinCal / total) * 100, 1),
    fat_ratio: roundHalfUp((fatCal / total) * 100, 1),
    carbs_ratio: roundHalfUp((carbsCal / total) * 100, 1),
  }
}

/** `get_daily_dashboard.py:111-120` */
function buildMacroDetail(consumed: number, target: number): MacroDetail {
  const remaining = roundHalfUp(target - consumed, 2)
  return {
    target: roundHalfUp(target, 2),
    consumed: roundHalfUp(consumed, 2),
    remaining,
    is_excess: remaining < 0,
  }
}

/** `get_daily_dashboard.py:123-148` */
export function buildNutritionTargetComparison(
  logs: DietLogItem[],
  calorieTarget: number,
  ratios: MacroRatioPreference,
): NutritionTargetComparison {
  const totalCalories = logs.reduce((sum, log) => sum + log.logged_calories, 0)
  const totalProtein = logs.reduce((sum, log) => sum + log.logged_protein, 0)
  const totalFat = logs.reduce((sum, log) => sum + log.logged_fat, 0)
  const totalCarbs = logs.reduce((sum, log) => sum + log.logged_carbs, 0)

  const proteinTarget = roundHalfUp((calorieTarget * ratios.proteinRatio) / 100 / 4, 2)
  const fatTarget = roundHalfUp((calorieTarget * ratios.fatRatio) / 100 / 9, 2)
  const carbsTarget = roundHalfUp((calorieTarget * ratios.carbsRatio) / 100 / 4, 2)

  return {
    calories: buildMacroDetail(totalCalories, calorieTarget),
    protein: buildMacroDetail(totalProtein, proteinTarget),
    fat: buildMacroDetail(totalFat, fatTarget),
    carbs: buildMacroDetail(totalCarbs, carbsTarget),
  }
}

/** `get_daily_dashboard.py:151-167` */
export function buildMealGroups(logs: DietLogItem[]): MealGroupSummary[] {
  const grouped = new Map<MealType, DietLogItem[]>()
  for (const log of logs) {
    const group = grouped.get(log.meal_type)
    if (group) {
      group.push(log)
    } else {
      grouped.set(log.meal_type, [log])
    }
  }

  return Array.from(grouped.entries()).map(([mealType, mealLogs]) => ({
    meal_type: mealType,
    meal_type_label: MEAL_TYPE_LABEL[mealType],
    total_calories: roundHalfUp(
      mealLogs.reduce((sum, log) => sum + log.logged_calories, 0),
      2,
    ),
    logs: mealLogs,
  }))
}

/** 比照後端 `calorie_target_from_snapshot`：用 `!= null` 判斷，`0` 是合法的目標熱量值 */
export function resolveCalorieTarget(
  snapshot: { targetCalories: number | null; tdee: number | null } | null,
): number | null {
  if (!snapshot) return null
  if (snapshot.targetCalories != null) return snapshot.targetCalories
  return snapshot.tdee
}

/** `get_daily_dashboard.py::execute` 的整合版本：串起單日紀錄、體態快照、營養素比例偏好 */
export function buildDailyDietDashboard(
  targetDate: string,
  dayLogs: DietLogItem[],
  bodyMetricSnapshot: { targetCalories: number | null; tdee: number | null } | null,
  macroRatioPreference: MacroRatioPreference | null,
): DailyDietDashboard {
  const calorieTarget = resolveCalorieTarget(bodyMetricSnapshot)

  return {
    target_date: targetDate,
    meal_groups: buildMealGroups(dayLogs),
    macro_ratio: buildMacroRatio(dayLogs),
    nutrition_target_comparison:
      calorieTarget != null
        ? buildNutritionTargetComparison(
            dayLogs,
            calorieTarget,
            macroRatioPreference ?? DEFAULT_MACRO_RATIO_PREFERENCE,
          )
        : null,
  }
}
