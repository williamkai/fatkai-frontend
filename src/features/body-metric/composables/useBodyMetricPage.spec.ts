import 'fake-indexeddb/auto'

import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import piniaPluginPersistedstate from 'pinia-plugin-persistedstate'
import { defineComponent, h, ref, type Ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { offlineDb } from '@/offline/storage/db'
import { SystemModuleCode } from '@/core/types'
import { ActivityLevel } from '@/features/body-metric/types'
import { useAuthStore } from '@/stores/auth'
import { useSyncSettingsStore } from '@/stores/syncSettings'
import type { BodyMetricMirrorRecord } from '../offline/types'
import type { BodyMetricItem, BodyMetricListEntry, CreateBodyMetricData } from '../types'
import { useBodyMetricPage, type UseBodyMetricPageReturn } from './useBodyMetricPage'
import type { UseBodyMetricReturn } from './useBodyMetric'

const mocks = vi.hoisted(() => ({
  useBodyMetric: vi.fn(),
  createMetric: vi.fn(),
  updateMetric: vi.fn(),
  deleteMetric: vi.fn(),
  confirmAndDelete: vi.fn(),
  syncFromServer: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  delete: vi.fn(),
  // 純物件（非 Vue ref）：只需要 mount 前設定初始值，見 useLocalMirrorPreference.spec.ts 的同類註解
  shouldUseLocalMirror: { value: true },
}))

let isOnlineRef: Ref<boolean> = ref(true)
// 預設模擬 PWA standalone：既有情境測的是 PWA 裝置的線上/離線/斷線降級行為；非 PWA 強制走線上
// 路徑、且不註冊斷線 fallback 的行為另外用獨立測試涵蓋。
let isPwaStandaloneRef: Ref<boolean> = ref(true)

vi.mock('./useBodyMetric', () => ({
  useBodyMetric: mocks.useBodyMetric,
}))

vi.mock('@/offline/mode/useModuleSyncMode', () => ({
  useModuleSyncMode: () => ({ shouldReadLocalMirror: mocks.shouldUseLocalMirror }),
}))

vi.mock('../api', () => ({
  bodyMetricAPI: {
    create: mocks.create,
    update: mocks.update,
    delete: mocks.delete,
    list: vi.fn(),
    get_latest: vi.fn(),
    sync: vi.fn(),
  },
}))

vi.mock('../offline/pullSync', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../offline/pullSync')>()
  return {
    ...actual,
    syncFromServer: mocks.syncFromServer,
  }
})

vi.mock('@/core/device/useOnlineStatus', () => ({
  useOnlineStatus: () => ({ isOnline: isOnlineRef }),
}))

vi.mock('@/core/device/useIsPwaStandalone', () => ({
  useIsPwaStandalone: () => ({ isPwaStandalone: isPwaStandaloneRef }),
}))

vi.mock('@/offline/storage/profileSnapshotCache', () => ({
  readProfileSnapshot: vi.fn().mockResolvedValue({
    userUuid: 'u-1',
    gender: 'M',
    birthday: '1994-08-20',
    goalType: 'cut',
    calorieOffset: -500,
  }),
}))

vi.mock('@/core/ui/confirmDelete', () => ({
  confirmAndDelete: mocks.confirmAndDelete,
}))

vi.mock('@/core/utils/date', () => ({
  todayTpeYmd: (): string => '2026-07-25',
}))

vi.mock('element-plus', () => ({
  ElMessage: { warning: vi.fn(), error: vi.fn(), success: vi.fn() },
}))

function mirrorRow(overrides: Partial<BodyMetricMirrorRecord> = {}): BodyMetricMirrorRecord {
  return {
    clientUuid: 'c-1',
    serverId: 9,
    recordDate: '2026-07-25',
    weight: 70,
    height: 175,
    bodyFat: 18,
    activityLevel: ActivityLevel.MODERATE,
    bmr: 1650,
    tdee: 2500,
    targetCalories: 2500,
    goalType: 'maintain',
    calorieOffset: 0,
    syncStatus: 'synced',
    ...overrides,
  }
}

function bodyMetricItem(overrides: Partial<BodyMetricItem> = {}): BodyMetricItem {
  return {
    id: 9,
    client_uuid: 'c-9',
    record_date: '2026-07-25',
    weight: 70,
    height: 175,
    body_fat: 18,
    activity_level: ActivityLevel.MODERATE,
    bmr: 1650,
    tdee: 2500,
    goal_type: 'maintain',
    calorie_offset: 0,
    target_calories: 2500,
    updated_at: '2026-07-25T00:00:00Z',
    ...overrides,
  }
}

function createOnlineCtx(): UseBodyMetricReturn {
  return {
    createMetric: mocks.createMetric,
    updateMetric: mocks.updateMetric,
    deleteMetric: mocks.deleteMetric,
    fetchBodyMetrics: vi.fn(),
    fetchLatestBodyMetric: vi.fn(),
    isLatestLoading: ref(false),
    isRangeIncomplete: ref(false),
    items: ref([]),
    latestItem: ref(null),
    loading: ref(false),
    queryLatestParams: { as_of_date: '2026-07-25' },
    queryParams: { start_date: '2026-07-25', end_date: '2026-07-25' },
    setDateRange: vi.fn(),
    total: ref(0),
  }
}

interface MountedPage {
  state: UseBodyMetricPageReturn
  unmount: () => void
}

function mountPage(): MountedPage {
  mocks.useBodyMetric.mockReturnValueOnce(createOnlineCtx())
  let captured: UseBodyMetricPageReturn | null = null
  const wrapper = mount(
    defineComponent({
      setup() {
        captured = useBodyMetricPage()
        return () => h('div')
      },
    }),
  )
  if (!captured) throw new Error('useBodyMetricPage did not initialize')
  return { state: captured, unmount: () => wrapper.unmount() }
}

/**
 * liveQuery 的初次 emit／後續更新是透過 Dexie 內部真正的非同步排程（不是單純 microtask），
 * 只靠 flushPromises() 偶爾攔不到，所以每輪額外讓出一個真正的 macrotask（setTimeout）再重試。
 * 用實際經過時間（而非固定重試次數）當終止條件：全量測試平行跑時每個 macrotask 實際耗時會
 * 隨機器負載拉長，固定次數在滿載時會太早放棄，改成 wall-clock deadline 才不受負載影響。
 */
async function waitUntil(predicate: () => boolean, timeoutMs = 10000): Promise<void> {
  const deadline = Date.now() + timeoutMs
  while (!predicate()) {
    if (Date.now() >= deadline) {
      if (!predicate()) throw new Error('waitUntil: condition never became true')
      return
    }
    await flushPromises()
    await new Promise((resolve) => setTimeout(resolve, 0))
  }
}

async function findEntry(
  state: UseBodyMetricPageReturn,
  clientUuid: string,
): Promise<BodyMetricListEntry> {
  await waitUntil(() => state.sortedChartItems.value.some((e) => e.clientUuid === clientUuid))
  const entry = state.sortedChartItems.value.find((e) => e.clientUuid === clientUuid)
  if (!entry) throw new Error(`entry ${clientUuid} not found in sortedChartItems`)
  return entry
}

describe('useBodyMetricPage', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    await offlineDb.bodyMetricMirror.clear()
    await offlineDb.syncMeta.clear()
    isOnlineRef = ref(true)
    isPwaStandaloneRef = ref(true)
    // 這份測試檔絕大多數案例在測本地鏡像分支；cloud 分支另外在檔案底部的獨立 describe 覆蓋。
    mocks.shouldUseLocalMirror.value = true

    const pinia = createPinia()
    pinia.use(piniaPluginPersistedstate)
    setActivePinia(pinia)
    localStorage.clear()
    useAuthStore().loginSuccess({
      user: {
        id: 1,
        user_uuid: 'u-1',
        username: 'demo',
        role_name: 'user',
        nickname: null,
        gender: 'M',
        active_modules: [SystemModuleCode.BODY_METRIC],
      },
    } as never)
    // 同步偏好精靈跑完前預設關閉；這裡測的是同步機制本身，比照使用者已經開啟同步的前提設定。
    useSyncSettingsStore().setSyncEnabled(SystemModuleCode.BODY_METRIC, true)

    mocks.createMetric.mockResolvedValue(bodyMetricItem())
    mocks.updateMetric.mockResolvedValue(bodyMetricItem())
    mocks.deleteMetric.mockResolvedValue(true)
    mocks.syncFromServer.mockResolvedValue(undefined)
    mocks.create.mockResolvedValue({ result: true, data: mirrorRow() })
    mocks.update.mockResolvedValue({ result: true, data: mirrorRow() })
    mocks.delete.mockResolvedValue({ result: true, data: true })
    mocks.confirmAndDelete.mockImplementation(
      async (run: () => Promise<boolean | void>): Promise<boolean> => (await run()) !== false,
    )
  })

  it('讀取：本地鏡像的紀錄依日期範圍過濾並由舊到新排序', async () => {
    await offlineDb.bodyMetricMirror.bulkPut([
      mirrorRow({ clientUuid: 'a', recordDate: '2026-07-20' }),
      mirrorRow({ clientUuid: 'b', recordDate: '2026-07-26' }),
      mirrorRow({ clientUuid: 'out-of-range', recordDate: '2026-01-01' }),
    ])
    const { state, unmount } = mountPage()
    await waitUntil(() => state.sortedChartItems.value.length > 0)

    await state.handleChartRangeChange({ start: '2026-07-20', end: '2026-07-26' })
    await flushPromises()

    expect(state.sortedChartItems.value.map((e) => e.item.record_date)).toEqual([
      '2026-07-20',
      '2026-07-26',
    ])
    unmount()
  })

  it('本機模式同步中仍顯示 liveQuery 資料，不以 loading 蓋住摘要與歷史列表', async () => {
    await offlineDb.bodyMetricMirror.bulkPut([mirrorRow({ clientUuid: 'a' })])
    let releaseSync: () => void = () => {}
    const syncGate = new Promise<void>((resolve) => (releaseSync = resolve))
    mocks.syncFromServer.mockImplementation(() => syncGate)
    const { state, unmount } = mountPage()
    await waitUntil(() => state.sortedChartItems.value.length > 0)

    const syncing = state.syncNow()
    await waitUntil(() => state.isSyncing.value)

    expect(state.historyLoading.value).toBe(false)
    expect(state.isLatestLoading.value).toBe(false)
    releaseSync()
    await syncing
    unmount()
  })

  it('latestItem：LOCF，selectedDate 以前最新一筆', async () => {
    await offlineDb.bodyMetricMirror.bulkPut([
      mirrorRow({ clientUuid: 'a', recordDate: '2026-07-20', weight: 69 }),
      mirrorRow({ clientUuid: 'b', recordDate: '2026-07-23', weight: 68 }),
    ])
    const { state, unmount } = mountPage()
    await waitUntil(() => state.latestItem.value != null)

    expect(state.latestItem.value?.weight).toBe(68)
    unmount()
  })

  it('latestItem 排除待同步刪除的紀錄；列表（sortedChartItems）仍保留它並帶 pending_delete 狀態', async () => {
    await offlineDb.bodyMetricMirror.bulkPut([
      mirrorRow({ clientUuid: 'a', recordDate: '2026-07-20', weight: 69 }),
      mirrorRow({
        clientUuid: 'deleted',
        recordDate: '2026-07-23',
        weight: 99,
        syncStatus: 'pending_delete',
      }),
    ])
    const { state, unmount } = mountPage()
    await waitUntil(() => state.sortedChartItems.value.length === 2)

    expect(state.latestItem.value?.weight).toBe(69)
    expect(state.sortedChartItems.value.find((e) => e.clientUuid === 'deleted')?.syncStatus).toBe(
      'pending_delete',
    )
    unmount()
  })

  it('latestItem 優先顯示 selectedDate 當天的本機草稿', async () => {
    await offlineDb.bodyMetricMirror.put(
      mirrorRow({
        clientUuid: 'draft-1',
        serverId: null,
        recordDate: '2026-07-25',
        weight: 66,
        syncStatus: 'pending_create',
      }),
    )
    const { state, unmount } = mountPage()
    await waitUntil(() => state.latestItem.value != null)

    expect(state.latestItem.value?.weight).toBe(66)
    unmount()
  })

  it('線上：新增成功後關閉 Dialog，並把 API 回應直接寫入本機鏡像（不打 /sync）', async () => {
    const { state, unmount } = mountPage()
    await flushPromises()
    state.openDialog()
    const payload: CreateBodyMetricData = { record_date: '2026-07-25', weight: 70 }

    await state.handleSubmit(payload)

    expect(mocks.createMetric).toHaveBeenCalledWith(
      expect.objectContaining({ ...payload, client_uuid: expect.any(String) }),
      expect.objectContaining({ onNetworkDown: expect.any(Function) }),
    )
    expect(state.isDialogVisible.value).toBe(false)
    // create API 回應本身就是權威資料，直接映射寫入本機鏡像，不用再打一次 /sync 整批拉回來。
    expect(mocks.syncFromServer).not.toHaveBeenCalled()
    const stored = await offlineDb.bodyMetricMirror.get('c-9')
    expect(stored?.syncStatus).toBe('synced')
    expect(stored?.serverId).toBe(9)
    unmount()
  })

  it('線上：更新失敗時保留 editing item 與 Dialog 供重試', async () => {
    mocks.updateMetric.mockResolvedValueOnce(null)
    await offlineDb.bodyMetricMirror.put(mirrorRow({ clientUuid: 'c-9', serverId: 9 }))
    const { state, unmount } = mountPage()
    const entry = await findEntry(state, 'c-9')
    state.openDialog(entry)

    await state.handleSubmit({ weight: 69.5 })

    expect(mocks.updateMetric).toHaveBeenCalledWith(
      9,
      { weight: 69.5 },
      expect.objectContaining({ onNetworkDown: expect.any(Function) }),
    )
    expect(state.isDialogVisible.value).toBe(true)
    expect(state.editingItem.value?.id).toBe(9)
    unmount()
  })

  it('線上：刪除成功呼叫線上 API，不經過 confirmAndDelete（已由線上 deleteMetric 自行確認），直接從本機鏡像移除', async () => {
    await offlineDb.bodyMetricMirror.put(mirrorRow({ clientUuid: 'c-9', serverId: 9 }))
    const { state, unmount } = mountPage()
    const entry = await findEntry(state, 'c-9')

    await state.handleDelete(entry)

    expect(mocks.deleteMetric).toHaveBeenCalledWith(
      9,
      expect.objectContaining({ onNetworkDown: expect.any(Function) }),
    )
    expect(mocks.confirmAndDelete).not.toHaveBeenCalled()
    // 已知 clientUuid，直接從本機鏡像移除，不用再打一次 /sync 整批拉回來。
    expect(mocks.syncFromServer).not.toHaveBeenCalled()
    expect(await offlineDb.bodyMetricMirror.get('c-9')).toBeUndefined()
    unmount()
  })

  it('離線：新增改走 createOffline（本機鏡像），不呼叫線上 createMetric', async () => {
    isOnlineRef.value = false
    const { state, unmount } = mountPage()
    await flushPromises()
    state.openDialog()

    await state.handleSubmit({
      record_date: '2026-07-25',
      weight: 70,
      height: 175,
      activity_level: ActivityLevel.MODERATE,
    })
    await waitUntil(() =>
      state.sortedChartItems.value.some((e) => e.syncStatus === 'pending_create'),
    )

    expect(mocks.createMetric).not.toHaveBeenCalled()
    const created = state.sortedChartItems.value.find((e) => e.syncStatus === 'pending_create')
    expect(created?.item.weight).toBe(70)
    expect(state.isDialogVisible.value).toBe(false)
    unmount()
  })

  it('線上但已關閉同步開關：新增一樣改走本機鏡像，不打 API（回歸測試）', async () => {
    const { state, unmount } = mountPage()
    await flushPromises()
    useSyncSettingsStore().setSyncEnabled(SystemModuleCode.BODY_METRIC, false)
    state.openDialog()

    await state.handleSubmit({
      record_date: '2026-07-25',
      weight: 70,
      height: 175,
      activity_level: ActivityLevel.MODERATE,
    })
    await waitUntil(() =>
      state.sortedChartItems.value.some((e) => e.syncStatus === 'pending_create'),
    )

    expect(mocks.createMetric).not.toHaveBeenCalled()
    expect(state.sortedChartItems.value.some((e) => e.syncStatus === 'pending_create')).toBe(true)
    unmount()
  })

  it('離線：缺 height/activity_level 時擋下送出，不寫入本機', async () => {
    isOnlineRef.value = false
    const { state, unmount } = mountPage()
    await flushPromises()
    state.openDialog()

    await state.handleSubmit({ record_date: '2026-07-25', weight: 70 })
    await flushPromises()
    await flushPromises()

    expect(state.sortedChartItems.value).toHaveLength(0)
    unmount()
  })

  it('離線：編輯已存在草稿（entry 帶 clientUuid，從未同步）改走 updateOffline，原地覆寫', async () => {
    isOnlineRef.value = false
    await offlineDb.bodyMetricMirror.put(
      mirrorRow({ clientUuid: 'draft-1', serverId: null, syncStatus: 'pending_create' }),
    )
    const { state, unmount } = mountPage()
    const entry = await findEntry(state, 'draft-1')
    state.openDialog(entry)

    await state.handleSubmit({ weight: 72, height: 175, activity_level: ActivityLevel.MODERATE })
    await waitUntil(
      () =>
        state.sortedChartItems.value.find((e) => e.clientUuid === 'draft-1')?.item.weight === 72,
    )

    const updated = state.sortedChartItems.value.find((e) => e.clientUuid === 'draft-1')
    expect(updated?.item.weight).toBe(72)
    expect(state.sortedChartItems.value).toHaveLength(1)
    unmount()
  })

  it('線上：編輯一筆從沒推送成功過的紀錄（id 為哨兵值 0），不管在不在線都走本機更新', async () => {
    await offlineDb.bodyMetricMirror.put(
      mirrorRow({ clientUuid: 'draft-1', serverId: null, syncStatus: 'pending_create' }),
    )
    const { state, unmount } = mountPage()
    const entry = await findEntry(state, 'draft-1')
    expect(entry.item.id).toBe(0)
    state.openDialog(entry)

    await state.handleSubmit({ weight: 73, height: 175, activity_level: ActivityLevel.MODERATE })
    await waitUntil(
      () =>
        state.sortedChartItems.value.find((e) => e.clientUuid === 'draft-1')?.item.weight === 73,
    )

    expect(mocks.updateMetric).not.toHaveBeenCalled()
    const updated = state.sortedChartItems.value.find((e) => e.clientUuid === 'draft-1')
    expect(updated?.item.weight).toBe(73)
    unmount()
  })

  it('刪除帶 clientUuid 且從未同步過的草稿：直接刪除，不經過線上 API', async () => {
    await offlineDb.bodyMetricMirror.put(
      mirrorRow({ clientUuid: 'draft-1', serverId: null, syncStatus: 'pending_create' }),
    )
    const { state, unmount } = mountPage()
    const entry = await findEntry(state, 'draft-1')

    await state.handleDelete(entry)
    await waitUntil(() => state.sortedChartItems.value.length === 0)

    expect(mocks.deleteMetric).not.toHaveBeenCalled()
    expect(state.sortedChartItems.value).toHaveLength(0)
    unmount()
  })

  it('離線／已關閉同步：刪除一筆已同步過的紀錄改走本機（排入待同步刪除）', async () => {
    await offlineDb.bodyMetricMirror.put(mirrorRow({ clientUuid: 'c-9', serverId: 9 }))
    const { state, unmount } = mountPage()
    const entry = await findEntry(state, 'c-9')
    useSyncSettingsStore().setSyncEnabled(SystemModuleCode.BODY_METRIC, false)

    await state.handleDelete(entry)
    await waitUntil(
      () =>
        state.sortedChartItems.value.find((e) => e.clientUuid === 'c-9')?.syncStatus ===
        'pending_delete',
    )

    expect(mocks.deleteMetric).not.toHaveBeenCalled()
    const updated = state.sortedChartItems.value.find((e) => e.clientUuid === 'c-9')
    expect(updated?.syncStatus).toBe('pending_delete')
    unmount()
  })

  it('線上路徑送出時連不上伺服器（onNetworkDown）：降級存本機，不強制要求 height/activity_level', async () => {
    mocks.createMetric.mockImplementation(async (_data, options) => {
      await options?.onNetworkDown?.()
      return false
    })
    const { state, unmount } = mountPage()
    await flushPromises()
    state.openDialog()

    await state.handleSubmit({ record_date: '2026-07-25', weight: 70 })
    await waitUntil(() =>
      state.sortedChartItems.value.some((e) => e.syncStatus === 'pending_create'),
    )

    const created = state.sortedChartItems.value.find((e) => e.syncStatus === 'pending_create')
    const onlinePayload = mocks.createMetric.mock.calls[0]?.[0] as CreateBodyMetricData
    expect(onlinePayload.client_uuid).toBeTruthy()
    expect(created?.clientUuid).toBe(onlinePayload.client_uuid)
    expect(created?.item.height).toBeNull()
    expect(state.isDialogVisible.value).toBe(false)
    unmount()
  })

  it('非 PWA standalone：連不上伺服器時不註冊斷線 fallback，讓 API 失敗直接顯示錯誤，不寫入本機', async () => {
    isPwaStandaloneRef.value = false
    mocks.createMetric.mockImplementation(async (_data, options) => {
      // 非 PWA 不該收到 mutationOptions（沒有 onNetworkDown 可呼叫）
      expect(options).toBeUndefined()
      return null
    })
    const { state, unmount } = mountPage()
    await flushPromises()
    state.openDialog()

    await state.handleSubmit({
      record_date: '2026-07-25',
      weight: 70,
      height: 175,
      activity_level: ActivityLevel.MODERATE,
    })
    await flushPromises()

    expect(state.sortedChartItems.value).toHaveLength(0)
    expect(state.isDialogVisible.value).toBe(true)
    unmount()
  })

  it('線上路徑刪除時連不上伺服器：降級走本機刪除排隊', async () => {
    mocks.deleteMetric.mockImplementation(async (_id, options) => {
      await options?.onNetworkDown?.()
      return false
    })
    await offlineDb.bodyMetricMirror.put(mirrorRow({ clientUuid: 'c-9', serverId: 9 }))
    const { state, unmount } = mountPage()
    const entry = await findEntry(state, 'c-9')

    await state.handleDelete(entry)
    await waitUntil(
      () =>
        state.sortedChartItems.value.find((e) => e.clientUuid === 'c-9')?.syncStatus ===
        'pending_delete',
    )

    const updated = state.sortedChartItems.value.find((e) => e.clientUuid === 'c-9')
    expect(updated?.syncStatus).toBe('pending_delete')
    unmount()
  })

  it('非 PWA standalone：刪除連不上伺服器時不註冊斷線 fallback，不排入待同步刪除', async () => {
    isPwaStandaloneRef.value = false
    mocks.deleteMetric.mockImplementation(async (_id, options) => {
      expect(options).toBeUndefined()
      return false
    })
    await offlineDb.bodyMetricMirror.put(mirrorRow({ clientUuid: 'c-9', serverId: 9 }))
    const { state, unmount } = mountPage()
    const entry = await findEntry(state, 'c-9')

    await state.handleDelete(entry)
    await flushPromises()

    const updated = state.sortedChartItems.value.find((e) => e.clientUuid === 'c-9')
    expect(updated?.syncStatus).not.toBe('pending_delete')
    unmount()
  })
})

describe('useBodyMetricPage（cloud 模式：shouldUseLocalMirror = false，一般瀏覽器分頁）', () => {
  function mountCloudPage(ctx: UseBodyMetricReturn): {
    state: UseBodyMetricPageReturn
    unmount: () => void
  } {
    mocks.useBodyMetric.mockReturnValueOnce(ctx)
    let captured: UseBodyMetricPageReturn | null = null
    const wrapper = mount(
      defineComponent({
        setup() {
          captured = useBodyMetricPage()
          return () => h('div')
        },
      }),
    )
    if (!captured) throw new Error('useBodyMetricPage did not initialize')
    return { state: captured, unmount: () => wrapper.unmount() }
  }

  beforeEach(() => {
    mocks.shouldUseLocalMirror.value = false
  })

  it('掛載時呼叫 fetchLatestBodyMetric，不訂閱本地鏡像 liveQuery', async () => {
    const ctx = createOnlineCtx()
    const { unmount } = mountCloudPage(ctx)
    await flushPromises()

    expect(ctx.fetchLatestBodyMetric).toHaveBeenCalledTimes(1)
    unmount()
  })

  it('sortedChartItems 讀 historyCtx.items（API 權威資料），不讀本地鏡像', async () => {
    const ctx = createOnlineCtx()
    ctx.items.value = [
      {
        id: 9,
        client_uuid: 'api-1',
        record_date: '2026-07-20',
        weight: 70,
        height: 175,
        body_fat: null,
        activity_level: ActivityLevel.MODERATE,
        bmr: 1650,
        tdee: 2500,
        goal_type: 'maintain',
        calorie_offset: 0,
        target_calories: 2500,
        updated_at: '2026-07-20T00:00:00Z',
      },
    ]
    await offlineDb.bodyMetricMirror.put(mirrorRow({ clientUuid: 'mirror-only' }))
    const { state, unmount } = mountCloudPage(ctx)
    await flushPromises()

    expect(state.sortedChartItems.value).toHaveLength(1)
    expect(state.sortedChartItems.value[0]?.clientUuid).toBe('api-1')
    expect(state.sortedChartItems.value[0]?.syncStatus).toBe('synced')
    unmount()
  })

  it('latestItem 直接反映 historyCtx.latestItem（伺服器算好的 LOCF），不走本地鏡像計算', async () => {
    const ctx = createOnlineCtx()
    ctx.latestItem.value = {
      id: 9,
      client_uuid: 'api-1',
      record_date: '2026-07-20',
      weight: 70,
      height: 175,
      body_fat: null,
      activity_level: ActivityLevel.MODERATE,
      bmr: 1650,
      tdee: 2500,
      goal_type: 'maintain',
      calorie_offset: 0,
      target_calories: 2500,
      updated_at: '2026-07-20T00:00:00Z',
    }
    const { state, unmount } = mountCloudPage(ctx)
    await flushPromises()

    expect(state.latestItem.value?.weight).toBe(70)
    unmount()
  })

  it('historyLoading／isLatestLoading／isRangeIncomplete 反映 historyCtx 對應欄位', async () => {
    const ctx = createOnlineCtx()
    ctx.loading.value = true
    ctx.isLatestLoading.value = true
    ctx.isRangeIncomplete.value = true
    const { state, unmount } = mountCloudPage(ctx)
    await flushPromises()

    expect(state.historyLoading.value).toBe(true)
    expect(state.isLatestLoading.value).toBe(true)
    expect(state.isRangeIncomplete.value).toBe(true)
    unmount()
  })

  it('handleChartRangeChange 呼叫 historyCtx.setDateRange 並重新拉取 fetchBodyMetrics', async () => {
    const ctx = createOnlineCtx()
    const { state, unmount } = mountCloudPage(ctx)
    await flushPromises()

    await state.handleChartRangeChange({ start: '2026-07-01', end: '2026-07-31' })

    expect(ctx.setDateRange).toHaveBeenCalledWith('2026-07-01', '2026-07-31')
    expect(ctx.fetchBodyMetrics).toHaveBeenCalledTimes(1)
    unmount()
  })

  it('selectedDate 變動時重新呼叫 fetchLatestBodyMetric，並更新 as_of_date', async () => {
    const ctx = createOnlineCtx()
    const { state, unmount } = mountCloudPage(ctx)
    await flushPromises()
    vi.mocked(ctx.fetchLatestBodyMetric).mockClear()

    state.selectedDate.value = '2026-08-01'
    await flushPromises()

    expect(ctx.queryLatestParams.as_of_date).toBe('2026-08-01')
    expect(ctx.fetchLatestBodyMetric).toHaveBeenCalledTimes(1)
    unmount()
  })

  it('新增成功後同時重抓列表與最新一筆摘要，摘要不停在寫入前的值', async () => {
    const ctx = createOnlineCtx()
    mocks.createMetric.mockResolvedValue(bodyMetricItem())
    const { state, unmount } = mountCloudPage(ctx)
    await flushPromises()
    vi.mocked(ctx.fetchBodyMetrics).mockClear()
    vi.mocked(ctx.fetchLatestBodyMetric).mockClear()

    await state.handleSubmit({ record_date: '2026-07-25', weight: 69 })

    expect(ctx.fetchBodyMetrics).toHaveBeenCalledTimes(1)
    expect(ctx.fetchLatestBodyMetric).toHaveBeenCalledTimes(1)
    unmount()
  })

  it('刪除成功後同時重抓列表與最新一筆摘要', async () => {
    const ctx = createOnlineCtx()
    mocks.deleteMetric.mockResolvedValue(true)
    const { state, unmount } = mountCloudPage(ctx)
    await flushPromises()
    vi.mocked(ctx.fetchBodyMetrics).mockClear()
    vi.mocked(ctx.fetchLatestBodyMetric).mockClear()

    await state.handleDelete({
      clientUuid: 'api-1',
      item: bodyMetricItem(),
    } as Parameters<typeof state.handleDelete>[0])

    expect(ctx.fetchBodyMetrics).toHaveBeenCalledTimes(1)
    expect(ctx.fetchLatestBodyMetric).toHaveBeenCalledTimes(1)
    unmount()
  })
})
