import 'fake-indexeddb/auto'

import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { defineComponent, h } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { SystemModuleCode } from '@/core/types'
import { useAuthStore } from '@/stores/auth'
import { useSyncSettingsStore } from '@/stores/syncSettings'
import type { FinanceDashboard } from '../types'
import { createFinanceDashboard } from '../test/fixtures'
import { useFinanceDashboard, type UseFinanceDashboardReturn } from './useFinanceDashboard'

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  showComposableApiErrorToast: vi.fn(),
}))

vi.mock('@/core/offline/useLocalMirrorPreference', () => ({
  useLocalMirrorPreference: () => ({ shouldUseLocalMirror: { value: false } }),
}))
vi.mock('@/core/offline/useIsPwaStandalone', () => ({
  useIsPwaStandalone: () => ({ isPwaStandalone: { value: true } }),
}))

vi.mock('../api', () => ({
  financeDashboardAPI: {
    get: mocks.get,
  },
}))

vi.mock('@/core/ui/appErrorFeedback', () => ({
  showComposableApiErrorToast: mocks.showComposableApiErrorToast,
}))

interface Deferred<T> {
  promise: Promise<T>
  resolve: (value: T) => void
  reject: (reason: unknown) => void
}

function createDeferred<T>(): Deferred<T> {
  let resolve: (value: T) => void = () => undefined
  let reject: (reason: unknown) => void = () => undefined
  const promise = new Promise<T>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise
    reject = rejectPromise
  })
  return { promise, resolve, reject }
}

function mountDashboard(): { state: UseFinanceDashboardReturn; unmount: () => void } {
  let captured: UseFinanceDashboardReturn | null = null
  const wrapper = mount(
    defineComponent({
      setup() {
        captured = useFinanceDashboard()
        return () => h('div')
      },
    }),
  )
  if (!captured) throw new Error('Finance Dashboard composable was not created')
  return { state: captured, unmount: () => wrapper.unmount() }
}

describe('useFinanceDashboard', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    setActivePinia(createPinia())
    // 這份測試專門測「已同步」路徑（既有線上 API 行為）；Local-Only 分支另有 offline/ 底下的測試覆蓋。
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
    mocks.get.mockResolvedValue({ result: true, data: createFinanceDashboard() })
  })

  it('掛載自動載入聚合資料', async () => {
    const { state, unmount } = mountDashboard()
    expect(state.isLoading.value).toBe(true)
    await flushPromises()

    expect(mocks.get).toHaveBeenCalledTimes(1)
    expect(state.dashboard.value?.net_worth).toBe(1000)
    expect(state.isLoading.value).toBe(false)
    unmount()
  })

  it('重疊請求只採用最新回應且不被舊請求提前清 loading', async () => {
    const older = createDeferred<{ result: boolean; data: FinanceDashboard }>()
    const newer = createDeferred<{ result: boolean; data: FinanceDashboard }>()
    mocks.get.mockReturnValueOnce(older.promise).mockReturnValueOnce(newer.promise)
    const { state, unmount } = mountDashboard()
    const latestRequest = state.fetchDashboard()

    older.resolve({ result: true, data: createFinanceDashboard({ net_worth: 1 }) })
    await flushPromises()
    expect(state.dashboard.value).toBeNull()
    expect(state.isLoading.value).toBe(true)

    newer.resolve({ result: true, data: createFinanceDashboard({ net_worth: 2 }) })
    await latestRequest
    expect(state.dashboard.value?.net_worth).toBe(2)
    expect(state.isLoading.value).toBe(false)
    unmount()
  })

  it('只有最新錯誤顯示 fallback', async () => {
    const stale = createDeferred<{ result: boolean; data: FinanceDashboard }>()
    const latest = createDeferred<{ result: boolean; data: FinanceDashboard }>()
    mocks.get.mockReturnValueOnce(stale.promise).mockReturnValueOnce(latest.promise)
    const { state, unmount } = mountDashboard()
    const latestRequest = state.fetchDashboard()

    stale.reject(new Error('stale'))
    await flushPromises()
    expect(mocks.showComposableApiErrorToast).not.toHaveBeenCalled()

    const error = new Error('latest')
    latest.reject(error)
    await latestRequest
    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(error, '儀表板載入失敗')
    unmount()
  })
})
