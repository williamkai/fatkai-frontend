import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  BROWSER_PUSH_UNSUBSCRIBE_TIMEOUT_MS,
  unsubscribeBrowserPushOnly,
} from './browserPushUnsubscribe'

const { unsubscribeApi } = vi.hoisted(() => ({ unsubscribeApi: vi.fn() }))
vi.mock('../api', () => ({ pushSubscriptionAPI: { unsubscribe: unsubscribeApi } }))

function stubServiceWorker(registration: unknown): void {
  vi.stubGlobal('PushManager', class {})
  Object.defineProperty(navigator, 'serviceWorker', {
    configurable: true,
    value: { getRegistration: vi.fn().mockResolvedValue(registration) },
  })
}

describe('unsubscribeBrowserPushOnly', () => {
  beforeEach(() => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined)
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
    unsubscribeApi.mockReset()
  })

  it('有訂閱時只在瀏覽器端 unsubscribe，不呼叫後端 API', async () => {
    const unsubscribe = vi.fn().mockResolvedValue(true)
    stubServiceWorker({ pushManager: { getSubscription: async () => ({ unsubscribe }) } })

    await unsubscribeBrowserPushOnly()

    expect(unsubscribe).toHaveBeenCalledTimes(1)
    expect(unsubscribeApi).not.toHaveBeenCalled()
  })

  it('unsubscribe 拋錯時不拋出，只 warn', async () => {
    const unsubscribe = vi.fn().mockRejectedValue(new Error('boom'))
    stubServiceWorker({ pushManager: { getSubscription: async () => ({ unsubscribe }) } })

    await expect(unsubscribeBrowserPushOnly()).resolves.toBeUndefined()
    expect(console.warn).toHaveBeenCalled()
  })

  it('沒有 registration 或沒有訂閱時直接結束', async () => {
    stubServiceWorker(undefined)
    await expect(unsubscribeBrowserPushOnly()).resolves.toBeUndefined()
    stubServiceWorker({ pushManager: { getSubscription: async () => null } })
    await expect(unsubscribeBrowserPushOnly()).resolves.toBeUndefined()
  })

  it('瀏覽器不支援 PushManager 時直接結束', async () => {
    stubServiceWorker({ pushManager: {} })
    vi.stubGlobal('PushManager', undefined)
    delete (window as unknown as Record<string, unknown>).PushManager
    await expect(unsubscribeBrowserPushOnly()).resolves.toBeUndefined()
  })

  it('瀏覽器無回應時逾時放行', async () => {
    vi.useFakeTimers()
    stubServiceWorker({ pushManager: { getSubscription: () => new Promise(() => undefined) } })

    const done = unsubscribeBrowserPushOnly()
    await vi.advanceTimersByTimeAsync(BROWSER_PUSH_UNSUBSCRIBE_TIMEOUT_MS)
    await expect(done).resolves.toBeUndefined()
  })
})
