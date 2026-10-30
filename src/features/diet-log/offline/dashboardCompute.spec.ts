import { describe, expect, it } from 'vitest'
import {
  buildDailyDietDashboard,
  buildMacroRatio,
  buildMealGroups,
  buildNutritionTargetComparison,
  recordToDietLogItem,
  resolveCalorieTarget,
  selectDayRecords,
} from './dashboardCompute'
import type { DietLogMirrorRecord } from './types'
import type { DietLogItem } from '../types'
import { localIdFromClientUuid } from '@/offline/storage/localId'

function mirrorRow(overrides: Partial<DietLogMirrorRecord> = {}): DietLogMirrorRecord {
  return {
    clientUuid: 'log-1',
    serverId: null,
    recordAt: '2026-07-25T04:00:00Z',
    mealType: 'breakfast',
    servingCount: 1,
    foodServerId: 3,
    foodClientUuid: null,
    snapshotFoodName: '雞胸肉',
    snapshotBrand: null,
    snapshotUnit: '份',
    loggedCalories: 165,
    loggedProtein: 31,
    loggedFat: 3.6,
    loggedCarbs: 0,
    loggedSodium: 74,
    syncStatus: 'pending_create',
    ...overrides,
  }
}

function item(overrides: Partial<DietLogItem> = {}): DietLogItem {
  return {
    id: 1,
    client_uuid: 'log-1',
    food_item_id: 3,
    record_at: '2026-07-25T04:00:00Z',
    meal_type: 'breakfast',
    meal_type_label: '早餐',
    serving_count: 1,
    snapshot_food_name: '雞胸肉',
    snapshot_brand: null,
    snapshot_unit: '份',
    logged_calories: 165,
    logged_protein: 31,
    logged_fat: 3.6,
    logged_carbs: 0,
    logged_sodium: 74,
    display_title: '雞胸肉 (x1)',
    updated_at: '',
    ...overrides,
  }
}

describe('recordToDietLogItem', () => {
  it('id 用 serverId，沒有時用 clientUuid 雜湊出的穩定合成負數 id', () => {
    expect(recordToDietLogItem(mirrorRow({ serverId: 42 })).id).toBe(42)
    const synced = recordToDietLogItem(mirrorRow({ serverId: null, clientUuid: 'log-x' }))
    expect(synced.id).toBe(localIdFromClientUuid('log-x'))
    expect(synced.id).toBeLessThan(0)
  })

  it('display_title 有品牌時前綴品牌，後綴份數', () => {
    expect(
      recordToDietLogItem(mirrorRow({ snapshotBrand: null, servingCount: 2 })).display_title,
    ).toBe('雞胸肉 (x2)')
    expect(
      recordToDietLogItem(mirrorRow({ snapshotBrand: '測試品牌', servingCount: 1 })).display_title,
    ).toBe('測試品牌 雞胸肉 (x1)')
  })

  it('meal_type_label 對照中文餐別名稱', () => {
    expect(recordToDietLogItem(mirrorRow({ mealType: 'snack' })).meal_type_label).toBe('點心')
  })
})

describe('selectDayRecords', () => {
  it('用台北曆日篩選，跨日邊界正確歸類（UTC 16:00 算台北隔天）', () => {
    const records = [
      mirrorRow({ clientUuid: 'a', recordAt: '2026-07-25T15:59:59Z' }),
      mirrorRow({ clientUuid: 'b', recordAt: '2026-07-25T16:00:00Z' }),
    ]
    expect(selectDayRecords(records, '2026-07-25').map((r) => r.clientUuid)).toEqual(['a'])
    expect(selectDayRecords(records, '2026-07-26').map((r) => r.clientUuid)).toEqual(['b'])
  })
})

describe('selectDayRecords（排序）', () => {
  it('同日紀錄依 recordAt 升冪排序，且不改動輸入陣列', () => {
    const records = [
      mirrorRow({ clientUuid: 'z', recordAt: '2026-07-25T10:00:00Z' }),
      mirrorRow({ clientUuid: 'a', recordAt: '2026-07-25T02:00:00Z' }),
      mirrorRow({ clientUuid: 'm', recordAt: '2026-07-25T05:00:00Z' }),
    ]
    expect(selectDayRecords(records, '2026-07-25').map((r) => r.clientUuid)).toEqual([
      'a',
      'm',
      'z',
    ])
    expect(records.map((r) => r.clientUuid)).toEqual(['z', 'a', 'm'])
  })
})

describe('selectDayRecords（待同步刪除）', () => {
  it('排除待同步刪除的紀錄，不顯示也不計入加總', () => {
    const records = [
      mirrorRow({ clientUuid: 'kept', recordAt: '2026-07-25T04:00:00Z' }),
      mirrorRow({
        clientUuid: 'deleted',
        recordAt: '2026-07-25T05:00:00Z',
        syncStatus: 'pending_delete',
      }),
    ]
    expect(selectDayRecords(records, '2026-07-25').map((r) => r.clientUuid)).toEqual(['kept'])
  })
})

describe('buildMacroRatio', () => {
  it('依熱量佔比計算三大營養素比例（蛋白質x4、脂肪x9、碳水x4）', () => {
    const logs = [item({ logged_protein: 30, logged_fat: 10, logged_carbs: 40 })]
    const ratio = buildMacroRatio(logs)
    // protein_cal=120, fat_cal=90, carbs_cal=160, total=370
    expect(ratio.protein_calories).toBe(120)
    expect(ratio.fat_calories).toBe(90)
    expect(ratio.carbs_calories).toBe(160)
    expect(ratio.protein_ratio).toBeCloseTo(32.4, 5)
    expect(ratio.fat_ratio).toBeCloseTo(24.3, 5)
    expect(ratio.carbs_ratio).toBeCloseTo(43.2, 5)
  })

  it('全部為 0 時比例全部為 0（避免除以 0）', () => {
    const ratio = buildMacroRatio([item({ logged_protein: 0, logged_fat: 0, logged_carbs: 0 })])
    expect(ratio).toEqual({
      protein_calories: 0,
      fat_calories: 0,
      carbs_calories: 0,
      protein_ratio: 0,
      fat_ratio: 0,
      carbs_ratio: 0,
    })
  })

  it('沒有任何紀錄時同樣視為全 0', () => {
    expect(buildMacroRatio([]).protein_ratio).toBe(0)
  })
})

describe('buildNutritionTargetComparison', () => {
  it('依比例反推各巨量營養素目標克數，remaining 為負代表超標', () => {
    const logs = [
      item({ logged_calories: 2200, logged_protein: 100, logged_fat: 80, logged_carbs: 200 }),
    ]
    const comparison = buildNutritionTargetComparison(logs, 2000, {
      proteinRatio: 20,
      fatRatio: 30,
      carbsRatio: 50,
    })

    expect(comparison.calories).toEqual({
      target: 2000,
      consumed: 2200,
      remaining: -200,
      is_excess: true,
    })
    // protein_target = 2000*20/100/4 = 100g
    expect(comparison.protein).toEqual({
      target: 100,
      consumed: 100,
      remaining: 0,
      is_excess: false,
    })
    // fat_target = 2000*30/100/9 ≈ 66.67g
    expect(comparison.fat.target).toBeCloseTo(66.67, 2)
    expect(comparison.fat.is_excess).toBe(true)
    // carbs_target = 2000*50/100/4 = 250g
    expect(comparison.carbs).toEqual({
      target: 250,
      consumed: 200,
      remaining: 50,
      is_excess: false,
    })
  })
})

describe('buildMealGroups', () => {
  it('依 meal_type 分組，total_calories 為組內加總', () => {
    const logs = [
      item({ meal_type: 'breakfast', logged_calories: 100 }),
      item({ meal_type: 'breakfast', logged_calories: 50 }),
      item({ meal_type: 'lunch', logged_calories: 300 }),
    ]
    const groups = buildMealGroups(logs)
    expect(groups).toHaveLength(2)
    const breakfast = groups.find((g) => g.meal_type === 'breakfast')
    expect(breakfast?.total_calories).toBe(150)
    expect(breakfast?.logs).toHaveLength(2)
    expect(groups.find((g) => g.meal_type === 'lunch')?.total_calories).toBe(300)
  })

  it('沒有紀錄時回傳空陣列', () => {
    expect(buildMealGroups([])).toEqual([])
  })
})

describe('resolveCalorieTarget', () => {
  it('target_calories 優先，tdee 次之，兩者皆無則 null', () => {
    expect(resolveCalorieTarget({ targetCalories: 2000, tdee: 2500 })).toBe(2000)
    expect(resolveCalorieTarget({ targetCalories: null, tdee: 2500 })).toBe(2500)
    expect(resolveCalorieTarget({ targetCalories: null, tdee: null })).toBeNull()
    expect(resolveCalorieTarget(null)).toBeNull()
  })

  it('target_calories 為 0 是合法值，不能被 falsy 判斷吃掉改用 tdee', () => {
    expect(resolveCalorieTarget({ targetCalories: 0, tdee: 2500 })).toBe(0)
  })
})

describe('buildDailyDietDashboard', () => {
  it('沒有體態快照時 nutrition_target_comparison 為 null', () => {
    const dashboard = buildDailyDietDashboard('2026-07-25', [item()], null, null)
    expect(dashboard.nutrition_target_comparison).toBeNull()
    expect(dashboard.target_date).toBe('2026-07-25')
  })

  it('沒有 profile snapshot 時 fallback 20/30/50', () => {
    const dashboard = buildDailyDietDashboard(
      '2026-07-25',
      [item({ logged_calories: 500, logged_protein: 20, logged_fat: 10, logged_carbs: 50 })],
      { targetCalories: 2000, tdee: null },
      null,
    )
    // protein_target = 2000*20/100/4 = 100g（fallback 比例）
    expect(dashboard.nutrition_target_comparison?.protein.target).toBe(100)
  })

  it('有 profile snapshot 時使用使用者自訂比例', () => {
    const dashboard = buildDailyDietDashboard(
      '2026-07-25',
      [item({ logged_calories: 500 })],
      { targetCalories: 2000, tdee: null },
      { proteinRatio: 40, fatRatio: 30, carbsRatio: 30 },
    )
    // protein_target = 2000*40/100/4 = 200g
    expect(dashboard.nutrition_target_comparison?.protein.target).toBe(200)
  })
})
