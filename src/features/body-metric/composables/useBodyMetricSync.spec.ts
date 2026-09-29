import 'fake-indexeddb/auto'

import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import piniaPluginPersistedstate from 'pinia-plugin-persistedstate'
import { defineComponent, h, ref, type Ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { AppError } from '@/core/http/errors'
import { offlineDb } from '@/offline/storage/db'
import { SystemModuleCode } from '@/core/types'
import { ActivityLevel } from '@/features/body-metric/types'
import { useAuthStore } from '@/stores/auth'
import { useSyncSettingsStore } from '@/stores/syncSettings'
import type { OfflineBodyMetricInput } from '../offline/types'
import { useBodyMetricSync, type UseBodyMetricSyncReturn } from './useBodyMetricSync'

const mocks = vi.hoisted(() => ({
  create: vi.fn(),
  update: vi.fn(),
  delete: vi.fn(),
  error: vi.fn(),
  showComposableApiErrorToast: vi.fn(),
  syncFromServer: vi.fn(),
}))

let isOnlineRef: Ref<boolean> = ref(true)
// 預設模擬 PWA standalone：這份測試涵蓋的既有情境本來就是在測 PWA 裝置的離線降級行為，
// 非 PWA 強制走線上路徑（不看 isOnline/isSyncEnabled）的行為另外用獨立測試涵蓋。
let isPwaStandaloneRef: Ref<boolean> = ref(true)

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

vi.mock('../offline/pullSync', () => ({
  syncFromServer: mocks.syncFromServer,
}))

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

vi.mock('@/core/ui/appErrorFeedback', () => ({
  showComposableApiErrorToast: mocks.showComposableApiErrorToast,
}))

vi.mock('element-plus', () => ({
  ElMessage: {
    error: mocks.error,
    success: vi.fn(),
    warning: vi.fn(),
  },
}))

const INPUT: OfflineBodyMetricInput = {
  recordDate: '2026-07-31',
  weight: 70,
  height: 175,
  bodyFat: 18,
  activityLevel: ActivityLevel.MODERATE,
}

const SERVER_RESPONSE = {
  id: 1,
  client_uuid: 'server-uuid',
  record_date: '2026-07-31',
  weight: 70,
  height: 175,
  body_fat: 18,
  activity_level: ActivityLevel.MODERATE,
  bmr: 1650,
  tdee: 2550,
  goal_type: 'cut',
  calorie_offset: -500,
  target_calories: 2050,
  updated_at: '2026-07-31T00:00:00Z',
}

interface MountedSync {
  state: UseBodyMetricSyncReturn
  unmount: () => void
}

function mountSync(): MountedSync {
  let captured: UseBodyMetricSyncReturn | null = null
  const wrapper = mount(
    defineComponent({
      setup() {
        captured = useBodyMetricSync()
        return () => h('div')
      },
    }),
  )
  if (!captured) throw new Error('useBodyMetricSync did not initialize')
  return { state: captured, unmount: () => wrapper.unmount() }
}

describe('useBodyMetricSync', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    await offlineDb.bodyMetricMirror.clear()
    isOnlineRef = ref(true)
    isPwaStandaloneRef = ref(true)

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

    mocks.create.mockResolvedValue({ result: true, data: SERVER_RESPONSE })
    mocks.update.mockResolvedValue({ result: true, data: SERVER_RESPONSE })
    mocks.delete.mockResolvedValue({ result: true, data: true })
    mocks.syncFromServer.mockResolvedValue(undefined)
  })

  it('mount 時載入 profileSnapshot 快取', async () => {
    const { state, unmount } = mountSync()
    await flushPromises()

    expect(state.profileSnapshot.value).toEqual(
      expect.objectContaining({ gender: 'M', birthday: '1994-08-20' }),
    )
    unmount()
  })

  it('createOffline 寫入本機草稿，同步成功後原地標成 synced（不刪除），並觸發 pull sync', async () => {
    const { state, unmount } = mountSync()
    await flushPromises()

    await state.createOffline(INPUT)
    await flushPromises()
    expect(state.drafts.value).toHaveLength(1)
    const clientUuid = state.drafts.value[0]?.clientUuid as string

    await state.syncNow()
    await flushPromises()

    expect(mocks.create).toHaveBeenCalledWith(
      expect.objectContaining({ record_date: '2026-07-31', client_uuid: expect.any(String) }),
    )
    // pending 清單清空（已變成 synced），但鏡像裡這筆還在，不是被刪除
    expect(state.drafts.value).toHaveLength(0)
    const mirrorRow = await offlineDb.bodyMetricMirror.get(clientUuid)
    expect(mirrorRow?.syncStatus).toBe('synced')
    expect(mirrorRow?.serverId).toBe(1)
    expect(mocks.syncFromServer).toHaveBeenCalled()
    unmount()
  })

  it('離線時 syncNow 為 no-op，也不觸發 pull sync', async () => {
    isOnlineRef.value = false
    const { state, unmount } = mountSync()
    await flushPromises()
    await state.createOffline(INPUT)

    await state.syncNow()

    expect(mocks.create).not.toHaveBeenCalled()
    expect(mocks.syncFromServer).not.toHaveBeenCalled()
    expect(state.drafts.value).toHaveLength(1)
    unmount()
  })

  it('關閉該模組同步開關時 syncNow 為 no-op', async () => {
    useSyncSettingsStore().setSyncEnabled(SystemModuleCode.BODY_METRIC, false)
    const { state, unmount } = mountSync()
    await flushPromises()
    await state.createOffline(INPUT)

    await state.syncNow()

    expect(mocks.create).not.toHaveBeenCalled()
    unmount()
  })

  it('非 PWA standalone：即使離線且同步開關關閉，shouldUseOnlinePath 仍強制為 true（一律走線上路徑，不 fallback 寫本地）', async () => {
    isOnlineRef.value = false
    isPwaStandaloneRef.value = false
    useSyncSettingsStore().setSyncEnabled(SystemModuleCode.BODY_METRIC, false)
    const { state, unmount } = mountSync()

    expect(state.shouldUseOnlinePath.value).toBe(true)
    unmount()
  })

  it('409 衝突：標記 conflict，不移除草稿，不重複跳全域錯誤訊息', async () => {
    mocks.create.mockRejectedValueOnce(
      new AppError({ message: '此日期已有紀錄', code: 'RES_CONFLICT', status: 409, handled: true }),
    )
    const { state, unmount } = mountSync()
    await flushPromises()
    await state.createOffline(INPUT)

    await state.syncNow()

    expect(state.drafts.value[0]?.syncStatus).toBe('conflict')
    expect(mocks.showComposableApiErrorToast).not.toHaveBeenCalled()
    unmount()
  })

  it('403 權限不足：標記 blocked，可用 retryBlocked 手動重試', async () => {
    mocks.create.mockRejectedValueOnce(
      new AppError({ message: '權限不足', code: 'AUTH_ACCESS_DENIED', status: 403, handled: true }),
    )
    const { state, unmount } = mountSync()
    await flushPromises()
    await state.createOffline(INPUT)

    await state.syncNow()
    expect(state.drafts.value[0]?.syncStatus).toBe('blocked')

    const clientUuid = state.drafts.value[0]?.clientUuid as string
    await state.retryBlocked(clientUuid)

    expect(mocks.create).toHaveBeenCalledTimes(2)
    expect(state.drafts.value).toHaveLength(0)
    unmount()
  })

  it('離線失敗（status 0）中止整個佇列，不重複跳訊息，也不觸發 pull sync', async () => {
    mocks.create.mockRejectedValue(
      new AppError({ message: '無法連線到伺服器', code: 'UNKNOWN', status: 0, handled: true }),
    )
    const { state, unmount } = mountSync()
    await flushPromises()
    mocks.syncFromServer.mockClear()
    await state.createOffline({ ...INPUT, recordDate: '2026-07-29' })
    await state.createOffline({ ...INPUT, recordDate: '2026-07-30' })

    await state.syncNow()

    expect(mocks.create).toHaveBeenCalledTimes(1)
    expect(state.drafts.value.every((d) => d.syncStatus === 'pending_create')).toBe(true)
    expect(mocks.showComposableApiErrorToast).not.toHaveBeenCalled()
    expect(mocks.syncFromServer).not.toHaveBeenCalled()
    unmount()
  })

  it('pending_update 遇到 404：視為已被其他裝置刪除，靜默移除', async () => {
    const { state, unmount } = mountSync()
    await flushPromises()
    await state.createOffline(INPUT)
    const clientUuid = state.drafts.value[0]?.clientUuid as string
    await offlineDb.bodyMetricMirror.update(clientUuid, {
      serverId: 42,
      syncStatus: 'pending_update',
    })
    await state.refreshDrafts()
    mocks.update.mockRejectedValueOnce(
      new AppError({ message: 'not found', code: 'RES_NOT_FOUND', status: 404, handled: true }),
    )

    await state.syncNow()

    expect(state.drafts.value).toHaveLength(0)
    expect(await offlineDb.bodyMetricMirror.get(clientUuid)).toBeUndefined()
    expect(mocks.showComposableApiErrorToast).not.toHaveBeenCalled()
    unmount()
  })

  it('deleteOffline 對已同步過的草稿改為 pending_delete，syncNow 呼叫 DELETE 後從鏡像整列移除', async () => {
    const { state, unmount } = mountSync()
    await flushPromises()
    await state.createOffline(INPUT)
    const clientUuid = state.drafts.value[0]?.clientUuid as string
    await offlineDb.bodyMetricMirror.update(clientUuid, { serverId: 42 })
    await state.refreshDrafts()

    await state.deleteOffline(clientUuid)
    expect(state.drafts.value[0]?.syncStatus).toBe('pending_delete')

    await state.syncNow()

    expect(mocks.delete).toHaveBeenCalledWith(42)
    expect(state.drafts.value).toHaveLength(0)
    expect(await offlineDb.bodyMetricMirror.get(clientUuid)).toBeUndefined()
    unmount()
  })

  it('L-074：本機鏡像沒有這筆（例如剛由 API 顯示、尚未 pull 到本機）時，updateOffline／deleteOffline 回傳 false，讓呼叫端不要謊報已排隊', async () => {
    const { state, unmount } = mountSync()
    await flushPromises()

    await expect(state.updateOffline('not-in-mirror', INPUT)).resolves.toBe(false)
    await expect(state.deleteOffline('not-in-mirror')).resolves.toBe(false)
    unmount()
  })

  it('L-074：本機有這筆時 updateOffline／deleteOffline 回傳 true', async () => {
    const { state, unmount } = mountSync()
    await flushPromises()
    await state.createOffline(INPUT)
    const clientUuid = state.drafts.value[0]?.clientUuid as string

    await expect(state.updateOffline(clientUuid, INPUT)).resolves.toBe(true)
    await expect(state.deleteOffline(clientUuid)).resolves.toBe(true)
    unmount()
  })

  it('isOnline 由 false 轉 true 時不會自動觸發同步（背景同步統一由 syncOrchestrator 負責）', async () => {
    isOnlineRef.value = false
    const { state, unmount } = mountSync()
    await flushPromises()
    await state.createOffline(INPUT)
    await flushPromises()
    expect(mocks.create).not.toHaveBeenCalled()

    isOnlineRef.value = true
    await flushPromises()
    await flushPromises()

    expect(mocks.create).not.toHaveBeenCalled()

    await state.syncNow()
    expect(mocks.create).toHaveBeenCalled()
    unmount()
  })
})
