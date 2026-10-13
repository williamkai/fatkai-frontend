import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import piniaPluginPersistedstate from 'pinia-plugin-persistedstate'
import { computed, createApp, defineComponent, h, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { SystemModuleCode } from '@/core/types'
import { useAuthStore } from '@/stores/auth'
import { useServerAvailabilityStore } from '@/stores/serverAvailability'
import { useSyncSettingsStore } from '@/stores/syncSettings'
import SyncSettingsForm from './SyncSettingsForm.vue'

const mocks = vi.hoisted(() => ({
  useBodyMetricSync: vi.fn(),
  useDietLogSync: vi.fn(),
  useWorkoutLogSync: vi.fn(),
  useFoodCatalogSync: vi.fn(),
  useExerciseCatalogSync: vi.fn(),
  useFinanceAccountSync: vi.fn(),
  useFinanceCategorySync: vi.fn(),
  useFinanceBudgetSync: vi.fn(),
  useFinanceGoalSync: vi.fn(),
  useFinanceTransactionSync: vi.fn(),
  useFinanceManualSync: vi.fn(),
  // 純物件（非 Vue ref）：mount 前設定初始值即可，見 useLocalMirrorPreference.spec.ts 的同類註解。
  isPwaStandalone: { value: true },
  summarizeUnsyncedLocalData: vi.fn(),
  checkPersistentStorage: vi.fn(),
  requestPersistentStorage: vi.fn(),
}))

vi.mock('@/offline/storage/localMirrorOwnership', () => ({
  summarizeUnsyncedLocalData: mocks.summarizeUnsyncedLocalData,
}))
// 共用狀態用真的 ref，才能測「檢查後出現警告」；檢查與要求兩個動作各自可控
const persistentStorageState = vi.hoisted(() => ({ current: { value: null as string | null } }))
vi.mock('@/offline/storage/persistentStorage', () => ({
  usePersistentStorageStatus: () => persistentStorageState.current,
  checkPersistentStorage: mocks.checkPersistentStorage,
  requestPersistentStorage: mocks.requestPersistentStorage,
}))
vi.mock('@/offline/mode/useLocalMirrorPreference', () => ({
  useLocalMirrorPreference: () => ({ shouldUseLocalMirror: { value: false } }),
}))
// 元件範本直接用 `isPwaStandalone` 做 v-if，需要 Vue 自動解包的真 ref（純物件不會被
// proxyRefs 解包，範本裡永遠是 truthy），所以每次呼叫都用當下的旗標值重新包一個 ref。
vi.mock('@/core/device/useIsPwaStandalone', () => ({
  useIsPwaStandalone: () => ({ isPwaStandalone: ref(mocks.isPwaStandalone.value) }),
}))

// 五個模組都有手動「立即同步」按鈕，表單這裡都會用到回傳值（isOnline/isSyncing/syncNow），直接 mock
// 掉避免真的走 Dexie/API；背景自動同步已經統一移到 syncOrchestrator.ts，這裡不用再模擬自動觸發。
vi.mock('@/features/body-metric/composables/useBodyMetricSync', () => ({
  useBodyMetricSync: mocks.useBodyMetricSync,
}))
vi.mock('@/features/diet-log/composables/useDietLogSync', () => ({
  useDietLogSync: mocks.useDietLogSync,
}))
vi.mock('@/features/workout-log/composables/useWorkoutLogSync', () => ({
  useWorkoutLogSync: mocks.useWorkoutLogSync,
}))
vi.mock('@/features/food-library/composables/useFoodCatalogSync', () => ({
  useFoodCatalogSync: mocks.useFoodCatalogSync,
}))
vi.mock('@/features/exercise-library/composables/useExerciseCatalogSync', () => ({
  useExerciseCatalogSync: mocks.useExerciseCatalogSync,
}))
vi.mock('@/features/finance/composables/useFinanceAccountSync', () => ({
  useFinanceAccountSync: mocks.useFinanceAccountSync,
}))
vi.mock('@/features/finance/composables/useFinanceCategorySync', () => ({
  useFinanceCategorySync: mocks.useFinanceCategorySync,
}))
vi.mock('@/features/finance/composables/useFinanceBudgetSync', () => ({
  useFinanceBudgetSync: mocks.useFinanceBudgetSync,
}))
vi.mock('@/features/finance/composables/useFinanceGoalSync', () => ({
  useFinanceGoalSync: mocks.useFinanceGoalSync,
}))
vi.mock('@/features/finance/composables/useFinanceTransactionSync', () => ({
  useFinanceTransactionSync: mocks.useFinanceTransactionSync,
}))
vi.mock('@/features/finance/composables/useFinanceManualSync', () => ({
  useFinanceManualSync: mocks.useFinanceManualSync,
}))

const ElSwitchStub = defineComponent({
  name: 'ElSwitch',
  props: { modelValue: Boolean, disabled: Boolean },
  emits: ['update:modelValue'],
  setup(props, { emit }) {
    return () =>
      h('button', {
        'data-test': 'switch',
        'data-value': String(props.modelValue),
        disabled: props.disabled,
        onClick: () => emit('update:modelValue', !props.modelValue),
      })
  },
})

function mountForm() {
  return mount(SyncSettingsForm, {
    global: {
      stubs: { ElSwitch: ElSwitchStub },
    },
  })
}

function createManualSyncState(): {
  isOnline: { value: boolean }
  isSyncing: { value: boolean }
  syncNow: ReturnType<typeof vi.fn>
} {
  return {
    isOnline: ref(true),
    isSyncing: ref(false),
    syncNow: vi.fn(async () => undefined),
  }
}

function loginWithModules(modules: SystemModuleCode[]): void {
  useAuthStore().loginSuccess({
    user: {
      id: 1,
      user_uuid: 'u-1',
      username: 'demo',
      role_name: 'user',
      nickname: null,
      gender: 'M',
      active_modules: modules,
    },
  } as never)
}

const SYNCABLE = [
  SystemModuleCode.BODY_METRIC,
  SystemModuleCode.DIET_LOG,
  SystemModuleCode.WORKOUT_LOG,
  SystemModuleCode.FOOD_LIB,
  SystemModuleCode.EXERCISE_LIB,
]

describe('SyncSettingsForm', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.isPwaStandalone.value = true
    localStorage.clear()
    const pinia = createPinia()
    pinia.use(piniaPluginPersistedstate)
    createApp({ render: () => null }).use(pinia)
    setActivePinia(pinia)
    loginWithModules(SYNCABLE) // 預設已有五個可同步模組的權限（無權限案例另測）

    mocks.useBodyMetricSync.mockReturnValue(createManualSyncState())
    mocks.useDietLogSync.mockReturnValue(createManualSyncState())
    mocks.useWorkoutLogSync.mockReturnValue(createManualSyncState())
    mocks.useFoodCatalogSync.mockReturnValue(createManualSyncState())
    mocks.useExerciseCatalogSync.mockReturnValue(createManualSyncState())
    mocks.useFinanceAccountSync.mockReturnValue(createManualSyncState())
    mocks.useFinanceCategorySync.mockReturnValue(createManualSyncState())
    mocks.useFinanceBudgetSync.mockReturnValue(createManualSyncState())
    mocks.useFinanceGoalSync.mockReturnValue(createManualSyncState())
    mocks.useFinanceTransactionSync.mockReturnValue(createManualSyncState())
    mocks.useFinanceManualSync.mockReturnValue(createManualSyncState())
  })

  it('顯示體態／飲食／健身／食物庫／動作庫五個模組的同步開關，體態／飲食／健身預設關閉（要先在同步偏好精靈選過），食物庫／動作庫預設開啟', () => {
    const wrapper = mountForm()

    expect(wrapper.text()).toContain('體態紀錄模組')
    expect(wrapper.text()).toContain('飲食紀錄模組')
    expect(wrapper.text()).toContain('健身紀錄模組')
    expect(wrapper.text()).toContain('食物資料庫模組')
    expect(wrapper.text()).toContain('動作資料庫模組')
    const switches = wrapper.findAll('[data-test="switch"]')
    // 5 個可同步模組 + Finance，共 6 個開關
    expect(switches).toHaveLength(6)
    expect(switches[0]?.attributes('data-value')).toBe('false') // 體態
    expect(switches[1]?.attributes('data-value')).toBe('false') // 飲食紀錄
    expect(switches[2]?.attributes('data-value')).toBe('false') // 健身紀錄
    expect(switches[3]?.attributes('data-value')).toBe('true') // 食物庫
    expect(switches[4]?.attributes('data-value')).toBe('true') // 動作庫
  })

  it('切換飲食紀錄開關會更新 syncSettings store', async () => {
    const wrapper = mountForm()
    const store = useSyncSettingsStore()

    await wrapper.findAll('[data-test="switch"]')[1]?.trigger('click')

    expect(store.isSyncEnabled(SystemModuleCode.DIET_LOG)).toBe(true)
  })

  it('切換健身紀錄開關會更新 syncSettings store', async () => {
    const wrapper = mountForm()
    const store = useSyncSettingsStore()

    await wrapper.findAll('[data-test="switch"]')[2]?.trigger('click')

    expect(store.isSyncEnabled(SystemModuleCode.WORKOUT_LOG)).toBe(true)
  })

  it('掛載表單時會取得五個模組的 sync composable 實例（提供手動立即同步按鈕使用）', () => {
    mountForm()

    expect(mocks.useBodyMetricSync).toHaveBeenCalledTimes(1)
    expect(mocks.useDietLogSync).toHaveBeenCalledTimes(1)
    expect(mocks.useWorkoutLogSync).toHaveBeenCalledTimes(1)
    expect(mocks.useFoodCatalogSync).toHaveBeenCalledTimes(1)
    expect(mocks.useExerciseCatalogSync).toHaveBeenCalledTimes(1)
  })

  it('五個模組都渲染「立即同步」按鈕', () => {
    const wrapper = mountForm()

    expect(wrapper.find(`[data-test="sync-now-${SystemModuleCode.BODY_METRIC}"]`).exists()).toBe(
      true,
    )
    expect(wrapper.find(`[data-test="sync-now-${SystemModuleCode.DIET_LOG}"]`).exists()).toBe(true)
    expect(wrapper.find(`[data-test="sync-now-${SystemModuleCode.WORKOUT_LOG}"]`).exists()).toBe(
      true,
    )
    expect(wrapper.find(`[data-test="sync-now-${SystemModuleCode.FOOD_LIB}"]`).exists()).toBe(true)
    expect(wrapper.find(`[data-test="sync-now-${SystemModuleCode.EXERCISE_LIB}"]`).exists()).toBe(
      true,
    )
  })

  it('點擊飲食紀錄「立即同步」按鈕會呼叫對應的 syncNow', async () => {
    // 「立即同步」按鈕在同步關閉時停用；模組同步開關預設關閉，這裡先模擬使用者已在精靈/設定頁開啟過。
    useSyncSettingsStore().setSyncEnabled(SystemModuleCode.DIET_LOG, true)
    const dietSyncState = createManualSyncState()
    mocks.useDietLogSync.mockReturnValue(dietSyncState)
    const wrapper = mountForm()

    await wrapper.get(`[data-test="sync-now-${SystemModuleCode.DIET_LOG}"]`).trigger('click')

    expect(dietSyncState.syncNow).toHaveBeenCalledTimes(1)
  })

  it('點擊健身紀錄「立即同步」按鈕會呼叫對應的 syncNow', async () => {
    useSyncSettingsStore().setSyncEnabled(SystemModuleCode.WORKOUT_LOG, true)
    const workoutSyncState = createManualSyncState()
    mocks.useWorkoutLogSync.mockReturnValue(workoutSyncState)
    const wrapper = mountForm()

    await wrapper.get(`[data-test="sync-now-${SystemModuleCode.WORKOUT_LOG}"]`).trigger('click')

    expect(workoutSyncState.syncNow).toHaveBeenCalledTimes(1)
  })

  it('點擊食物庫「立即同步」按鈕會呼叫對應的 syncNow', async () => {
    const foodSyncState = createManualSyncState()
    mocks.useFoodCatalogSync.mockReturnValue(foodSyncState)
    const wrapper = mountForm()

    await wrapper.get(`[data-test="sync-now-${SystemModuleCode.FOOD_LIB}"]`).trigger('click')

    expect(foodSyncState.syncNow).toHaveBeenCalledTimes(1)
  })

  it('食物庫離線時「立即同步」按鈕停用', () => {
    const foodSyncState = createManualSyncState()
    foodSyncState.isOnline.value = false
    mocks.useFoodCatalogSync.mockReturnValue(foodSyncState)
    const wrapper = mountForm()

    const button = wrapper.get(`[data-test="sync-now-${SystemModuleCode.FOOD_LIB}"]`)
    expect(button.attributes('disabled')).toBeDefined()
  })

  it('記帳理財同步關閉時不顯示「立即同步」按鈕（預設關閉）', () => {
    const wrapper = mountForm()

    expect(wrapper.find('[data-test="sync-now-finance"]').exists()).toBe(false)
  })

  it('記帳理財同步開啟時顯示「立即同步」按鈕，點擊呼叫 Finance 聚合同步一次', async () => {
    useAuthStore().loginSuccess({
      user: {
        id: 1,
        user_uuid: 'u-1',
        username: 'demo',
        role_name: 'user',
        nickname: null,
        gender: 'M',
        active_modules: [SystemModuleCode.FINANCE],
      },
    } as never)
    useSyncSettingsStore().setSyncEnabled(SystemModuleCode.FINANCE, true)
    const accountSyncState = createManualSyncState()
    const categorySyncState = createManualSyncState()
    const budgetSyncState = createManualSyncState()
    const goalSyncState = createManualSyncState()
    const transactionSyncState = createManualSyncState()
    const financeManualSyncState = createManualSyncState()
    mocks.useFinanceAccountSync.mockReturnValue(accountSyncState)
    mocks.useFinanceCategorySync.mockReturnValue(categorySyncState)
    mocks.useFinanceBudgetSync.mockReturnValue(budgetSyncState)
    mocks.useFinanceGoalSync.mockReturnValue(goalSyncState)
    mocks.useFinanceTransactionSync.mockReturnValue(transactionSyncState)
    mocks.useFinanceManualSync.mockReturnValue(financeManualSyncState)
    const wrapper = mountForm()

    const button = wrapper.get('[data-test="sync-now-finance"]')
    await button.trigger('click')
    await flushPromises()

    expect(financeManualSyncState.syncNow).toHaveBeenCalledTimes(1)
    expect(accountSyncState.syncNow).not.toHaveBeenCalled()
    expect(categorySyncState.syncNow).not.toHaveBeenCalled()
    expect(budgetSyncState.syncNow).not.toHaveBeenCalled()
    expect(goalSyncState.syncNow).not.toHaveBeenCalled()
    expect(transactionSyncState.syncNow).not.toHaveBeenCalled()
  })

  it('非 PWA standalone（一般瀏覽器分頁）：不顯示任何模組的同步開關/立即同步按鈕，改顯示說明文字', () => {
    mocks.isPwaStandalone.value = false
    const wrapper = mountForm()

    expect(wrapper.findAll('[data-test="switch"]')).toHaveLength(0)
    expect(wrapper.find('[data-test="sync-now-finance"]').exists()).toBe(false)
    expect(wrapper.text()).toContain('沒有可切換的本機模式')
  })

  it('任一 Finance 子項目正在同步時「立即同步」按鈕顯示同步中並停用', () => {
    useAuthStore().loginSuccess({
      user: {
        id: 1,
        user_uuid: 'u-1',
        username: 'demo',
        role_name: 'user',
        nickname: null,
        gender: 'M',
        active_modules: [SystemModuleCode.FINANCE],
      },
    } as never)
    useSyncSettingsStore().setSyncEnabled(SystemModuleCode.FINANCE, true)
    const transactionSyncState = createManualSyncState()
    transactionSyncState.isSyncing.value = true
    mocks.useFinanceTransactionSync.mockReturnValue(transactionSyncState)
    mocks.useFinanceManualSync.mockReturnValue({
      isSyncing: computed(() => transactionSyncState.isSyncing.value),
      syncNow: vi.fn(async () => undefined),
    })
    const wrapper = mountForm()

    const button = wrapper.get('[data-test="sync-now-finance"]')
    expect(button.text()).toBe('同步中...')
    expect(button.attributes('disabled')).toBeDefined()
  })

  describe('M-029：沒有模組權限時不能同步（撤權後偏好仍可能是開啟）', () => {
    it('沒有該模組權限：同步開關與「立即同步」都停用，並說明資料只留在本機', () => {
      loginWithModules([SystemModuleCode.FOOD_LIB, SystemModuleCode.EXERCISE_LIB])
      useSyncSettingsStore().setSyncEnabled(SystemModuleCode.DIET_LOG, true) // 撤權前開啟的偏好
      const wrapper = mountForm()

      expect(
        wrapper.get(`[data-test="sync-now-${SystemModuleCode.DIET_LOG}"]`).attributes('disabled'),
      ).toBeDefined()
      expect(wrapper.findAll('[data-test="switch"]')[1]?.attributes('disabled')).toBeDefined()
      expect(wrapper.text()).toContain('沒有此模組權限')
      // 有權限的模組不受影響
      expect(
        wrapper.get(`[data-test="sync-now-${SystemModuleCode.FOOD_LIB}"]`).attributes('disabled'),
      ).toBeUndefined()
    })

    it('沒有記帳理財權限時，即使偏好仍開啟也不顯示 Finance「立即同步」', () => {
      loginWithModules(SYNCABLE)
      useSyncSettingsStore().setSyncEnabled(SystemModuleCode.FINANCE, true)
      const wrapper = mountForm()

      expect(wrapper.find('[data-test="sync-now-finance"]').exists()).toBe(false)
    })
  })

  it('L-004：已知伺服器連不上時「立即同步」停用並說明會自動重試，恢復後可再按', async () => {
    useSyncSettingsStore().setSyncEnabled(SystemModuleCode.DIET_LOG, true)
    const wrapper = mountForm()
    const button = (): ReturnType<typeof wrapper.get> =>
      wrapper.get(`[data-test="sync-now-${SystemModuleCode.DIET_LOG}"]`)
    expect(button().attributes('disabled')).toBeUndefined()

    useServerAvailabilityStore().markServerUnavailable()
    await flushPromises()
    expect(button().attributes('disabled')).toBeDefined()
    expect(wrapper.text()).toContain('連不上伺服器')

    useServerAvailabilityStore().markServerAvailable()
    await flushPromises()
    expect(button().attributes('disabled')).toBeUndefined()
  })

  describe('持久儲存警告（S10）', () => {
    beforeEach(() => {
      persistentStorageState.current = ref<string | null>(null) as never
      mocks.summarizeUnsyncedLocalData.mockResolvedValue({ total: 0 })
      mocks.checkPersistentStorage.mockImplementation(async () => {
        persistentStorageState.current.value = 'not-persisted'
        return 'not-persisted'
      })
      mocks.requestPersistentStorage.mockImplementation(async () => {
        persistentStorageState.current.value = 'persisted'
        return 'persisted'
      })
    })

    it('有未同步資料且瀏覽器沒給持久儲存：顯示警告與筆數，按鈕要求後警告消失', async () => {
      mocks.summarizeUnsyncedLocalData.mockResolvedValue({ total: 4 })
      const wrapper = mountForm()
      await flushPromises()

      const warning = wrapper.find('[data-test="persistent-storage-warning"]')
      expect(warning.exists()).toBe(true)
      expect(warning.text()).toContain('4')

      await wrapper.find('[data-test="request-persistent-storage"]').trigger('click')
      await flushPromises()

      expect(mocks.requestPersistentStorage).toHaveBeenCalledOnce()
      expect(wrapper.find('[data-test="persistent-storage-warning"]').exists()).toBe(false)
    })

    it('沒有未同步資料：即使沒有持久儲存也不顯示警告', async () => {
      const wrapper = mountForm()
      await flushPromises()

      expect(wrapper.find('[data-test="persistent-storage-warning"]').exists()).toBe(false)
    })

    it('已取得持久儲存：不顯示警告', async () => {
      mocks.summarizeUnsyncedLocalData.mockResolvedValue({ total: 4 })
      mocks.checkPersistentStorage.mockImplementation(async () => {
        persistentStorageState.current.value = 'persisted'
        return 'persisted'
      })
      const wrapper = mountForm()
      await flushPromises()

      expect(wrapper.find('[data-test="persistent-storage-warning"]').exists()).toBe(false)
    })
  })
})
