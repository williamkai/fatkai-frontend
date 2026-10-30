import 'fake-indexeddb/auto'

import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import piniaPluginPersistedstate from 'pinia-plugin-persistedstate'
import { defineComponent, h, ref, type Ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { AppError } from '@/core/http/errors'
import { offlineDb } from '@/offline/storage/db'
import { SystemModuleCode } from '@/core/types'
import { useAuthStore } from '@/stores/auth'
import { useSyncSettingsStore } from '@/stores/syncSettings'
import type { OfflineWorkoutSessionInput } from '../offline/types'
import { useWorkoutLogSync, type UseWorkoutLogSyncReturn } from './useWorkoutLogSync'

const mocks = vi.hoisted(() => ({
  create: vi.fn(),
  update: vi.fn(),
  delete: vi.fn(),
  getById: vi.fn(),
  error: vi.fn(),
  showComposableApiErrorToast: vi.fn(),
  syncFromServer: vi.fn(),
  resolveExerciseServerId: vi.fn(),
}))

let isOnlineRef: Ref<boolean> = ref(true)
// 預設模擬 PWA standalone：既有情境測的是 PWA 裝置的離線降級行為；非 PWA 強制走線上路徑
// 的行為另外用獨立測試涵蓋。
let isPwaStandaloneRef: Ref<boolean> = ref(true)

vi.mock('../api', () => ({
  workoutLogAPI: {
    create: mocks.create,
    update: mocks.update,
    delete: mocks.delete,
    getById: mocks.getById,
    list: vi.fn(),
    sync: vi.fn(),
  },
}))

vi.mock('../offline/pullSync', () => ({
  syncFromServer: mocks.syncFromServer,
}))

vi.mock('@/features/exercise-library/offline/pushQueue', () => ({
  resolveExerciseServerId: mocks.resolveExerciseServerId,
}))

vi.mock('@/core/device/useOnlineStatus', () => ({
  useOnlineStatus: () => ({ isOnline: isOnlineRef }),
}))

vi.mock('@/core/device/useIsPwaStandalone', () => ({
  useIsPwaStandalone: () => ({ isPwaStandalone: isPwaStandaloneRef }),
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

const INPUT_CASE_A: OfflineWorkoutSessionInput = {
  title: '腿部訓練',
  note: null,
  startTime: '2026-07-25T04:00:00Z',
  endTime: '2026-07-25T05:00:00Z',
  sets: [
    {
      exerciseServerId: 3,
      exerciseClientUuid: null,
      exerciseName: '深蹲',
      exercisePart: '腿',
      weight: 60,
      reps: 8,
      rpe: 8,
      restSeconds: 90,
    },
  ],
}

const INPUT_CASE_B: OfflineWorkoutSessionInput = {
  title: '背部訓練',
  note: null,
  startTime: '2026-07-26T04:00:00Z',
  endTime: '2026-07-26T05:00:00Z',
  sets: [
    {
      exerciseServerId: null,
      exerciseClientUuid: 'ex-custom',
      exerciseName: '自訂划船',
      exercisePart: '背',
      weight: 40,
      reps: 10,
      rpe: null,
      restSeconds: null,
    },
  ],
}

const SERVER_RESPONSE = {
  id: 1,
  client_uuid: 'server-uuid',
  user_id: 1,
  title: '腿部訓練',
  note: null,
  start_time: '2026-07-25T04:00:00Z',
  end_time: '2026-07-25T05:00:00Z',
  total_volume: 480,
  duration_minutes: 60,
  sets: [
    {
      id: 10,
      session_id: 1,
      exercise_id: 3,
      set_order: 0,
      weight: 60,
      reps: 8,
      rpe: 8,
      rest_seconds: 90,
      exercise_name: '深蹲',
      exercise_part: '腿',
    },
  ],
  updated_at: '2026-07-25T05:00:00Z',
}

interface MountedSync {
  state: UseWorkoutLogSyncReturn
  unmount: () => void
}

function mountSync(): MountedSync {
  let captured: UseWorkoutLogSyncReturn | null = null
  const wrapper = mount(
    defineComponent({
      setup() {
        captured = useWorkoutLogSync()
        return () => h('div')
      },
    }),
  )
  if (!captured) throw new Error('useWorkoutLogSync did not initialize')
  return { state: captured, unmount: () => wrapper.unmount() }
}

describe('useWorkoutLogSync', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    await offlineDb.workoutSessionMirror.clear()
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
        active_modules: [SystemModuleCode.WORKOUT_LOG],
      },
    } as never)
    // 同步偏好精靈跑完前預設關閉；這裡測的是同步機制本身，比照使用者已經開啟同步的前提設定。
    useSyncSettingsStore().setSyncEnabled(SystemModuleCode.WORKOUT_LOG, true)

    mocks.create.mockResolvedValue({ result: true, data: SERVER_RESPONSE })
    mocks.update.mockResolvedValue({ result: true, data: SERVER_RESPONSE })
    mocks.delete.mockResolvedValue({ result: true, data: true })
    mocks.syncFromServer.mockResolvedValue(undefined)
    mocks.resolveExerciseServerId.mockResolvedValue(30)
  })

  it('帶同一個 clientUuid 重送 createOffline 只會有一筆草稿', async () => {
    const { state, unmount } = mountSync()
    await flushPromises()

    await state.createOffline(INPUT_CASE_A, 'fixed-client-uuid')
    await state.createOffline(INPUT_CASE_A, 'fixed-client-uuid')
    await flushPromises()

    const rows = await offlineDb.workoutSessionMirror.toArray()
    expect(rows.map((row) => row.clientUuid)).toEqual(['fixed-client-uuid'])
    unmount()
  })

  it('createOffline 寫入本機草稿，同步成功後原地標成 synced（不刪除），並觸發 pull sync', async () => {
    const { state, unmount } = mountSync()
    await flushPromises()

    await state.createOffline(INPUT_CASE_A)
    await flushPromises()
    expect(state.drafts.value).toHaveLength(1)
    const clientUuid = state.drafts.value[0]?.clientUuid as string

    await state.syncNow()
    await flushPromises()

    expect(mocks.create).toHaveBeenCalledWith(
      expect.objectContaining({
        title: '腿部訓練',
        sets: [expect.objectContaining({ exercise_id: 3, weight: 60, reps: 8 })],
        client_uuid: expect.any(String),
      }),
    )
    expect(state.drafts.value).toHaveLength(0)
    const mirrorRow = await offlineDb.workoutSessionMirror.get(clientUuid)
    expect(mirrorRow?.syncStatus).toBe('synced')
    expect(mirrorRow?.serverId).toBe(1)
    expect(mocks.syncFromServer).toHaveBeenCalled()
    unmount()
  })

  it('案例 B（自訂動作尚未推送）：push 前先呼叫 resolveExerciseServerId 解析伺服器 id', async () => {
    const { state, unmount } = mountSync()
    await flushPromises()
    await state.createOffline(INPUT_CASE_B)

    await state.syncNow()

    expect(mocks.resolveExerciseServerId).toHaveBeenCalledWith('ex-custom')
    expect(mocks.create).toHaveBeenCalledWith(
      expect.objectContaining({ sets: [expect.objectContaining({ exercise_id: 30 })] }),
    )
    unmount()
  })

  it('案例 B 解析失敗（回傳 null）：整包放棄這次 push，不呼叫 create，留待下次重試', async () => {
    mocks.resolveExerciseServerId.mockResolvedValueOnce(null)
    const { state, unmount } = mountSync()
    await flushPromises()
    await state.createOffline(INPUT_CASE_B)

    await state.syncNow()

    expect(mocks.create).not.toHaveBeenCalled()
    expect(state.drafts.value).toHaveLength(1)
    expect(state.drafts.value[0]?.syncStatus).toBe('pending_create')
    unmount()
  })

  it('離線時 syncNow 為 no-op，也不觸發 pull sync', async () => {
    isOnlineRef.value = false
    const { state, unmount } = mountSync()
    await flushPromises()
    await state.createOffline(INPUT_CASE_A)

    await state.syncNow()

    expect(mocks.create).not.toHaveBeenCalled()
    expect(mocks.syncFromServer).not.toHaveBeenCalled()
    expect(state.drafts.value).toHaveLength(1)
    unmount()
  })

  it('關閉該模組同步開關時 syncNow 為 no-op', async () => {
    useSyncSettingsStore().setSyncEnabled(SystemModuleCode.WORKOUT_LOG, false)
    const { state, unmount } = mountSync()
    await flushPromises()
    await state.createOffline(INPUT_CASE_A)

    await state.syncNow()

    expect(mocks.create).not.toHaveBeenCalled()
    unmount()
  })

  it('非 PWA standalone：即使離線且同步開關關閉，shouldUseOnlinePath 仍強制為 true', async () => {
    isOnlineRef.value = false
    isPwaStandaloneRef.value = false
    useSyncSettingsStore().setSyncEnabled(SystemModuleCode.WORKOUT_LOG, false)
    const { state, unmount } = mountSync()

    expect(state.shouldUseOnlinePath.value).toBe(true)
    unmount()
  })

  it('403 權限不足：標記 blocked，可用 retryBlocked 手動重試', async () => {
    mocks.create.mockRejectedValueOnce(
      new AppError({ message: '權限不足', code: 'AUTH_ACCESS_DENIED', status: 403, handled: true }),
    )
    const { state, unmount } = mountSync()
    await flushPromises()
    await state.createOffline(INPUT_CASE_A)

    await state.syncNow()
    expect(state.drafts.value[0]?.syncStatus).toBe('blocked')

    const clientUuid = state.drafts.value[0]?.clientUuid as string
    await state.retryBlocked(clientUuid)

    expect(mocks.create).toHaveBeenCalledTimes(2)
    expect(state.drafts.value).toHaveLength(0)
    unmount()
  })

  it('撤權後即使同步偏好仍開啟，手動同步也不推送本機草稿、不拉取', async () => {
    const { state, unmount } = mountSync()
    await flushPromises()
    await state.createOffline(INPUT_CASE_A)
    mocks.syncFromServer.mockClear()
    useAuthStore().mergeSessionUser({ active_modules: [] })

    await state.syncNow()

    expect(mocks.create).not.toHaveBeenCalled()
    expect(mocks.syncFromServer).not.toHaveBeenCalled()
    expect(state.drafts.value).toHaveLength(1) // 草稿保留在本機
    unmount()
  })

  it('已同步紀錄的刪除被 403 擋下後，retryBlocked 仍重送刪除，不能轉成更新', async () => {
    mocks.delete.mockRejectedValueOnce(
      new AppError({ message: '權限不足', code: 'AUTH_ACCESS_DENIED', status: 403, handled: true }),
    )
    mocks.delete.mockResolvedValueOnce({ result: true, data: true })
    const { state, unmount } = mountSync()
    await flushPromises()
    await offlineDb.workoutSessionMirror.put({
      clientUuid: 'w-1',
      serverId: 10,
      ...INPUT_CASE_A,
      syncStatus: 'pending_delete',
    })
    await state.refreshDrafts()

    await state.syncNow()
    expect(state.drafts.value[0]?.syncStatus).toBe('blocked')

    await state.retryBlocked('w-1')

    expect(mocks.delete).toHaveBeenCalledTimes(2)
    expect(mocks.update).not.toHaveBeenCalled()
    expect(await offlineDb.workoutSessionMirror.get('w-1')).toBeUndefined()
    unmount()
  })

  it('離線失敗（status 0）中止整個佇列，不重複跳訊息，也不觸發 pull sync', async () => {
    mocks.create.mockRejectedValue(
      new AppError({ message: '無法連線到伺服器', code: 'UNKNOWN', status: 0, handled: true }),
    )
    const { state, unmount } = mountSync()
    await flushPromises()
    mocks.syncFromServer.mockClear()
    await state.createOffline({ ...INPUT_CASE_A, startTime: '2026-07-25T04:00:00Z' })
    await state.createOffline({ ...INPUT_CASE_A, startTime: '2026-07-26T04:00:00Z' })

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
    await state.createOffline(INPUT_CASE_A)
    const clientUuid = state.drafts.value[0]?.clientUuid as string
    await offlineDb.workoutSessionMirror.update(clientUuid, {
      serverId: 42,
      syncStatus: 'pending_update',
    })
    await state.refreshDrafts()
    const notFound = new AppError({
      message: 'not found',
      code: 'RES_NOT_FOUND',
      status: 404,
      handled: true,
    })
    mocks.update.mockRejectedValueOnce(notFound)
    mocks.getById.mockRejectedValueOnce(notFound)

    await state.syncNow()

    expect(state.drafts.value).toHaveLength(0)
    expect(await offlineDb.workoutSessionMirror.get(clientUuid)).toBeUndefined()
    expect(mocks.showComposableApiErrorToast).not.toHaveBeenCalled()
    unmount()
  })

  it('deleteOffline 對已同步過的草稿改為 pending_delete，syncNow 呼叫 DELETE 後從鏡像整列移除', async () => {
    const { state, unmount } = mountSync()
    await flushPromises()
    await state.createOffline(INPUT_CASE_A)
    const clientUuid = state.drafts.value[0]?.clientUuid as string
    await offlineDb.workoutSessionMirror.update(clientUuid, { serverId: 42 })
    await state.refreshDrafts()

    await state.deleteOffline(clientUuid)
    expect(state.drafts.value[0]?.syncStatus).toBe('pending_delete')

    await state.syncNow()

    expect(mocks.delete).toHaveBeenCalledWith(42)
    expect(state.drafts.value).toHaveLength(0)
    expect(await offlineDb.workoutSessionMirror.get(clientUuid)).toBeUndefined()
    unmount()
  })

  it('pending_delete 但從未有 serverId：直接本機移除，不呼叫 DELETE API', async () => {
    const { state, unmount } = mountSync()
    await flushPromises()
    await state.createOffline(INPUT_CASE_A)
    const clientUuid = state.drafts.value[0]?.clientUuid as string
    await offlineDb.workoutSessionMirror.update(clientUuid, { syncStatus: 'pending_delete' })
    await state.refreshDrafts()

    await state.syncNow()

    expect(mocks.delete).not.toHaveBeenCalled()
    expect(await offlineDb.workoutSessionMirror.get(clientUuid)).toBeUndefined()
    unmount()
  })

  it('isOnline 由 false 轉 true 時不會自動觸發同步（背景同步統一由 syncOrchestrator 負責）', async () => {
    isOnlineRef.value = false
    const { state, unmount } = mountSync()
    await flushPromises()
    await state.createOffline(INPUT_CASE_A)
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
