import { flushPromises, mount } from '@vue/test-utils'
import { computed, defineComponent, h, ref, type Ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { AppError } from '@/core/http/errors'
import {
  useMirrorSyncLocalOnly,
  type MirrorSyncRecord,
  type UseMirrorSyncLocalOnlyReturn,
} from './useMirrorSyncLocalOnly'

const mocks = vi.hoisted(() => ({
  listPending: vi.fn(),
  setStatus: vi.fn(),
  pushAllPending: vi.fn(),
  syncFromServer: vi.fn(),
  showComposableApiErrorToast: vi.fn(),
}))

const isOnlineRef: Ref<boolean> = ref(true)

vi.mock('@/core/device/useOnlineStatus', () => ({
  useOnlineStatus: () => ({ isOnline: isOnlineRef }),
}))

vi.mock('@/core/ui/appErrorFeedback', () => ({
  showComposableApiErrorToast: mocks.showComposableApiErrorToast,
}))

interface FakeRecord extends MirrorSyncRecord {
  syncStatus: 'pending_create' | 'pending_update' | 'synced' | 'blocked'
}

function fakeRecord(overrides: Partial<FakeRecord> = {}): FakeRecord {
  return {
    clientUuid: 'r-1',
    serverId: null,
    syncStatus: 'pending_create',
    ...overrides,
  }
}

function mountSync(isLocalOnly: Ref<boolean>): {
  state: UseMirrorSyncLocalOnlyReturn<FakeRecord>
  unmount: () => void
} {
  let captured: UseMirrorSyncLocalOnlyReturn<FakeRecord> | null = null
  const wrapper = mount(
    defineComponent({
      setup() {
        captured = useMirrorSyncLocalOnly<FakeRecord, FakeRecord['syncStatus']>({
          listPending: mocks.listPending,
          setStatus: mocks.setStatus,
          pushAllPending: mocks.pushAllPending,
          syncFromServer: mocks.syncFromServer,
          isLocalOnly: computed(() => isLocalOnly.value),
        })
        return () => h('div')
      },
    }),
  )
  if (!captured) throw new Error('useMirrorSyncLocalOnly did not initialize')
  return { state: captured, unmount: () => wrapper.unmount() }
}

describe('useMirrorSyncLocalOnly（Finance 五個 useXxxSync.ts 共用工廠）', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    isOnlineRef.value = true
    mocks.listPending.mockResolvedValue([])
    mocks.pushAllPending.mockResolvedValue({ networkDown: false })
    mocks.syncFromServer.mockResolvedValue(undefined)
  })

  it('掛載時自動呼叫 refreshDrafts()，drafts/pendingCount 反映待送出草稿', async () => {
    mocks.listPending.mockResolvedValue([
      fakeRecord({ clientUuid: 'a' }),
      fakeRecord({ clientUuid: 'b' }),
    ])
    const { state, unmount } = mountSync(ref(false))
    await flushPromises()

    expect(state.drafts.value).toHaveLength(2)
    expect(state.pendingCount.value).toBe(2)
    unmount()
  })

  it('shouldUseOnlinePath：連線中且非 Local-Only 才為 true', async () => {
    const { state: online, unmount: u1 } = mountSync(ref(false))
    await flushPromises()
    expect(online.shouldUseOnlinePath.value).toBe(true)
    u1()

    const { state: localOnly, unmount: u2 } = mountSync(ref(true))
    await flushPromises()
    expect(localOnly.shouldUseOnlinePath.value).toBe(false)
    u2()

    isOnlineRef.value = false
    const { state: offline, unmount: u3 } = mountSync(ref(false))
    await flushPromises()
    expect(offline.shouldUseOnlinePath.value).toBe(false)
    u3()
  })

  it('syncNow()：Local-Only 模式不會呼叫 pushAllPending／syncFromServer', async () => {
    const { state, unmount } = mountSync(ref(true))
    await flushPromises()
    vi.clearAllMocks()

    await state.syncNow()

    expect(mocks.pushAllPending).not.toHaveBeenCalled()
    expect(mocks.syncFromServer).not.toHaveBeenCalled()
    unmount()
  })

  it('syncNow()：先 push 後 pull（伺服器永遠權威，避免拉下來的舊資料蓋掉剛推上去的內容）', async () => {
    const callOrder: string[] = []
    mocks.pushAllPending.mockImplementation(async () => {
      callOrder.push('push')
      return { networkDown: false }
    })
    mocks.syncFromServer.mockImplementation(async () => {
      callOrder.push('pull')
    })
    const { state, unmount } = mountSync(ref(false))
    await flushPromises()

    await state.syncNow()

    expect(callOrder).toEqual(['push', 'pull'])
    unmount()
  })

  it('syncNow()：push 回報 networkDown 時跳過 syncFromServer（離線不做注定失敗的 pull）', async () => {
    mocks.pushAllPending.mockResolvedValue({ networkDown: true })
    const { state, unmount } = mountSync(ref(false))
    await flushPromises()

    await state.syncNow()

    expect(mocks.syncFromServer).not.toHaveBeenCalled()
    unmount()
  })

  it('syncNow()：重疊呼叫時第二次直接被忽略（isSyncing 防重入）', async () => {
    let resolvePush: (value: { networkDown: boolean }) => void = () => {}
    mocks.pushAllPending.mockReturnValue(
      new Promise((resolve) => {
        resolvePush = resolve
      }),
    )
    const { state, unmount } = mountSync(ref(false))
    await flushPromises()

    const first = state.syncNow()
    expect(state.isSyncing.value).toBe(true)
    await state.syncNow()
    expect(mocks.pushAllPending).toHaveBeenCalledTimes(1)

    resolvePush({ networkDown: false })
    await first
    unmount()
  })

  it('syncNow()：pushAllPending 拋例外時顯示錯誤 toast，仍繼續嘗試 syncFromServer', async () => {
    mocks.pushAllPending.mockRejectedValue(new Error('push failed'))
    const { state, unmount } = mountSync(ref(false))
    await flushPromises()

    await state.syncNow()

    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(
      expect.any(Error),
      '同步失敗，請稍後再試',
    )
    expect(mocks.syncFromServer).toHaveBeenCalledTimes(1)
    unmount()
  })

  it('syncNow()：syncFromServer 拋 AppError status 0（離線）時安靜吞掉，不顯示 toast', async () => {
    mocks.syncFromServer.mockRejectedValue(
      new AppError({ code: 'NETWORK_ERROR', handled: false, message: 'offline', status: 0 }),
    )
    const { state, unmount } = mountSync(ref(false))
    await flushPromises()

    await state.syncNow()

    expect(mocks.showComposableApiErrorToast).not.toHaveBeenCalled()
    unmount()
  })

  it('syncNow()：syncFromServer 拋 503 閘道錯誤時安靜吞掉，不顯示一般錯誤 toast', async () => {
    mocks.syncFromServer.mockRejectedValue(
      new AppError({
        code: 'SYS_UNAVAILABLE',
        handled: false,
        message: 'gateway down',
        status: 503,
      }),
    )
    const { state, unmount } = mountSync(ref(false))
    await flushPromises()

    await state.syncNow()

    expect(mocks.showComposableApiErrorToast).not.toHaveBeenCalled()
    unmount()
  })

  it('syncNow()：syncFromServer 拋其他錯誤時顯示 toast', async () => {
    mocks.syncFromServer.mockRejectedValue(new Error('boom'))
    const { state, unmount } = mountSync(ref(false))
    await flushPromises()

    await state.syncNow()

    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(
      expect.any(Error),
      '同步失敗，請稍後再試',
    )
    unmount()
  })

  it('retryBlocked()：serverId 為 null 的草稿改標記 pending_create，然後重新整理並觸發 syncNow()', async () => {
    mocks.listPending.mockResolvedValue([fakeRecord({ clientUuid: 'r-1', serverId: null })])
    const { state, unmount } = mountSync(ref(false))
    await flushPromises()
    vi.clearAllMocks()
    mocks.listPending.mockResolvedValue([fakeRecord({ clientUuid: 'r-1', serverId: null })])

    await state.retryBlocked('r-1')

    expect(mocks.setStatus).toHaveBeenCalledWith('r-1', 'pending_create')
    expect(mocks.pushAllPending).toHaveBeenCalledTimes(1)
    unmount()
  })

  it('retryBlocked()：serverId 非 null 的草稿改標記 pending_update', async () => {
    mocks.listPending.mockResolvedValue([fakeRecord({ clientUuid: 'r-1', serverId: 9 })])
    const { state, unmount } = mountSync(ref(false))
    await flushPromises()

    await state.retryBlocked('r-1')

    expect(mocks.setStatus).toHaveBeenCalledWith('r-1', 'pending_update')
    unmount()
  })

  it('retryBlocked()：從 pending_delete 被擋下的草稿還原成 pending_delete，不轉成更新', async () => {
    mocks.listPending.mockResolvedValue([
      fakeRecord({ clientUuid: 'r-1', serverId: 9, blockedFrom: 'pending_delete' }),
    ])
    const { state, unmount } = mountSync(ref(false))
    await flushPromises()

    await state.retryBlocked('r-1')

    expect(mocks.setStatus).toHaveBeenCalledWith('r-1', 'pending_delete')
    unmount()
  })

  it('retryBlocked()：找不到對應 clientUuid 時安靜結束，不呼叫 setStatus', async () => {
    mocks.listPending.mockResolvedValue([])
    const { state, unmount } = mountSync(ref(false))
    await flushPromises()

    await state.retryBlocked('missing')

    expect(mocks.setStatus).not.toHaveBeenCalled()
    unmount()
  })
})
