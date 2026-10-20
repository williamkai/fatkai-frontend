import { RANGE_DEFAULTS } from '../constants'
import type {
  FilterSelection,
  FoodRecommendationPreferences,
  FoodRecommendationPreferencesPatch,
  RangeDefaults,
  RangeInputs,
  RangeMode,
  RangeNutrient,
  RangeTolerance,
  RemainingAmounts,
} from '../types'

type PreferenceMode = 'target' | 'max_only' | 'unlimited'
type StoredPreferences = Partial<FoodRecommendationPreferences>

const NUTRIENTS: RangeNutrient[] = ['calories', 'protein', 'fat', 'carbohydrates']

/** 後端容許值上限：熱量 100（%）、其餘 500（g） */
const MAX_TOLERANCE: Record<RangeNutrient, number> = {
  calories: 100,
  protein: 500,
  fat: 500,
  carbohydrates: 500,
}

const MODE_FROM_PREFERENCE: Record<PreferenceMode, RangeMode> = {
  target: 'target',
  max_only: 'cap',
  unlimited: 'none',
}

const MODE_TO_PREFERENCE: Record<RangeMode, PreferenceMode> = {
  target: 'target',
  cap: 'max_only',
  none: 'unlimited',
}

interface StoredTolerance {
  mode: PreferenceMode
  lower: number | string | null | undefined
  upper: number | string | null | undefined
}

function storedTolerance(
  prefs: StoredPreferences,
  nutrient: RangeNutrient,
): StoredTolerance | null {
  if (nutrient === 'calories') {
    const stored = prefs.calories
    if (!stored) return null
    return {
      mode: stored.mode,
      lower: stored.lower_tolerance_pct,
      upper: stored.upper_tolerance_pct,
    }
  }
  const stored = prefs[nutrient]
  if (!stored) return null
  return { mode: stored.mode, lower: stored.lower_tolerance_g, upper: stored.upper_tolerance_g }
}

function toNumber(value: number | string | null | undefined, fallback: number): number {
  if (value === null || value === undefined) return fallback
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : fallback
}

/** 有儲存的偏好時以偏好為準；沒有（或該營養素沒存）的部分沿用內建預設 */
export function resolveRangeDefaults(prefs: StoredPreferences | null | undefined): RangeDefaults {
  const defaults = {} as RangeDefaults
  for (const nutrient of NUTRIENTS) {
    const builtIn = RANGE_DEFAULTS[nutrient]
    const stored = prefs ? storedTolerance(prefs, nutrient) : null
    if (!stored) {
      defaults[nutrient] = builtIn
      continue
    }
    const mode = MODE_FROM_PREFERENCE[stored.mode]
    const unit = builtIn.tolerance.unit
    const scale = unit === 'percent' ? 100 : 1
    const below = toNumber(stored.lower, builtIn.tolerance.below * scale) / scale
    const above = toNumber(stored.upper, builtIn.tolerance.above * scale) / scale
    defaults[nutrient] =
      mode === 'target'
        ? { mode, tolerance: { unit, below, above } }
        : mode === 'cap'
          ? { mode, tolerance: { unit, below: 0, above } }
          : { mode, tolerance: builtIn.tolerance }
  }
  return defaults
}

/** 切換 Range Mode 時的容許值：與偏好同模式才沿用偏好，否則回內建預設 */
export function toleranceFor(
  defaults: RangeDefaults,
  nutrient: RangeNutrient,
  mode: RangeMode,
): RangeTolerance {
  if (defaults[nutrient].mode === mode) return defaults[nutrient].tolerance
  const builtIn = RANGE_DEFAULTS[nutrient]
  // 「不超過」沒有內建的上限容許值：從達標切過來時不能沿用達標的 +20%
  if (mode === 'cap' && builtIn.mode !== 'cap') return { ...builtIn.tolerance, below: 0, above: 0 }
  return builtIn.tolerance
}

export function filterSelectionFromPreference(
  prefs: StoredPreferences | null | undefined,
): FilterSelection {
  return {
    excludeAllergens: [...(prefs?.exclude_allergens ?? [])],
    vendorIds: [...(prefs?.vendor_ids ?? [])],
    channels: [...(prefs?.channels ?? [])],
    excludeCategoryIds: [...(prefs?.exclude_category_ids ?? [])],
  }
}

/** 移除選項資料已不存在的 Vendor／Category；選項清單為空（尚未載入或載入失敗）時不動 */
export function pruneFilterSelection(
  selection: FilterSelection,
  known: { vendorIds: number[]; categoryIds: number[] },
): FilterSelection {
  return {
    ...selection,
    vendorIds:
      known.vendorIds.length > 0
        ? selection.vendorIds.filter((id) => known.vendorIds.includes(id))
        : selection.vendorIds,
    excludeCategoryIds:
      known.categoryIds.length > 0
        ? selection.excludeCategoryIds.filter((id) => known.categoryIds.includes(id))
        : selection.excludeCategoryIds,
  }
}

const roundOneDecimal = (value: number): number => Math.round(value * 10) / 10

function clampTolerance(nutrient: RangeNutrient, value: number): number {
  return roundOneDecimal(Math.min(Math.max(value, 0), MAX_TOLERANCE[nutrient]))
}

/** 容許值換成後端單位：熱量為 %，其餘為 g */
function toStoredUnit(nutrient: RangeNutrient, tolerance: RangeTolerance, bound: number): number {
  return clampTolerance(nutrient, tolerance.unit === 'percent' ? bound * 100 : bound)
}

export interface PreferencePatchSource {
  inputs: RangeInputs
  filters: FilterSelection
  remaining: RemainingAmounts
  /** 使用者手改過 min／max 的營養素：有剩餘量時由偏移量推回容許值 */
  edited: ReadonlySet<RangeNutrient>
  /** 各營養素目前模式下生效的容許值 */
  tolerances: Record<RangeNutrient, RangeTolerance>
}

/**
 * 組出 `preferences.food_recommendation`：只存模式與容許值、不存絕對的 min／max。
 * 營養素以整組替換，清單一律送出（空陣列代表清空）。
 */
export function buildPreferencePatch(
  source: PreferencePatchSource,
): FoodRecommendationPreferencesPatch {
  const patch: FoodRecommendationPreferencesPatch = {
    exclude_allergens: source.filters.excludeAllergens,
    exclude_category_ids: source.filters.excludeCategoryIds,
    vendor_ids: source.filters.vendorIds,
    channels: source.filters.channels,
  }

  for (const nutrient of NUTRIENTS) {
    const { mode, min, max } = source.inputs[nutrient]
    const tolerance = source.tolerances[nutrient]
    const remaining = source.remaining[nutrient]
    const derive = source.edited.has(nutrient) && remaining !== null && remaining > 0

    const lowerOffset = derive && min !== null ? remaining - min : tolerance.below
    const upperOffset = derive && max !== null ? max - remaining : tolerance.above
    // 百分比容許值以剩餘量為基準；推回時 offset 是絕對量，未推回時已是比例
    const lower =
      derive && min !== null && tolerance.unit === 'percent' ? lowerOffset / remaining : lowerOffset
    const upper =
      derive && max !== null && tolerance.unit === 'percent' ? upperOffset / remaining : upperOffset

    const storedMode = MODE_TO_PREFERENCE[mode]
    const lowerStored = toStoredUnit(nutrient, tolerance, lower)
    const upperStored = toStoredUnit(nutrient, tolerance, upper)

    if (nutrient === 'calories') {
      patch.calories =
        mode === 'target'
          ? { mode: storedMode, lower_tolerance_pct: lowerStored, upper_tolerance_pct: upperStored }
          : mode === 'cap'
            ? { mode: storedMode, upper_tolerance_pct: upperStored }
            : { mode: storedMode }
    } else {
      patch[nutrient] =
        mode === 'target'
          ? { mode: storedMode, lower_tolerance_g: lowerStored, upper_tolerance_g: upperStored }
          : mode === 'cap'
            ? { mode: storedMode, upper_tolerance_g: upperStored }
            : { mode: storedMode }
    }
  }

  return patch
}
