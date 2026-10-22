import { describe, expect, it } from 'vitest'
import { RANGE_DEFAULTS } from '../constants'
import type { FilterSelection, RangeInputs, RangeNutrient, RangeTolerance } from '../types'
import {
  buildPreferencePatch,
  filterSelectionFromPreference,
  pruneFilterSelection,
  resolveRangeDefaults,
  toleranceFor,
} from './preferences'

const emptyFilters: FilterSelection = {
  excludeAllergens: [],
  vendorIds: [],
  channels: [],
  excludeCategoryIds: [],
}

function makeInputs(overrides: Partial<RangeInputs> = {}): RangeInputs {
  return {
    calories: { mode: 'target', min: null, max: null },
    protein: { mode: 'target', min: null, max: null },
    fat: { mode: 'cap', min: null, max: null },
    carbohydrates: { mode: 'cap', min: null, max: null },
    ...overrides,
  }
}

function allTolerances(): Record<RangeNutrient, RangeTolerance> {
  return {
    calories: RANGE_DEFAULTS.calories.tolerance,
    protein: RANGE_DEFAULTS.protein.tolerance,
    fat: RANGE_DEFAULTS.fat.tolerance,
    carbohydrates: RANGE_DEFAULTS.carbohydrates.tolerance,
  }
}

const noRemaining = { calories: null, protein: null, fat: null, carbohydrates: null }

describe('resolveRangeDefaults', () => {
  it('沒有偏好時回傳內建預設', () => {
    expect(resolveRangeDefaults(null)).toEqual(RANGE_DEFAULTS)
  })

  it('偏好存在的營養素以偏好為準，其餘沿用內建預設', () => {
    const defaults = resolveRangeDefaults({
      calories: { mode: 'target', lower_tolerance_pct: 10, upper_tolerance_pct: 30 },
      protein: { mode: 'unlimited', lower_tolerance_g: null, upper_tolerance_g: null },
      fat: { mode: 'target', lower_tolerance_g: 3, upper_tolerance_g: 7 },
      carbohydrates: null,
    })
    expect(defaults.calories).toEqual({
      mode: 'target',
      tolerance: { unit: 'percent', below: 0.1, above: 0.3 },
    })
    expect(defaults.protein.mode).toBe('none')
    expect(defaults.fat).toEqual({
      mode: 'target',
      tolerance: { unit: 'absolute', below: 3, above: 7 },
    })
    expect(defaults.carbohydrates).toEqual(RANGE_DEFAULTS.carbohydrates)
  })

  it('max_only 對應「不超過」，只帶上容許值', () => {
    const defaults = resolveRangeDefaults({
      fat: { mode: 'max_only', lower_tolerance_g: null, upper_tolerance_g: 4 },
    })
    expect(defaults.fat).toEqual({
      mode: 'cap',
      tolerance: { unit: 'absolute', below: 0, above: 4 },
    })
  })

  it('達標缺容許值時退回內建容許值', () => {
    const defaults = resolveRangeDefaults({
      protein: { mode: 'target', lower_tolerance_g: null, upper_tolerance_g: null },
    })
    expect(defaults.protein.tolerance).toEqual(RANGE_DEFAULTS.protein.tolerance)
  })
})

describe('toleranceFor', () => {
  it('模式與偏好相同才用偏好容許值，否則用內建預設', () => {
    const defaults = resolveRangeDefaults({
      fat: { mode: 'target', lower_tolerance_g: 3, upper_tolerance_g: 7 },
    })
    expect(toleranceFor(defaults, 'fat', 'target')).toEqual({
      unit: 'absolute',
      below: 3,
      above: 7,
    })
    expect(toleranceFor(defaults, 'fat', 'cap')).toEqual(RANGE_DEFAULTS.fat.tolerance)
    expect(toleranceFor(defaults, 'calories', 'cap')).toEqual({
      unit: 'percent',
      below: 0,
      above: 0,
    })
  })
})

describe('filterSelectionFromPreference', () => {
  it('沒有偏好時為空選擇', () => {
    expect(filterSelectionFromPreference(null)).toEqual(emptyFilters)
  })

  it('帶入四個清單', () => {
    expect(
      filterSelectionFromPreference({
        exclude_allergens: ['milk'],
        exclude_category_ids: [3],
        vendor_ids: [1, 2],
        channels: ['convenience_store'],
      }),
    ).toEqual({
      excludeAllergens: ['milk'],
      excludeCategoryIds: [3],
      vendorIds: [1, 2],
      channels: ['convenience_store'],
    })
  })
})

describe('pruneFilterSelection', () => {
  it('移除選項清單已不存在的 id，選項清單為空時不動', () => {
    const selection: FilterSelection = {
      ...emptyFilters,
      vendorIds: [1, 99],
      excludeCategoryIds: [3, 98],
    }
    expect(pruneFilterSelection(selection, { vendorIds: [1, 2], categoryIds: [3] })).toEqual({
      ...emptyFilters,
      vendorIds: [1],
      excludeCategoryIds: [3],
    })
    expect(pruneFilterSelection(selection, { vendorIds: [], categoryIds: [] })).toEqual(selection)
  })
})

describe('buildPreferencePatch', () => {
  it('篩選清單一律送出（空陣列代表清空），且不含 min／max', () => {
    const patch = buildPreferencePatch({
      inputs: makeInputs({
        calories: { mode: 'target', min: 400, max: 600 },
      }),
      filters: { ...emptyFilters, excludeAllergens: ['milk'] },
      remaining: noRemaining,
      edited: new Set(),
      tolerances: allTolerances(),
    })
    expect(patch.exclude_allergens).toEqual(['milk'])
    expect(patch.vendor_ids).toEqual([])
    expect(patch.channels).toEqual([])
    expect(patch.exclude_category_ids).toEqual([])
    expect(JSON.stringify(patch)).not.toContain('"min"')
    expect(JSON.stringify(patch)).not.toContain('"max"')
  })

  it('未手改的營養素直接存目前生效的容許值', () => {
    const patch = buildPreferencePatch({
      inputs: makeInputs(),
      filters: emptyFilters,
      remaining: { calories: 500, protein: 40, fat: 30, carbohydrates: 100 },
      edited: new Set(),
      tolerances: allTolerances(),
    })
    expect(patch.calories).toEqual({
      mode: 'target',
      lower_tolerance_pct: 20,
      upper_tolerance_pct: 20,
    })
    expect(patch.protein).toEqual({
      mode: 'target',
      lower_tolerance_g: 5,
      upper_tolerance_g: 20,
    })
    expect(patch.fat).toEqual({ mode: 'max_only', upper_tolerance_g: 0 })
    expect(patch.carbohydrates).toEqual({ mode: 'max_only', upper_tolerance_g: 0 })
  })

  it('不限制只送 mode', () => {
    const patch = buildPreferencePatch({
      inputs: makeInputs({ protein: { mode: 'none', min: null, max: null } }),
      filters: emptyFilters,
      remaining: noRemaining,
      edited: new Set(),
      tolerances: allTolerances(),
    })
    expect(patch.protein).toEqual({ mode: 'unlimited' })
  })

  it('手改過 min／max 且有剩餘量時，由偏移量推回容許值', () => {
    const patch = buildPreferencePatch({
      inputs: makeInputs({
        calories: { mode: 'target', min: 400, max: 650 },
        fat: { mode: 'cap', min: null, max: 40 },
      }),
      filters: emptyFilters,
      remaining: { calories: 500, protein: null, fat: 30, carbohydrates: null },
      edited: new Set<RangeNutrient>(['calories', 'fat']),
      tolerances: allTolerances(),
    })
    expect(patch.calories).toEqual({
      mode: 'target',
      lower_tolerance_pct: 20,
      upper_tolerance_pct: 30,
    })
    expect(patch.fat).toEqual({ mode: 'max_only', upper_tolerance_g: 10 })
  })

  it('手改過但沒有剩餘量（或已達標）時，退回目前生效的容許值', () => {
    const patch = buildPreferencePatch({
      inputs: makeInputs({ protein: { mode: 'target', min: 10, max: 90 } }),
      filters: emptyFilters,
      remaining: { calories: null, protein: 0, fat: null, carbohydrates: null },
      edited: new Set<RangeNutrient>(['protein']),
      tolerances: allTolerances(),
    })
    expect(patch.protein).toEqual({
      mode: 'target',
      lower_tolerance_g: 5,
      upper_tolerance_g: 20,
    })
  })

  it('推回的容許值夾在後端範圍內並取 1 位小數，且不為負', () => {
    const patch = buildPreferencePatch({
      inputs: makeInputs({
        calories: { mode: 'target', min: 0, max: 5000 },
        protein: { mode: 'target', min: 60, max: 1000 },
      }),
      filters: emptyFilters,
      remaining: { calories: 1000, protein: 30.14, fat: null, carbohydrates: null },
      edited: new Set<RangeNutrient>(['calories', 'protein']),
      tolerances: allTolerances(),
    })
    expect(patch.calories).toEqual({
      mode: 'target',
      lower_tolerance_pct: 100,
      upper_tolerance_pct: 100,
    })
    expect(patch.protein).toEqual({
      mode: 'target',
      lower_tolerance_g: 0,
      upper_tolerance_g: 500,
    })
  })
})
