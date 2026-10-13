import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { usePushNotifications, type UsePushNotificationsReturn } from './usePushNotifications'

const mocks = vi.hoisted(() => ({
  error: vi.fn(),
  getOptions: vi.fn(),
  showComposableApiErrorToast: vi.fn(),
  subscribe: vi.fn(),
  success: vi.fn(),
  unsubscribe: vi.fn(),
  warning: vi.fn(),
}))

vi.mock('../api', () => ({
  pushSubscriptionAPI: {
    getOptions: mocks.getOptions,
    subscribe: mocks.subscribe,
    unsubscribe: mocks.unsubscribe,
  },
}))

vi.mock('@/core/ui/appErrorFeedback', () => ({
  showComposableApiErrorToast: mocks.showComposableApiErrorToast,
}))

vi.mock('element-plus', () => ({
  ElMessage: {
    error: mocks.error,
    success: mocks.success,
    warning: mocks.warning,
  },
}))

interface FakePushSubscription {
  endpoint: string
  unsubscribe: ReturnType<typeof vi.fn>
  toJSON: () => { endpoint: string; keys: { p256dh: string; auth: string } }
}

interface FakePushManager {
  getSubscription: ReturnType<typeof vi.fn>
  subscribe: ReturnType<typeof vi.fn>
}

interface FakeServiceWorkerRegistration {
  pushManager: FakePushManager
}

interface FakeServiceWorkerContainer {
  ready: Promise<FakeServiceWorkerRegistration>
  getRegistration: ReturnType<typeof vi.fn>
}

function fakeSubscription(endpoint = 'https://push.example.com/device-1'): FakePushSubscription {
  return {
    endpoint,
    unsubscribe: vi.fn().mockResolvedValue(true),
    toJSON: () => ({ endpoint, keys: { p256dh: 'p256dh-key', auth: 'auth-key' } }),
  }
}

/** jsdom 預設沒有 serviceWorker／PushManager／Notification，模擬支援推播的瀏覽器環境。 */
function stubPushSupport(
  options: {
    existingSubscription?: FakePushSubscription | null
    subscribeResult?: FakePushSubscription | Error
    permission?: NotificationPermission
    requestPermissionResult?: NotificationPermission
    userAgent?: string
    hasRegistration?: boolean
  } = {},
): {
  pushManager: FakePushManager
  serviceWorker: FakeServiceWorkerContainer
} {
  const getSubscription = vi.fn().mockResolvedValue(options.existingSubscription ?? null)
  const subscribe = vi.fn().mockImplementation(() => {
    if (options.subscribeResult instanceof Error) return Promise.reject(options.subscribeResult)
    return Promise.resolve(options.subscribeResult ?? fakeSubscription())
  })
  const pushManager: FakePushManager = { getSubscription, subscribe }
  const registration = { pushManager }
  const serviceWorker: FakeServiceWorkerContainer = {
    ready: Promise.resolve(registration),
    getRegistration: vi
      .fn()
      .mockResolvedValue(options.hasRegistration === false ? undefined : registration),
  }

  vi.stubGlobal('navigator', {
    ...navigator,
    serviceWorker,
    userAgent: options.userAgent ?? 'vitest-agent',
  })
  vi.stubGlobal('PushManager', class {})
  vi.stubGlobal('Notification', {
    permission: options.permission ?? 'default',
    requestPermission: vi.fn().mockResolvedValue(options.requestPermissionResult ?? 'granted'),
  })

  return { pushManager, serviceWorker }
}

interface Mounted {
  state: UsePushNotificationsReturn
  unmount: () => void
}

function mountUsePushNotifications(options: { refreshOnMount?: boolean } = {}): Mounted {
  let captured: UsePushNotificationsReturn | null = null
  const wrapper = mount(
    defineComponent({
      setup() {
        captured = usePushNotifications(options)
        return () => h('div')
      },
    }),
  )
  if (!captured) throw new Error('usePushNotifications did not initialize')
  return { state: captured, unmount: () => wrapper.unmount() }
}

describe('usePushNotifications', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('不支援的瀏覽器：isSupported 為 false，enable() 只顯示警告不呼叫任何 API', async () => {
    const { state, unmount } = mountUsePushNotifications()
    await flushPromises()

    expect(state.isSupported.value).toBe(false)

    await state.enable()

    expect(mocks.warning).toHaveBeenCalledWith('此瀏覽器不支援推播通知')
    expect(mocks.getOptions).not.toHaveBeenCalled()
    unmount()
  })

  it('不支援的瀏覽器：disable() 不得拋出例外或顯示任何錯誤提示（M-01 迴歸測試）', async () => {
    const { state, unmount } = mountUsePushNotifications()
    await flushPromises()

    await expect(state.disable()).resolves.toBe(true)

    expect(state.isSubscribed.value).toBe(false)
    expect(mocks.error).not.toHaveBeenCalled()
    expect(mocks.warning).not.toHaveBeenCalled()
    expect(mocks.showComposableApiErrorToast).not.toHaveBeenCalled()
    unmount()
  })

  it('支援的瀏覽器：掛載時若已有既有訂閱，isSubscribed 會同步為 true', async () => {
    stubPushSupport({ existingSubscription: fakeSubscription() })
    const { state, unmount } = mountUsePushNotifications()
    await flushPromises()

    expect(state.isSupported.value).toBe(true)
    expect(state.isSubscribed.value).toBe(true)
    unmount()
  })

  it('L-045：初始訂閱狀態查詢 reject 時被接住（unhandled rejection 會讓 vitest 失敗），記錄警告並維持未訂閱', async () => {
    const stub = stubPushSupport()
    stub.pushManager.getSubscription.mockRejectedValue(new Error('sw not ready'))
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined)

    const { state, unmount } = mountUsePushNotifications()
    await flushPromises()
    await new Promise((resolve) => setTimeout(resolve, 0))

    expect(warnSpy).toHaveBeenCalled()
    expect(state.isSubscribed.value).toBe(false)
    warnSpy.mockRestore()
    unmount()
  })

  it('L-044：較早啟動的初始查詢較晚回來時，不覆蓋期間內 enable() 成功的最新狀態', async () => {
    const stub = stubPushSupport()
    let resolveInitial: (value: null) => void = () => undefined
    stub.pushManager.getSubscription.mockReturnValueOnce(
      new Promise((resolve) => {
        resolveInitial = resolve
      }),
    )
    mocks.getOptions.mockResolvedValue({
      result: true,
      data: { notification: { vapid_public_key: 'AAAA' } },
    })
    mocks.subscribe.mockResolvedValue({ result: true })
    const { state, unmount } = mountUsePushNotifications()
    await flushPromises()

    await state.enable()
    expect(state.isSubscribed.value).toBe(true)
    resolveInitial(null) // 舊的初始查詢此時才回來：查到「沒有訂閱」
    await flushPromises()

    expect(state.isSubscribed.value).toBe(true)
    unmount()
  })

  it('enable()：使用者拒絕通知權限時顯示警告，不繼續呼叫後端', async () => {
    stubPushSupport({ permission: 'default', requestPermissionResult: 'denied' })
    const { state, unmount } = mountUsePushNotifications()
    await flushPromises()

    await state.enable()

    expect(state.permission.value).toBe('denied')
    expect(mocks.warning).toHaveBeenCalledWith('請允許瀏覽器通知權限才能開啟推播')
    expect(mocks.getOptions).not.toHaveBeenCalled()
    unmount()
  })

  it('enable()：伺服器尚未設定 VAPID 金鑰時顯示錯誤，不呼叫瀏覽器 subscribe()', async () => {
    const { pushManager } = stubPushSupport()
    mocks.getOptions.mockResolvedValueOnce({
      result: true,
      data: { notification: { vapid_public_key: null } },
    })
    const { state, unmount } = mountUsePushNotifications()
    await flushPromises()

    await state.enable()

    expect(mocks.error).toHaveBeenCalledWith('伺服器尚未啟用推播功能')
    expect(pushManager.subscribe).not.toHaveBeenCalled()
    unmount()
  })

  it('enable()：完整成功流程會把訂閱資訊送給後端並標記已訂閱', async () => {
    const subscription = fakeSubscription('https://push.example.com/new-device')
    stubPushSupport({ subscribeResult: subscription })
    mocks.getOptions.mockResolvedValueOnce({
      result: true,
      data: { notification: { vapid_public_key: 'BExample' } },
    })
    mocks.subscribe.mockResolvedValueOnce({ result: true, data: { id: 1 } })
    const { state, unmount } = mountUsePushNotifications()
    await flushPromises()

    await state.enable()

    expect(mocks.subscribe).toHaveBeenCalledWith({
      endpoint: 'https://push.example.com/new-device',
      p256dh: 'p256dh-key',
      auth: 'auth-key',
      user_agent: 'vitest-agent',
    })
    expect(state.isSubscribed.value).toBe(true)
    expect(mocks.success).toHaveBeenCalledWith('已開啟聊天室推播通知')
    unmount()
  })

  it('enable()：後端拒絕訂閱（result:false）時顯示錯誤訊息，不標記為已訂閱', async () => {
    stubPushSupport()
    mocks.getOptions.mockResolvedValueOnce({
      result: true,
      data: { notification: { vapid_public_key: 'BExample' } },
    })
    mocks.subscribe.mockResolvedValueOnce({ result: false, message: '訂閱資料驗證失敗' })
    const { state, unmount } = mountUsePushNotifications()
    await flushPromises()

    await state.enable()

    expect(mocks.error).toHaveBeenCalledWith('訂閱資料驗證失敗')
    expect(state.isSubscribed.value).toBe(false)
    unmount()
  })

  it('enable()：後端沒存到訂閱（result:false 或請求失敗）時撤回瀏覽器訂閱，之後不會誤顯示為已開啟', async () => {
    for (const serverOutcome of ['result-false', 'throw'] as const) {
      vi.clearAllMocks()
      const subscription = fakeSubscription()
      stubPushSupport({ subscribeResult: subscription })
      mocks.getOptions.mockResolvedValueOnce({
        result: true,
        data: { notification: { vapid_public_key: 'BExample' } },
      })
      if (serverOutcome === 'result-false') {
        mocks.subscribe.mockResolvedValueOnce({ result: false, message: '訂閱資料驗證失敗' })
      } else {
        mocks.subscribe.mockRejectedValueOnce(new Error('Network Error'))
      }
      const { state, unmount } = mountUsePushNotifications()
      await flushPromises()

      await state.enable()

      expect(subscription.unsubscribe).toHaveBeenCalledOnce()
      expect(state.isSubscribed.value).toBe(false)
      unmount()
    }
  })

  it('enable()：User-Agent 超過後端上限（255 字元）時截斷後送出，不會每次都被 422 擋下', async () => {
    stubPushSupport({ userAgent: 'A'.repeat(300) })
    mocks.getOptions.mockResolvedValueOnce({
      result: true,
      data: { notification: { vapid_public_key: 'BExample' } },
    })
    mocks.subscribe.mockResolvedValueOnce({ result: true, data: { id: 1 } })
    const { state, unmount } = mountUsePushNotifications()
    await flushPromises()

    await state.enable()

    expect(mocks.subscribe).toHaveBeenCalledWith(
      expect.objectContaining({ user_agent: 'A'.repeat(255) }),
    )
    unmount()
  })

  it('enable()：瀏覽器 pushManager.subscribe() 拋出例外時交給共用錯誤處理，不中斷 isLoading', async () => {
    stubPushSupport({ subscribeResult: new Error('使用者已封鎖通知') })
    mocks.getOptions.mockResolvedValueOnce({
      result: true,
      data: { notification: { vapid_public_key: 'BExample' } },
    })
    const { state, unmount } = mountUsePushNotifications()
    await flushPromises()

    await state.enable()

    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(
      expect.any(Error),
      '開啟推播通知失敗',
    )
    expect(state.isLoading.value).toBe(false)
    unmount()
  })

  it('disable()：有既有訂閱時會先取消瀏覽器訂閱，再通知後端刪除', async () => {
    const subscription = fakeSubscription('https://push.example.com/device-1')
    const { serviceWorker } = stubPushSupport({ existingSubscription: subscription })
    mocks.unsubscribe.mockResolvedValueOnce({ result: true, data: true })
    const { state, unmount } = mountUsePushNotifications()
    await flushPromises()

    await expect(state.disable()).resolves.toBe(true)

    expect(serviceWorker.getRegistration).toHaveBeenCalledOnce()
    expect(subscription.unsubscribe).toHaveBeenCalledOnce()
    expect(mocks.unsubscribe).toHaveBeenCalledWith('https://push.example.com/device-1')
    expect(state.isSubscribed.value).toBe(false)
    expect(mocks.success).toHaveBeenCalledWith('已關閉聊天室推播通知')
    unmount()
  })

  it('disable()：登出靜默清理成功時不顯示推播成功 toast', async () => {
    const subscription = fakeSubscription()
    stubPushSupport({ existingSubscription: subscription })
    mocks.unsubscribe.mockResolvedValueOnce({ result: true, data: true })
    const { state, unmount } = mountUsePushNotifications()
    await flushPromises()

    await expect(state.disable({ showFeedback: false })).resolves.toBe(true)

    expect(mocks.success).not.toHaveBeenCalled()
    unmount()
  })

  it('disable()：本機沒有既有訂閱時直接標記未訂閱，不呼叫後端', async () => {
    const { serviceWorker } = stubPushSupport({ existingSubscription: null })
    const { state, unmount } = mountUsePushNotifications()
    await flushPromises()

    await expect(state.disable()).resolves.toBe(true)

    expect(serviceWorker.getRegistration).toHaveBeenCalledOnce()
    expect(mocks.unsubscribe).not.toHaveBeenCalled()
    expect(state.isSubscribed.value).toBe(false)
    unmount()
  })

  it('disable()：後端刪除失敗時仍視為本機已停止接收推播，只顯示警告', async () => {
    const subscription = fakeSubscription()
    stubPushSupport({ existingSubscription: subscription })
    mocks.unsubscribe.mockResolvedValueOnce({ result: false, message: '找不到該訂閱' })
    const { state, unmount } = mountUsePushNotifications()
    await flushPromises()

    await expect(state.disable()).resolves.toBe(false)

    expect(mocks.warning).toHaveBeenCalledWith('找不到該訂閱')
    expect(state.isSubscribed.value).toBe(false)
    unmount()
  })

  it('disable()：後端取消請求失敗時回報清理未完成並更新本機訂閱狀態', async () => {
    const subscription = fakeSubscription()
    stubPushSupport({ existingSubscription: subscription })
    mocks.unsubscribe.mockRejectedValueOnce(new Error('Network Error'))
    const { state, unmount } = mountUsePushNotifications()
    await flushPromises()

    await expect(state.disable({ showFeedback: false })).resolves.toBe(false)

    expect(subscription.unsubscribe).toHaveBeenCalledOnce()
    expect(state.isSubscribed.value).toBe(false)
    expect(state.isLoading.value).toBe(false)
    expect(mocks.showComposableApiErrorToast).not.toHaveBeenCalled()
    unmount()
  })

  it('disable()：找不到 Service Worker registration 時回報推播未清除，不等待 ready', async () => {
    const { serviceWorker } = stubPushSupport({ hasRegistration: false })
    const { state, unmount } = mountUsePushNotifications()
    await flushPromises()
    serviceWorker.ready = new Promise<FakeServiceWorkerRegistration>(() => undefined)

    await expect(state.disable({ showFeedback: false })).resolves.toBe(false)

    expect(serviceWorker.getRegistration).toHaveBeenCalledOnce()
    expect(mocks.unsubscribe).not.toHaveBeenCalled()
    expect(mocks.warning).not.toHaveBeenCalled()
    unmount()
  })
  it('登入頁只需要登出清理能力時，不在掛載時查詢推播但仍能取消訂閱', async () => {
    const subscription = fakeSubscription()
    const { pushManager } = stubPushSupport({ existingSubscription: subscription })
    mocks.unsubscribe.mockResolvedValueOnce({ result: true })
    const { state, unmount } = mountUsePushNotifications({ refreshOnMount: false })
    await flushPromises()
    expect(pushManager.getSubscription).not.toHaveBeenCalled()
    await expect(state.disable({ showFeedback: false })).resolves.toBe(true)
    expect(subscription.unsubscribe).toHaveBeenCalledOnce()
    unmount()
  })
})
