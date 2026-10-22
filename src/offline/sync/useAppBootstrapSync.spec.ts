import { mount } from '@vue/test-utils'
import { defineComponent, h, reactive, ref, type Ref } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  FOREGROUND_SYNC_MIN_INTERVAL_MS,
  SERVER_RECOVERY_RETRY_INTERVAL_MS,
  useAppBootstrapSync,
} from '@/offline/sync/useAppBootstrapSync'

const mocks = vi.hoisted(() => ({
  isPwaStandalone: true,
  checkAndSyncAllModules: vi.fn(),
  ensurePersistentStorageForLocalData: vi.fn(),
}))

const authStoreMock = reactive({ isLoggedIn: false })

let isOnlineRef: Ref<boolean> = ref(true)
let isServerAvailableRef: Ref<boolean> = ref(true)

vi.mock('@/core/device/useOnlineStatus', () => ({
  useOnlineStatus: () => ({ isOnline: isOnlineRef }),
}))

vi.mock('@/core/device/useIsPwaStandalone', () => ({
  isPwaStandaloneNow: () => mocks.isPwaStandalone,
}))

vi.mock('@/stores/auth', () => ({
  useAuthStore: () => authStoreMock,
}))

vi.mock('@/stores/serverAvailability', () => ({
  useServerAvailabilityStore: () => ({
    get isServerAvailable() {
      return isServerAvailableRef.value
    },
  }),
}))

vi.mock('@/offline/storage/ensurePersistentStorageForLocalData', () => ({
  ensurePersistentStorageForLocalData: mocks.ensurePersistentStorageForLocalData,
}))

vi.mock('@/offline/sync/syncOrchestrator', () => ({
  checkAndSyncAllModules: mocks.checkAndSyncAllModules,
}))

function mountBootstrap(): { unmount: () => void } {
  const wrapper = mount(
    defineComponent({
      setup() {
        useAppBootstrapSync()
        return () => h('div')
      },
    }),
  )
  return { unmount: () => wrapper.unmount() }
}

describe('useAppBootstrapSync', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.useFakeTimers()
    isOnlineRef = ref(true)
    isServerAvailableRef = ref(true)
    authStoreMock.isLoggedIn = false
    mocks.isPwaStandalone = true
    mocks.checkAndSyncAllModules.mockResolvedValue(undefined)
    mocks.ensurePersistentStorageForLocalData.mockResolvedValue(null)
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('掛載時觸發一次同步檢查', () => {
    const { unmount } = mountBootstrap()
    expect(mocks.checkAndSyncAllModules).toHaveBeenCalledTimes(1)
    unmount()
  })

  it('連線由離線轉恢復時再觸發一次', async () => {
    isOnlineRef.value = false
    const { unmount } = mountBootstrap()
    mocks.checkAndSyncAllModules.mockClear()

    isOnlineRef.value = true
    await vi.advanceTimersByTimeAsync(0)

    expect(mocks.checkAndSyncAllModules).toHaveBeenCalledTimes(1)
    unmount()
  })

  it('登入狀態由否轉是時再觸發一次', async () => {
    const { unmount } = mountBootstrap()
    mocks.checkAndSyncAllModules.mockClear()

    authStoreMock.isLoggedIn = true
    await vi.advanceTimersByTimeAsync(0)

    expect(mocks.checkAndSyncAllModules).toHaveBeenCalledTimes(1)
    unmount()
  })

  it('伺服器連不上時啟動背景重試迴圈，每 SERVER_RECOVERY_RETRY_INTERVAL_MS 重試一次；恢復後停止', async () => {
    const { unmount } = mountBootstrap()
    mocks.checkAndSyncAllModules.mockClear()

    isServerAvailableRef.value = false
    await vi.advanceTimersByTimeAsync(0)
    expect(mocks.checkAndSyncAllModules).not.toHaveBeenCalled() // 降級當下不立即多打一次，等下一輪計時器

    await vi.advanceTimersByTimeAsync(SERVER_RECOVERY_RETRY_INTERVAL_MS)
    expect(mocks.checkAndSyncAllModules).toHaveBeenCalledTimes(1)

    await vi.advanceTimersByTimeAsync(SERVER_RECOVERY_RETRY_INTERVAL_MS)
    expect(mocks.checkAndSyncAllModules).toHaveBeenCalledTimes(2)

    isServerAvailableRef.value = true
    await vi.advanceTimersByTimeAsync(0)
    mocks.checkAndSyncAllModules.mockClear()

    await vi.advanceTimersByTimeAsync(SERVER_RECOVERY_RETRY_INTERVAL_MS * 2)
    expect(mocks.checkAndSyncAllModules).not.toHaveBeenCalled() // 計時器已停掉，不再重試

    unmount()
  })

  it('卸載時清除重試計時器，不再繼續打 API', async () => {
    const { unmount } = mountBootstrap()
    mocks.checkAndSyncAllModules.mockClear()
    isServerAvailableRef.value = false
    await vi.advanceTimersByTimeAsync(0)

    unmount()
    mocks.checkAndSyncAllModules.mockClear()
    await vi.advanceTimersByTimeAsync(SERVER_RECOVERY_RETRY_INTERVAL_MS * 2)

    expect(mocks.checkAndSyncAllModules).not.toHaveBeenCalled()
  })

  it('S10：已登入時啟動就檢查持久儲存；未登入不檢查；登入後（由否轉是）再檢查一次', async () => {
    const first = mountBootstrap()
    await vi.advanceTimersByTimeAsync(0)
    expect(mocks.ensurePersistentStorageForLocalData).not.toHaveBeenCalled()

    authStoreMock.isLoggedIn = true
    await vi.advanceTimersByTimeAsync(0)
    expect(mocks.ensurePersistentStorageForLocalData).toHaveBeenCalledTimes(1)
    first.unmount()

    const second = mountBootstrap()
    await vi.advanceTimersByTimeAsync(0)
    expect(mocks.ensurePersistentStorageForLocalData).toHaveBeenCalledTimes(2)
    second.unmount()
  })

  it('S10：持久儲存檢查失敗只記錄警告，不影響同步檢查', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    authStoreMock.isLoggedIn = true
    mocks.ensurePersistentStorageForLocalData.mockRejectedValue(new Error('idb blocked'))

    const { unmount } = mountBootstrap()
    await vi.advanceTimersByTimeAsync(0)

    expect(mocks.checkAndSyncAllModules).toHaveBeenCalledTimes(1)
    expect(warn).toHaveBeenCalledWith('[bootstrapSync] 持久儲存檢查失敗', expect.any(Error))
    unmount()
    warn.mockRestore()
  })
  describe('回前景自動同步', () => {
    const setVisibility = (state: 'visible' | 'hidden'): void => {
      Object.defineProperty(document, 'visibilityState', { value: state, configurable: true })
      document.dispatchEvent(new Event('visibilitychange'))
    }

    it('登入且 PWA：回前景觸發同步；5 分鐘內再次回前景不觸發，超過後再觸發', () => {
      authStoreMock.isLoggedIn = true
      const { unmount } = mountBootstrap()
      mocks.checkAndSyncAllModules.mockClear()

      setVisibility('visible')
      expect(mocks.checkAndSyncAllModules).toHaveBeenCalledTimes(1)

      vi.advanceTimersByTime(FOREGROUND_SYNC_MIN_INTERVAL_MS - 1000)
      setVisibility('visible')
      expect(mocks.checkAndSyncAllModules).toHaveBeenCalledTimes(1)

      vi.advanceTimersByTime(2000)
      setVisibility('visible')
      expect(mocks.checkAndSyncAllModules).toHaveBeenCalledTimes(2)
      unmount()
    })

    it('L1：回前景檢查結果為 unreachable 時不消耗節流額度，下次回前景可立即重試；ok 則照常節流', async () => {
      authStoreMock.isLoggedIn = true
      const { unmount } = mountBootstrap()
      mocks.checkAndSyncAllModules.mockClear()

      mocks.checkAndSyncAllModules.mockResolvedValueOnce({
        status: 'unreachable',
        undelivered: 0,
        failedModules: [],
      })
      setVisibility('visible')
      await vi.advanceTimersByTimeAsync(0)
      expect(mocks.checkAndSyncAllModules).toHaveBeenCalledTimes(1)

      mocks.checkAndSyncAllModules.mockResolvedValueOnce({
        status: 'ok',
        undelivered: 0,
        failedModules: [],
      })
      setVisibility('visible')
      await vi.advanceTimersByTimeAsync(0)
      expect(mocks.checkAndSyncAllModules).toHaveBeenCalledTimes(2)

      setVisibility('visible')
      await vi.advanceTimersByTimeAsync(0)
      expect(mocks.checkAndSyncAllModules).toHaveBeenCalledTimes(2)
      unmount()
    })

    it('hidden、未登入、非 PWA 都不觸發', () => {
      const { unmount } = mountBootstrap()
      mocks.checkAndSyncAllModules.mockClear()

      authStoreMock.isLoggedIn = true
      setVisibility('hidden')
      expect(mocks.checkAndSyncAllModules).not.toHaveBeenCalled()

      authStoreMock.isLoggedIn = false
      setVisibility('visible')
      expect(mocks.checkAndSyncAllModules).not.toHaveBeenCalled()

      authStoreMock.isLoggedIn = true
      mocks.isPwaStandalone = false
      setVisibility('visible')
      expect(mocks.checkAndSyncAllModules).not.toHaveBeenCalled()
      unmount()
    })

    it('卸載後移除監聽', () => {
      authStoreMock.isLoggedIn = true
      const { unmount } = mountBootstrap()
      unmount()
      mocks.checkAndSyncAllModules.mockClear()

      setVisibility('visible')
      expect(mocks.checkAndSyncAllModules).not.toHaveBeenCalled()
    })
  })
})
