/**
 * LO-VERIFY：體態／飲食／健身在 PWA standalone 關閉同步開關（local_only_by_choice）時的 Local-Only 行為。
 *
 * 整合式測試：真實 Pinia syncSettings store、真實 fake-indexeddb、真實 composable／pushQueue／
 * syncOrchestrator 與各 feature 的 registerSync，只 mock 網路邊界（各 feature 的 API 物件與 checkpoint API）。
 * 固定四件事：
 * (1) 關閉同步時建立／修改／刪除只寫本機草稿，背景同步不會對該模組呼叫任何 API；
 * (2) 重新開啟同步後，既有 pending_create／update／delete 草稿由下一次 checkAndSyncAllModules 推送
 *     （體態／飲食／健身沒有財務那種 backfill，切換開關本身不會立即觸發同步）；
 * (3) 引用本機自訂食物／動作的紀錄在 Local-Only 下不上傳；自訂目錄項目依 ADR-0003 屬公開 Wiki 項目，
 *     目錄庫（FOOD_LIB／EXERCISE_LIB）預設開啟、仍會被背景同步推送——此為「目前行為」，測試固定它。
 */
import 'fake-indexeddb/auto'

import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { defineComponent, h } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { SystemModuleCode } from '@/core/types'
import { offlineDb } from '@/offline/storage/db'
import { localIdFromClientUuid } from '@/offline/storage/localId'
import { checkAndSyncAllModules } from '@/offline/sync/syncOrchestrator'
import type { BodyMetricMirrorRecord } from '@/features/body-metric/offline/types'
import type { DietLogMirrorRecord } from '@/features/diet-log/offline/types'
import type { WorkoutSessionMirrorRecord } from '@/features/workout-log/offline/types'
import type { FoodCatalogMirrorRecord } from '@/features/food-library/offline/types'
import type { ExerciseCatalogMirrorRecord } from '@/features/exercise-library/offline/types'
import { useSyncSettingsStore } from '@/stores/syncSettings'

// 各 feature 的 offline/registerSync.ts 是 side-effect import（正式環境由 routes.ts 觸發）
import '@/features/body-metric/offline/registerSync'
import '@/features/diet-log/offline/registerSync'
import '@/features/workout-log/offline/registerSync'
import '@/features/food-library/offline/registerSync'
import '@/features/exercise-library/offline/registerSync'

import {
  useBodyMetricPage,
  type UseBodyMetricPageReturn,
} from '@/features/body-metric/composables/useBodyMetricPage'
import { useDietLog, type UseDietLogReturn } from '@/features/diet-log/composables/useDietLog'
import {
  useWorkoutLog,
  type UseWorkoutLogReturn,
} from '@/features/workout-log/composables/useWorkoutLog'

const EMPTY_PAGE = { result: true, data: { items: [], total: 0 } }

const mocks = vi.hoisted(() => ({
  getStatus: vi.fn(),
  bodyMetric: {
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    list: vi.fn(),
    get_latest: vi.fn(),
    sync: vi.fn(),
  },
  dietLog: {
    create: vi.fn(),
    createBatch: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    getDashboard: vi.fn(),
    sync: vi.fn(),
  },
  workoutLog: {
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
    list: vi.fn(),
    sync: vi.fn(),
  },
  foodItem: { create: vi.fn(), update: vi.fn(), sync: vi.fn() },
  exercise: { create: vi.fn(), update: vi.fn(), sync: vi.fn() },
  refreshFoodReference: vi.fn(),
}))

vi.mock('@/core/device/useIsPwaStandalone', async () => {
  const { ref: vueRef } = await import('vue')
  return {
    useIsPwaStandalone: () => ({ isPwaStandalone: vueRef(true) }),
    isPwaStandaloneNow: () => true,
  }
})

vi.mock('@/stores/auth', () => ({
  useAuthStore: () => ({
    isLoggedIn: true,
    hasModule: () => true,
    user: { user_uuid: 'u-1' },
  }),
}))

vi.mock('@/offline/sync/syncStatusApi', () => ({
  syncStatusAPI: { getStatus: mocks.getStatus },
}))

vi.mock('@/features/body-metric/api', () => ({ bodyMetricAPI: mocks.bodyMetric }))
vi.mock('@/features/diet-log/api', () => ({ dietLogAPI: mocks.dietLog }))
vi.mock('@/features/workout-log/api', () => ({ workoutLogAPI: mocks.workoutLog }))
vi.mock('@/features/food-library/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/features/food-library/api')>()),
  foodItemAPI: mocks.foodItem,
}))
vi.mock('@/features/exercise-library/api', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/features/exercise-library/api')>()),
  exerciseAPI: mocks.exercise,
}))
vi.mock('@/features/food-library/offline/referenceData', async (importOriginal) => ({
  ...(await importOriginal<typeof import('@/features/food-library/offline/referenceData')>()),
  refreshReferenceMirror: mocks.refreshFoodReference,
}))

vi.mock('@/core/ui/confirmDelete', () => ({
  confirmAndDelete: async (
    run: () => Promise<boolean | void>,
    options: { afterSuccess?: () => void | Promise<void> },
  ): Promise<boolean> => {
    const outcome = await run()
    if (outcome === false) return false
    await options.afterSuccess?.()
    return true
  },
}))
vi.mock('@/core/ui/appErrorFeedback', () => ({ showComposableApiErrorToast: vi.fn() }))
vi.mock('element-plus', () => ({
  ElMessage: { error: vi.fn(), success: vi.fn(), warning: vi.fn() },
  ElMessageBox: { confirm: vi.fn() },
}))
vi.mock('@/core/utils/date', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/core/utils/date')>()
  return { ...actual, todayTpeYmd: (): string => '2026-07-25' }
})

const MODULE_LIST = [
  SystemModuleCode.BODY_METRIC,
  SystemModuleCode.DIET_LOG,
  SystemModuleCode.WORKOUT_LOG,
  SystemModuleCode.FOOD_LIB,
  SystemModuleCode.EXERCISE_LIB,
]

/** 三個「個人資料」模組（本測試主角）涉及的所有 API 方法 */
function personalApiCalls(): Array<[string, ReturnType<typeof vi.fn>]> {
  return [
    ...Object.entries(mocks.bodyMetric).map(([k, fn]): [string, ReturnType<typeof vi.fn>] => [
      `bodyMetric.${k}`,
      fn,
    ]),
    ...Object.entries(mocks.dietLog).map(([k, fn]): [string, ReturnType<typeof vi.fn>] => [
      `dietLog.${k}`,
      fn,
    ]),
    ...Object.entries(mocks.workoutLog).map(([k, fn]): [string, ReturnType<typeof vi.fn>] => [
      `workoutLog.${k}`,
      fn,
    ]),
  ]
}

function expectNoPersonalApiCalled(): void {
  const called = personalApiCalls()
    .filter(([, fn]) => fn.mock.calls.length > 0)
    .map(([name]) => name)
  expect(called).toEqual([])
}

function mountComposable<T>(factory: () => T): { state: T; unmount: () => void } {
  let captured: T | null = null
  const wrapper = mount(
    defineComponent({
      setup() {
        captured = factory()
        return () => h('div')
      },
    }),
  )
  if (captured === null) throw new Error('composable was not created')
  return { state: captured, unmount: () => wrapper.unmount() }
}

function setSync(enabled: boolean): void {
  const store = useSyncSettingsStore()
  store.setSyncEnabled(SystemModuleCode.BODY_METRIC, enabled)
  store.setSyncEnabled(SystemModuleCode.DIET_LOG, enabled)
  store.setSyncEnabled(SystemModuleCode.WORKOUT_LOG, enabled)
}

function bodyRow(overrides: Partial<BodyMetricMirrorRecord> = {}): BodyMetricMirrorRecord {
  return {
    clientUuid: 'bm-synced',
    serverId: 11,
    recordDate: '2026-07-20',
    weight: 70,
    height: 175,
    bodyFat: null,
    activityLevel: 'light',
    bmr: 1600,
    tdee: 2200,
    targetCalories: 2000,
    goalType: 'maintain',
    calorieOffset: 0,
    syncStatus: 'synced',
    ...overrides,
  }
}

function dietRow(overrides: Partial<DietLogMirrorRecord> = {}): DietLogMirrorRecord {
  return {
    clientUuid: 'dl-synced',
    serverId: 21,
    syncStatus: 'synced',
    recordAt: '2026-07-25T04:00:00Z',
    mealType: 'lunch',
    servingCount: 1,
    foodServerId: 3,
    foodClientUuid: null,
    snapshotFoodName: '雞胸肉',
    snapshotBrand: null,
    snapshotUnit: 'g',
    loggedCalories: 165,
    loggedProtein: 31,
    loggedFat: 3.6,
    loggedCarbs: 0,
    loggedSodium: 74,
    ...overrides,
  }
}

function workoutRow(
  overrides: Partial<WorkoutSessionMirrorRecord> = {},
): WorkoutSessionMirrorRecord {
  return {
    clientUuid: 'ws-synced',
    serverId: 31,
    syncStatus: 'synced',
    title: '推日',
    note: null,
    startTime: '2026-07-25T01:00:00Z',
    endTime: null,
    sets: [
      {
        exerciseServerId: 7,
        exerciseClientUuid: null,
        exerciseName: '臥推',
        exercisePart: 'chest',
        weight: 60,
        reps: 8,
        rpe: null,
        restSeconds: null,
      },
    ],
    ...overrides,
  }
}

function foodRow(overrides: Partial<FoodCatalogMirrorRecord> = {}): FoodCatalogMirrorRecord {
  return {
    clientUuid: 'food-public',
    serverId: 3,
    name: '雞胸肉',
    brand: null,
    description: null,
    servingAmount: 100,
    servingUnit: 'g',
    totalServings: 1,
    calories: 165,
    protein: 31,
    fat: 3.6,
    carbohydrates: 0,
    saturatedFat: null,
    transFat: null,
    sugar: null,
    fiber: null,
    sodium: 74,
    vendors: [],
    categoryId: null,
    categoryName: null,
    caffeine: null,
    allergens: null,
    isPublic: true,
    creatorId: null,
    parentId: null,
    imageUrl: null,
    syncStatus: 'synced',
    updatedAt: '2026-01-01T00:00:00Z',
    ...overrides,
  }
}

function exerciseRow(
  overrides: Partial<ExerciseCatalogMirrorRecord> = {},
): ExerciseCatalogMirrorRecord {
  return {
    clientUuid: 'ex-public',
    serverId: 7,
    name: '臥推',
    part: 'chest',
    exerciseType: null,
    description: null,
    isPublic: true,
    creatorId: null,
    parentId: null,
    imageUrl: null,
    syncStatus: 'synced',
    updatedAt: '2026-01-01T00:00:00Z',
    ...overrides,
  }
}

/** checkpoint：所有模組伺服器端都沒有資料（latest_updated_at: null），純粹觀察推送行為 */
function useEmptyCheckpoint(): void {
  mocks.getStatus.mockResolvedValue({
    result: true,
    data: { modules: MODULE_LIST.map((module) => ({ module, latest_updated_at: null })) },
  })
}

describe('LO-VERIFY：體態／飲食／健身 Local-Only（PWA standalone、關閉同步）', () => {
  beforeEach(async () => {
    vi.resetAllMocks()
    setActivePinia(createPinia())
    // 預設值：體態／飲食／健身 = 關閉，FOOD_LIB／EXERCISE_LIB = 開啟（見 stores/syncSettings.ts）
    await Promise.all([
      offlineDb.bodyMetricMirror.clear(),
      offlineDb.dietLogMirror.clear(),
      offlineDb.workoutSessionMirror.clear(),
      offlineDb.foodCatalogMirror.clear(),
      offlineDb.exerciseCatalogMirror.clear(),
      offlineDb.syncMeta.clear(),
      offlineDb.profileSnapshot.clear(),
    ])
    useEmptyCheckpoint()
    for (const api of [
      mocks.bodyMetric,
      mocks.dietLog,
      mocks.workoutLog,
      mocks.foodItem,
      mocks.exercise,
    ]) {
      api.sync.mockResolvedValue(EMPTY_PAGE)
    }
    mocks.refreshFoodReference.mockResolvedValue(undefined)
  })

  it('前提：三個個人資料模組預設關閉，目錄庫預設開啟', () => {
    const store = useSyncSettingsStore()
    expect(store.isSyncEnabled(SystemModuleCode.BODY_METRIC)).toBe(false)
    expect(store.isSyncEnabled(SystemModuleCode.DIET_LOG)).toBe(false)
    expect(store.isSyncEnabled(SystemModuleCode.WORKOUT_LOG)).toBe(false)
    expect(store.isSyncEnabled(SystemModuleCode.FOOD_LIB)).toBe(true)
    expect(store.isSyncEnabled(SystemModuleCode.EXERCISE_LIB)).toBe(true)
  })

  describe('(1) 關閉同步：建立／修改／刪除只寫本機草稿', () => {
    it('體態：新增、編輯已同步列、刪除已同步列都只寫本機，不呼叫任何 bodyMetricAPI', async () => {
      await offlineDb.bodyMetricMirror.put(bodyRow())
      const { state, unmount } = mountComposable<UseBodyMetricPageReturn>(() => useBodyMetricPage())
      await flushPromises()
      state.handleChartRangeChange({ start: '2026-07-01', end: '2026-07-31' })
      await flushPromises()

      // 新增
      state.openDialog()
      await state.handleSubmit({
        record_date: '2026-07-25',
        weight: 71,
        height: 175,
        activity_level: 'light',
      })
      // 編輯已同步列
      const synced = state.sortedChartItems.value.find((e) => e.clientUuid === 'bm-synced')
      expect(synced).toBeDefined()
      state.openDialog(synced)
      await state.handleSubmit({ weight: 69.5, height: 175, activity_level: 'light' })
      // 刪除已同步列
      await state.handleDelete(synced!)
      await flushPromises()

      const rows = await offlineDb.bodyMetricMirror.toArray()
      expect(rows.find((r) => r.syncStatus === 'pending_create')?.weight).toBe(71)
      // 同一列先編輯（pending_update）再刪除（pending_delete），最終是 pending_delete 且保留 serverId
      const edited = rows.find((r) => r.clientUuid === 'bm-synced')
      expect(edited?.syncStatus).toBe('pending_delete')
      expect(edited?.serverId).toBe(11)
      expectNoPersonalApiCalled()
      unmount()
    })

    it('飲食：新增、改份數、刪除都只寫本機，不呼叫任何 dietLogAPI（含 dashboard 讀取）', async () => {
      await offlineDb.foodCatalogMirror.put(foodRow())
      await offlineDb.dietLogMirror.put(dietRow())
      const { state, unmount } = mountComposable<UseDietLogReturn>(() => useDietLog())
      await flushPromises()

      const ok = await state.createBatchLog({
        items: [
          {
            food_item_id: 3,
            serving_count: 2,
            meal_type: 'dinner',
            record_at: '2026-07-25T10:00:00Z',
          },
        ],
      })
      expect(ok).toBe(true)
      await state.updateLog(21, { serving_count: 3 })
      await flushPromises()

      const afterUpdate = await offlineDb.dietLogMirror.toArray()
      expect(afterUpdate.find((r) => r.clientUuid === 'dl-synced')?.syncStatus).toBe(
        'pending_update',
      )
      expect(afterUpdate.filter((r) => r.syncStatus === 'pending_create')).toHaveLength(1)

      await state.deleteLog(21)
      await flushPromises()
      const afterDelete = await offlineDb.dietLogMirror.get('dl-synced')
      expect(afterDelete?.syncStatus).toBe('pending_delete')
      expectNoPersonalApiCalled()
      unmount()
    })

    it('健身：新增、改標題、刪除都只寫本機，不呼叫任何 workoutLogAPI（含列表讀取）', async () => {
      await offlineDb.exerciseCatalogMirror.put(exerciseRow())
      await offlineDb.workoutSessionMirror.put(workoutRow())
      const { state, unmount } = mountComposable<UseWorkoutLogReturn>(() => useWorkoutLog())
      await flushPromises()

      const created = await state.createLog({
        title: '拉日',
        start_time: '2026-07-25T08:00:00Z',
        sets: [{ exercise_id: 7, weight: 40, reps: 10 }],
      })
      expect(created).toBe(true)
      await state.updateLog(31, { title: '推日 v2' }, 'ws-synced')
      await flushPromises()
      expect((await offlineDb.workoutSessionMirror.get('ws-synced'))?.syncStatus).toBe(
        'pending_update',
      )

      await state.deleteLog(31, 'ws-synced')
      await flushPromises()
      expect((await offlineDb.workoutSessionMirror.get('ws-synced'))?.syncStatus).toBe(
        'pending_delete',
      )
      const drafts = await offlineDb.workoutSessionMirror.toArray()
      expect(drafts.filter((r) => r.syncStatus === 'pending_create')).toHaveLength(1)
      expectNoPersonalApiCalled()
      unmount()
    })

    it('背景同步（checkAndSyncAllModules）：三個模組有各種待送出草稿，仍不呼叫任何建立／更新／刪除／同步 API', async () => {
      await offlineDb.bodyMetricMirror.bulkPut([
        bodyRow({ clientUuid: 'bm-c', serverId: null, syncStatus: 'pending_create' }),
        bodyRow({ clientUuid: 'bm-u', serverId: 12, syncStatus: 'pending_update' }),
        bodyRow({ clientUuid: 'bm-d', serverId: 13, syncStatus: 'pending_delete' }),
      ])
      await offlineDb.dietLogMirror.bulkPut([
        dietRow({ clientUuid: 'dl-c', serverId: null, syncStatus: 'pending_create' }),
        dietRow({ clientUuid: 'dl-u', serverId: 22, syncStatus: 'pending_update' }),
        dietRow({ clientUuid: 'dl-d', serverId: 23, syncStatus: 'pending_delete' }),
      ])
      await offlineDb.workoutSessionMirror.bulkPut([
        workoutRow({ clientUuid: 'ws-c', serverId: null, syncStatus: 'pending_create' }),
        workoutRow({ clientUuid: 'ws-u', serverId: 32, syncStatus: 'pending_update' }),
        workoutRow({ clientUuid: 'ws-d', serverId: 33, syncStatus: 'pending_delete' }),
      ])
      // 伺服器端有更新也不能拉（pull 同樣不可發生）
      mocks.getStatus.mockResolvedValue({
        result: true,
        data: {
          modules: MODULE_LIST.map((module) => ({
            module,
            latest_updated_at: '2030-01-01T00:00:00Z',
          })),
        },
      })

      await checkAndSyncAllModules()

      expectNoPersonalApiCalled()
      const statuses = (await offlineDb.bodyMetricMirror.toArray()).map((r) => r.syncStatus).sort()
      expect(statuses).toEqual(['pending_create', 'pending_delete', 'pending_update'])
    })
  })

  describe('(2) 重新開啟同步：本機草稿由下一次 checkAndSyncAllModules 推送', () => {
    async function seedAllDrafts(): Promise<void> {
      await offlineDb.bodyMetricMirror.bulkPut([
        bodyRow({ clientUuid: 'bm-c', serverId: null, syncStatus: 'pending_create' }),
        bodyRow({ clientUuid: 'bm-u', serverId: 12, syncStatus: 'pending_update' }),
        bodyRow({ clientUuid: 'bm-d', serverId: 13, syncStatus: 'pending_delete' }),
      ])
      await offlineDb.dietLogMirror.bulkPut([
        dietRow({ clientUuid: 'dl-c', serverId: null, syncStatus: 'pending_create' }),
        dietRow({ clientUuid: 'dl-u', serverId: 22, syncStatus: 'pending_update' }),
        dietRow({ clientUuid: 'dl-d', serverId: 23, syncStatus: 'pending_delete' }),
      ])
      await offlineDb.workoutSessionMirror.bulkPut([
        workoutRow({ clientUuid: 'ws-c', serverId: null, syncStatus: 'pending_create' }),
        workoutRow({ clientUuid: 'ws-u', serverId: 32, syncStatus: 'pending_update' }),
        workoutRow({ clientUuid: 'ws-d', serverId: 33, syncStatus: 'pending_delete' }),
      ])
    }

    function mockPushSuccess(): void {
      mocks.bodyMetric.create.mockImplementation(async (d: { client_uuid: string }) => ({
        result: true,
        data: { ...bodyApiItem(101), client_uuid: d.client_uuid },
      }))
      mocks.bodyMetric.update.mockResolvedValue({ result: true, data: bodyApiItem(12) })
      mocks.bodyMetric.delete.mockResolvedValue({ result: true })
      mocks.dietLog.create.mockResolvedValue({ result: true, data: dietApiItem(201) })
      mocks.dietLog.update.mockResolvedValue({ result: true, data: dietApiItem(22) })
      mocks.dietLog.delete.mockResolvedValue({ result: true })
      mocks.workoutLog.create.mockResolvedValue({ result: true, data: workoutApiItem(301) })
      mocks.workoutLog.update.mockResolvedValue({ result: true, data: workoutApiItem(32) })
      mocks.workoutLog.delete.mockResolvedValue({ result: true })
    }

    it('切換開關本身不會立即觸發任何同步（沒有類似財務 backfill 的 UI 觸發）；下一次 checkAndSyncAllModules 才推送全部草稿', async () => {
      await seedAllDrafts()
      mockPushSuccess()

      // 使用者在設定頁打開開關：store 只寫旗標，不呼叫任何 API
      setSync(true)
      await flushPromises()
      expectNoPersonalApiCalled()
      expect(mocks.getStatus).not.toHaveBeenCalled()

      // 下一次背景同步（App 啟動／連線恢復／回前景／手動立即同步）才會處理
      await checkAndSyncAllModules()

      expect(mocks.bodyMetric.create).toHaveBeenCalledTimes(1)
      expect(mocks.bodyMetric.update).toHaveBeenCalledWith(12, expect.anything())
      expect(mocks.bodyMetric.delete).toHaveBeenCalledWith(13)
      expect(mocks.dietLog.create).toHaveBeenCalledTimes(1)
      expect(mocks.dietLog.update).toHaveBeenCalledWith(22, expect.anything())
      expect(mocks.dietLog.delete).toHaveBeenCalledWith(23)
      expect(mocks.workoutLog.create).toHaveBeenCalledTimes(1)
      expect(mocks.workoutLog.update).toHaveBeenCalledWith(32, expect.anything())
      expect(mocks.workoutLog.delete).toHaveBeenCalledWith(33)

      // 推送成功：create/update 原地標成 synced，delete 整列移除
      const body = await offlineDb.bodyMetricMirror.toArray()
      expect(body.every((r) => r.syncStatus === 'synced')).toBe(true)
      expect(body.find((r) => r.clientUuid === 'bm-d')).toBeUndefined()
      const diet = await offlineDb.dietLogMirror.toArray()
      expect(diet.find((r) => r.clientUuid === 'dl-d')).toBeUndefined()
      expect(diet.find((r) => r.clientUuid === 'dl-c')?.serverId).toBe(201)
      const workout = await offlineDb.workoutSessionMirror.toArray()
      expect(workout.find((r) => r.clientUuid === 'ws-d')).toBeUndefined()
      expect(workout.find((r) => r.clientUuid === 'ws-c')?.serverId).toBe(301)
    })

    it('只開啟其中一個模組：只推送該模組，其餘維持 Local-Only', async () => {
      await seedAllDrafts()
      mockPushSuccess()
      useSyncSettingsStore().setSyncEnabled(SystemModuleCode.DIET_LOG, true)

      await checkAndSyncAllModules()

      expect(mocks.dietLog.create).toHaveBeenCalledTimes(1)
      expect(mocks.bodyMetric.create).not.toHaveBeenCalled()
      expect(mocks.bodyMetric.update).not.toHaveBeenCalled()
      expect(mocks.bodyMetric.delete).not.toHaveBeenCalled()
      expect(mocks.workoutLog.create).not.toHaveBeenCalled()
      expect(mocks.workoutLog.update).not.toHaveBeenCalled()
      expect(mocks.workoutLog.delete).not.toHaveBeenCalled()
    })

    it('關閉期間在頁面上做的修改，重新開啟後也被同一個佇列送出（端到端：頁面寫草稿 → 開啟 → 同步）', async () => {
      await offlineDb.bodyMetricMirror.put(bodyRow())
      const { state, unmount } = mountComposable<UseBodyMetricPageReturn>(() => useBodyMetricPage())
      await flushPromises()
      state.handleChartRangeChange({ start: '2026-07-01', end: '2026-07-31' })
      await flushPromises()
      state.openDialog()
      await state.handleSubmit({
        record_date: '2026-07-24',
        weight: 68,
        height: 175,
        activity_level: 'light',
      })
      unmount()
      expectNoPersonalApiCalled()

      mockPushSuccess()
      setSync(true)
      await checkAndSyncAllModules()

      expect(mocks.bodyMetric.create).toHaveBeenCalledWith(
        expect.objectContaining({ record_date: '2026-07-24', weight: 68 }),
      )
    })
  })

  describe('(3) 引用本機自訂食物／動作的紀錄', () => {
    it('飲食：引用本機自訂食物（foodClientUuid）的紀錄在 Local-Only 下不上傳；自訂食物本身因 FOOD_LIB 預設開啟仍被推送（目前行為，ADR-0003）', async () => {
      const customFood = foodRow({
        clientUuid: 'food-custom',
        serverId: null,
        name: '自家便當',
        isPublic: false,
        syncStatus: 'pending_create',
      })
      await offlineDb.foodCatalogMirror.put(customFood)
      mocks.foodItem.create.mockResolvedValue({
        result: true,
        data: foodApiItem(900, 'food-custom'),
      })
      const { state, unmount } = mountComposable<UseDietLogReturn>(() => useDietLog())
      await flushPromises()

      const ok = await state.createBatchLog({
        items: [
          {
            food_item_id: localIdFromClientUuid('food-custom'),
            serving_count: 1,
            meal_type: 'lunch',
            record_at: '2026-07-25T04:00:00Z',
          },
        ],
      })
      expect(ok).toBe(true)
      unmount()
      const draft = (await offlineDb.dietLogMirror.toArray())[0]
      expect(draft?.foodClientUuid).toBe('food-custom')
      expect(draft?.syncStatus).toBe('pending_create')

      await checkAndSyncAllModules()

      // 飲食紀錄本身沒有上傳
      expect(mocks.dietLog.create).not.toHaveBeenCalled()
      expect(mocks.dietLog.createBatch).not.toHaveBeenCalled()
      expect((await offlineDb.dietLogMirror.toArray())[0]?.syncStatus).toBe('pending_create')
      // 目前行為：自訂食物被 FOOD_LIB 背景同步推送（公開 Wiki 項目），不依賴飲食同步開關
      expect(mocks.foodItem.create).toHaveBeenCalledTimes(1)
      expect(mocks.foodItem.create).toHaveBeenCalledWith(
        expect.objectContaining({ name: '自家便當', client_uuid: 'food-custom' }),
      )
    })

    it('健身：引用本機自訂動作的訓練在 Local-Only 下不上傳；自訂動作本身因 EXERCISE_LIB 預設開啟仍被推送（目前行為）', async () => {
      await offlineDb.exerciseCatalogMirror.put(
        exerciseRow({
          clientUuid: 'ex-custom',
          serverId: null,
          name: '自創深蹲',
          isPublic: false,
          syncStatus: 'pending_create',
        }),
      )
      mocks.exercise.create.mockResolvedValue({
        result: true,
        data: exerciseApiItem(800, 'ex-custom'),
      })
      const { state, unmount } = mountComposable<UseWorkoutLogReturn>(() => useWorkoutLog())
      await flushPromises()

      const ok = await state.createLog({
        title: '腿日',
        start_time: '2026-07-25T08:00:00Z',
        sets: [{ exercise_id: localIdFromClientUuid('ex-custom'), weight: 80, reps: 5 }],
      })
      expect(ok).toBe(true)
      unmount()
      const draft = (await offlineDb.workoutSessionMirror.toArray())[0]
      expect(draft?.sets[0]?.exerciseClientUuid).toBe('ex-custom')

      await checkAndSyncAllModules()

      expect(mocks.workoutLog.create).not.toHaveBeenCalled()
      expect((await offlineDb.workoutSessionMirror.toArray())[0]?.syncStatus).toBe('pending_create')
      expect(mocks.exercise.create).toHaveBeenCalledTimes(1)
      expect(mocks.exercise.create).toHaveBeenCalledWith(
        expect.objectContaining({ name: '自創深蹲', client_uuid: 'ex-custom' }),
      )
    })

    it('重新開啟飲食同步後，引用自訂食物的紀錄用推送後取得的食物伺服器 id 上傳', async () => {
      await offlineDb.foodCatalogMirror.put(
        foodRow({
          clientUuid: 'food-custom',
          serverId: null,
          isPublic: false,
          syncStatus: 'pending_create',
        }),
      )
      await offlineDb.dietLogMirror.put(
        dietRow({
          clientUuid: 'dl-custom',
          serverId: null,
          syncStatus: 'pending_create',
          foodServerId: null,
          foodClientUuid: 'food-custom',
        }),
      )
      mocks.foodItem.create.mockResolvedValue({
        result: true,
        data: foodApiItem(900, 'food-custom'),
      })
      mocks.dietLog.create.mockResolvedValue({ result: true, data: dietApiItem(201) })
      useSyncSettingsStore().setSyncEnabled(SystemModuleCode.DIET_LOG, true)

      await checkAndSyncAllModules()

      expect(mocks.dietLog.create).toHaveBeenCalledWith(
        expect.objectContaining({ food_item_id: 900, client_uuid: 'dl-custom' }),
      )
    })
  })
})

// ─────────────────────────────────────────────────────────────────────────────
// 假的伺服器回應（只填 pushQueue／markSynced 會讀的欄位）
// ─────────────────────────────────────────────────────────────────────────────

function bodyApiItem(id: number): Record<string, unknown> {
  return {
    id,
    client_uuid: 'server-bm',
    record_date: '2026-07-25',
    weight: 70,
    height: 175,
    body_fat: null,
    activity_level: 'light',
    bmr: 1600,
    tdee: 2200,
    goal_type: 'maintain',
    calorie_offset: 0,
    target_calories: 2000,
    updated_at: '2026-07-25T00:00:00Z',
  }
}

function dietApiItem(id: number): Record<string, unknown> {
  return {
    id,
    client_uuid: 'server-dl',
    food_item_id: 3,
    serving_count: 1,
    meal_type: 'lunch',
    record_at: '2026-07-25T04:00:00Z',
    snapshot_food_name: '雞胸肉',
    snapshot_brand: null,
    snapshot_unit: 'g',
    logged_calories: 165,
    logged_protein: 31,
    logged_fat: 3.6,
    logged_carbs: 0,
    logged_sodium: 74,
    updated_at: '2026-07-25T00:00:00Z',
  }
}

function workoutApiItem(id: number): Record<string, unknown> {
  return {
    id,
    client_uuid: 'server-ws',
    title: '推日',
    note: null,
    start_time: '2026-07-25T01:00:00Z',
    end_time: null,
    sets: [
      {
        exercise_id: 7,
        exercise_name: '臥推',
        exercise_part: 'chest',
        weight: 60,
        reps: 8,
        rpe: null,
        rest_seconds: null,
      },
    ],
    updated_at: '2026-07-25T00:00:00Z',
  }
}

function foodApiItem(id: number, clientUuid: string): Record<string, unknown> {
  return {
    id,
    client_uuid: clientUuid,
    name: '自家便當',
    brand: null,
    description: null,
    serving_amount: 100,
    serving_unit: 'g',
    total_servings: 1,
    calories: 165,
    protein: 31,
    fat: 3.6,
    carbohydrates: 0,
    saturated_fat: null,
    trans_fat: null,
    sugar: null,
    fiber: null,
    sodium: 74,
    vendors: [],
    category_id: null,
    category_name: null,
    caffeine: null,
    allergens: null,
    is_public: false,
    creator_id: 1,
    parent_id: null,
    image_url: null,
    updated_at: '2026-07-25T00:00:00Z',
  }
}

function exerciseApiItem(id: number, clientUuid: string): Record<string, unknown> {
  return {
    id,
    client_uuid: clientUuid,
    name: '自創深蹲',
    part: 'legs',
    exercise_type: null,
    description: null,
    is_public: false,
    creator_id: 1,
    parent_id: null,
    image_url: null,
    updated_at: '2026-07-25T00:00:00Z',
  }
}
