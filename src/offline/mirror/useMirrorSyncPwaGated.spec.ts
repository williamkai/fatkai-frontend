import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createPinia, disposePinia, setActivePinia, type Pinia } from 'pinia'
import { defineComponent, h, ref, type Ref } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { AppError } from '@/core/http/errors'
import { SystemModuleCode } from '@/core/types'
import { useAuthStore } from '@/stores/auth'
import { useServerAvailabilityStore } from '@/stores/serverAvailability'
import { useSyncSettingsStore } from '@/stores/syncSettings'
import {
  useMirrorSyncPwaGated,
  type MirrorSyncRecord,
  type UseMirrorSyncPwaGatedConfig,
  type UseMirrorSyncPwaGatedReturn,
} from './useMirrorSyncPwaGated'

type SyncStatus = 'pending_create' | 'pending_update' | 'pending_delete' | 'blocked'

interface TestRecord extends MirrorSyncRecord {
  syncStatus: SyncStatus
}

type Config = UseMirrorSyncPwaGatedConfig<TestRecord, SyncStatus>
type PushResult = Awaited<ReturnType<Config['pushAllPending']>>

const messages = vi.hoisted(() => ({
  error: vi.fn<(message: string) => void>(),
  warning: vi.fn<(message: string) => void>(),
}))

vi.mock('element-plus', () => ({ ElMessage: messages }))

let isOnlineRef: Ref<boolean> = ref(true)
let isPwaStandaloneRef: Ref<boolean> = ref(true)

vi.mock('@/core/device/useOnlineStatus', () => ({
  useOnlineStatus: () => ({ isOnline: isOnlineRef }),
}))

vi.mock('@/core/device/useIsPwaStandalone', () => ({
  useIsPwaStandalone: () => ({ isPwaStandalone: isPwaStandaloneRef }),
}))

const listPending = vi.fn<Config['listPending']>()
const setStatus = vi.fn<Config['setStatus']>()
const pushAllPending = vi.fn<Config['pushAllPending']>()
const syncFromServer = vi.fn<Config['syncFromServer']>()
const config: Config = {
  module: SystemModuleCode.BODY_METRIC,
  listPending,
  setStatus,
  pushAllPending,
  syncFromServer,
}

function row(overrides: Partial<TestRecord> = {}): TestRecord {
  return {
    clientUuid: 'draft-1',
    serverId: null,
    syncStatus: 'blocked',
    ...overrides,
  }
}

function mountSync(): UseMirrorSyncPwaGatedReturn<TestRecord> {
  let captured: UseMirrorSyncPwaGatedReturn<TestRecord> | null = null
  mount(
    defineComponent({
      setup() {
        captured = useMirrorSyncPwaGated(config)
        return () => h('div')
      },
    }),
  )
  if (!captured) throw new Error('useMirrorSyncPwaGated did not initialize')
  return captured
}

enableAutoUnmount(afterEach)

describe('useMirrorSyncPwaGated', () => {
  let pinia: Pinia

  beforeEach(() => {
    vi.resetAllMocks()
    localStorage.clear()
    isOnlineRef = ref(true)
    isPwaStandaloneRef = ref(true)
    pinia = createPinia()
    setActivePinia(pinia)
    useAuthStore().loginSuccess({
      user: {
        id: 1,
        user_uuid: 'u-1',
        username: 'demo',
        nickname: null,
        role_name: 'user',
        gender: 'M',
        active_modules: [SystemModuleCode.BODY_METRIC],
      },
    })
    useSyncSettingsStore().setSyncEnabled(SystemModuleCode.BODY_METRIC, true)
    listPending.mockResolvedValue([])
    setStatus.mockResolvedValue(undefined)
    pushAllPending.mockResolvedValue({ networkDown: false })
    syncFromServer.mockResolvedValue(undefined)
  })

  afterEach(() => {
    disposePinia(pinia)
    localStorage.clear()
    vi.restoreAllMocks()
  })

  it('mount 載入草稿與 pendingCount；手動 refresh 更新清單，恢復連線不自動同步', async () => {
    const draft = row()
    listPending.mockResolvedValueOnce([draft])
    const state = mountSync()
    await flushPromises()

    expect(listPending).toHaveBeenCalledTimes(1)
    expect(state.drafts.value).toEqual([draft])
    expect(state.pendingCount.value).toBe(1)
    await state.refreshDrafts()
    expect(state.drafts.value).toEqual([])
    expect(state.pendingCount.value).toBe(0)

    isOnlineRef.value = false
    await flushPromises()
    isOnlineRef.value = true
    await flushPromises()
    expect(pushAllPending).not.toHaveBeenCalled()
    expect(syncFromServer).not.toHaveBeenCalled()
  })

  it.each(['offline', 'sync-disabled', 'server-unavailable'] as const)(
    'PWA 在 %s 時保留草稿且略過同步；條件恢復後重新允許線上路徑',
    async (reason) => {
      const draft = row()
      listPending.mockResolvedValue([draft])
      const state = mountSync()
      await flushPromises()
      expect(state.shouldUseOnlinePath.value).toBe(true)

      if (reason === 'offline') isOnlineRef.value = false
      if (reason === 'sync-disabled') {
        useSyncSettingsStore().setSyncEnabled(SystemModuleCode.BODY_METRIC, false)
      }
      if (reason === 'server-unavailable') {
        useServerAvailabilityStore().markServerUnavailable()
      }

      expect(state.shouldUseOnlinePath.value).toBe(false)
      expect(state.isOnline.value).toBe(reason !== 'offline')
      expect(state.isSyncEnabled.value).toBe(reason !== 'sync-disabled')
      await state.syncNow()
      expect(state.drafts.value).toEqual([draft])
      expect(state.isSyncing.value).toBe(false)
      expect(pushAllPending).not.toHaveBeenCalled()
      expect(syncFromServer).not.toHaveBeenCalled()

      isOnlineRef.value = true
      useSyncSettingsStore().setSyncEnabled(SystemModuleCode.BODY_METRIC, true)
      useServerAvailabilityStore().markServerAvailable()
      expect(state.shouldUseOnlinePath.value).toBe(true)
    },
  )

  it('非 PWA 即使離線、同步關閉且伺服器不可用，仍使用線上路徑', async () => {
    isPwaStandaloneRef.value = false
    isOnlineRef.value = false
    useSyncSettingsStore().setSyncEnabled(SystemModuleCode.BODY_METRIC, false)
    useServerAvailabilityStore().markServerUnavailable()
    const state = mountSync()
    await flushPromises()

    expect(state.shouldUseOnlinePath.value).toBe(true)
    await state.syncNow()
    expect(pushAllPending).toHaveBeenCalledTimes(1)
    expect(syncFromServer).toHaveBeenCalledTimes(1)
  })

  it('模組被撤權後保留草稿，不推送也不拉取', async () => {
    const draft = row()
    listPending.mockResolvedValue([draft])
    const state = mountSync()
    await flushPromises()
    useAuthStore().mergeSessionUser({ active_modules: [] })

    await state.syncNow()

    expect(state.drafts.value).toEqual([draft])
    expect(pushAllPending).not.toHaveBeenCalled()
    expect(syncFromServer).not.toHaveBeenCalled()
    expect(listPending).toHaveBeenCalledTimes(1)
  })

  it('同步中阻擋重複呼叫，依序 push、pull、刷新草稿，完成後解除 loading', async () => {
    listPending.mockResolvedValueOnce([row()])
    const state = mountSync()
    await flushPromises()
    const phases: string[] = []
    let finishPush!: (result: PushResult) => void
    const pendingPush = new Promise<PushResult>((resolve) => {
      finishPush = resolve
    })
    pushAllPending.mockImplementationOnce(() => {
      phases.push('push')
      return pendingPush
    })
    syncFromServer.mockImplementationOnce(async () => {
      phases.push('pull')
    })
    listPending.mockImplementationOnce(async () => {
      phases.push('refresh')
      return []
    })

    const syncing = state.syncNow()
    try {
      expect(state.isSyncing.value).toBe(true)
      await state.syncNow()
      expect(pushAllPending).toHaveBeenCalledTimes(1)
      expect(syncFromServer).not.toHaveBeenCalled()
      expect(listPending).toHaveBeenCalledTimes(1)
    } finally {
      finishPush({ networkDown: false })
      await syncing
    }

    expect(phases).toEqual(['push', 'pull', 'refresh'])
    expect(state.drafts.value).toEqual([])
    expect(state.pendingCount.value).toBe(0)
    expect(state.isSyncing.value).toBe(false)
  })

  it('推送回傳 notice 時只顯示一次 warning，仍拉取並更新待同步清單', async () => {
    pushAllPending.mockResolvedValue({ networkDown: false, notice: '部分草稿需要先處理衝突' })
    const state = mountSync()
    await flushPromises()

    await state.syncNow()

    expect(messages.warning).toHaveBeenCalledExactlyOnceWith('部分草稿需要先處理衝突')
    expect(messages.error).not.toHaveBeenCalled()
    expect(syncFromServer).toHaveBeenCalledTimes(1)
    expect(listPending).toHaveBeenCalledTimes(2)
    expect(state.isSyncing.value).toBe(false)
  })

  it('推送拋出未處理的 API 錯誤時顯示一次錯誤，仍拉取與刷新草稿', async () => {
    const draft = row()
    listPending.mockResolvedValue([draft])
    pushAllPending.mockRejectedValue(
      new AppError({ message: '推送失敗', code: 'UNKNOWN', status: 500, handled: false }),
    )
    const state = mountSync()
    await flushPromises()

    await expect(state.syncNow()).resolves.toBeUndefined()

    expect(messages.error).toHaveBeenCalledExactlyOnceWith('推送失敗')
    expect(syncFromServer).toHaveBeenCalledTimes(1)
    expect(listPending).toHaveBeenCalledTimes(2)
    expect(state.drafts.value).toEqual([draft])
    expect(state.isSyncing.value).toBe(false)
  })

  it('推送回報 networkDown 時略過 pull、標記伺服器不可用並保留草稿', async () => {
    const draft = row()
    listPending.mockResolvedValue([draft])
    pushAllPending.mockResolvedValue({ networkDown: true })
    const state = mountSync()
    await flushPromises()

    await state.syncNow()

    expect(syncFromServer).not.toHaveBeenCalled()
    expect(useServerAvailabilityStore().isServerAvailable).toBe(false)
    expect(state.shouldUseOnlinePath.value).toBe(false)
    expect(state.drafts.value).toEqual([draft])
    expect(listPending).toHaveBeenCalledTimes(2)
    expect(messages.error).not.toHaveBeenCalled()
    expect(state.isSyncing.value).toBe(false)
  })

  it.each([false, true])(
    'pull 的一般 API 錯誤 handled=%s：只對未處理錯誤顯示訊息，伺服器仍可用',
    async (handled) => {
      syncFromServer.mockRejectedValue(
        new AppError({ message: '拉取失敗', code: 'UNKNOWN', status: 500, handled }),
      )
      const state = mountSync()
      await flushPromises()

      await expect(state.syncNow()).resolves.toBeUndefined()

      if (handled) expect(messages.error).not.toHaveBeenCalled()
      else expect(messages.error).toHaveBeenCalledExactlyOnceWith('拉取失敗')
      expect(useServerAvailabilityStore().isServerAvailable).toBe(true)
      expect(listPending).toHaveBeenCalledTimes(2)
      expect(state.isSyncing.value).toBe(false)
    },
  )

  it.each([0, 502, 503, 504])(
    'pull 遇到連線錯誤 status=%s：標記伺服器不可用，不重複顯示錯誤，仍刷新草稿',
    async (status) => {
      syncFromServer.mockRejectedValue(
        new AppError({ message: 'Network Error', code: 'UNKNOWN', status, handled: true }),
      )
      const state = mountSync()
      await flushPromises()

      await state.syncNow()

      expect(useServerAvailabilityStore().isServerAvailable).toBe(false)
      expect(state.shouldUseOnlinePath.value).toBe(false)
      expect(messages.error).not.toHaveBeenCalled()
      expect(listPending).toHaveBeenCalledTimes(2)
      expect(state.isSyncing.value).toBe(false)
    },
  )

  it('同步後刷新草稿失敗會向呼叫端拋錯並解除 loading，下一次同步可重試', async () => {
    const draft = row()
    listPending.mockResolvedValueOnce([draft])
    const state = mountSync()
    await flushPromises()
    const error = new Error('IndexedDB read failed')
    listPending.mockRejectedValueOnce(error)

    await expect(state.syncNow()).rejects.toBe(error)

    expect(state.isSyncing.value).toBe(false)
    expect(state.drafts.value).toEqual([draft])
    await state.syncNow()
    expect(pushAllPending).toHaveBeenCalledTimes(2)
    expect(state.drafts.value).toEqual([])
    expect(state.isSyncing.value).toBe(false)
  })

  it('retryBlocked 查無草稿時不寫入狀態，也不刷新或觸發同步', async () => {
    listPending.mockResolvedValue([row()])
    const state = mountSync()
    await flushPromises()

    await state.retryBlocked('missing')

    expect(setStatus).not.toHaveBeenCalled()
    expect(listPending).toHaveBeenCalledTimes(1)
    expect(pushAllPending).not.toHaveBeenCalled()
    expect(syncFromServer).not.toHaveBeenCalled()
  })

  it.each<{ draft: TestRecord; expectedStatus: SyncStatus }>([
    { draft: row(), expectedStatus: 'pending_create' },
    { draft: row({ serverId: 42 }), expectedStatus: 'pending_update' },
    {
      draft: row({ serverId: 42, blockedFrom: 'pending_delete' }),
      expectedStatus: 'pending_delete',
    },
  ])(
    'retryBlocked 依草稿身分還原 $expectedStatus，刷新後同步',
    async ({ draft, expectedStatus }) => {
      const pending = { ...draft, syncStatus: expectedStatus }
      listPending
        .mockResolvedValueOnce([draft])
        .mockResolvedValueOnce([pending])
        .mockResolvedValue([])
      const state = mountSync()
      await flushPromises()

      await state.retryBlocked(draft.clientUuid)

      expect(setStatus).toHaveBeenCalledExactlyOnceWith(draft.clientUuid, expectedStatus)
      expect(listPending).toHaveBeenCalledTimes(3)
      expect(pushAllPending).toHaveBeenCalledTimes(1)
      expect(syncFromServer).toHaveBeenCalledTimes(1)
      expect(state.drafts.value).toEqual([])
      expect(state.pendingCount.value).toBe(0)
      expect(state.isSyncing.value).toBe(false)
    },
  )
})
