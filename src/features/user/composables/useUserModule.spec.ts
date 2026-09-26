import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AppError } from '@/core/http/errors'
import type { AvailableModule, ModuleApplyResult } from '../types'
import { useUserModule, type UseUserModuleReturn } from './useUserModule'

const mocks = vi.hoisted(() => ({
  applyModule: vi.fn(),
  authStore: { user: { user_uuid: 'user-7' } as { user_uuid: string } | null },
  confirm: vi.fn(),
  error: vi.fn(),
  getModules: vi.fn(),
  showComposableApiErrorToast: vi.fn(),
  success: vi.fn(),
}))

vi.mock('../api', () => ({
  userAPI: {
    applyModule: mocks.applyModule,
    getModules: mocks.getModules,
  },
}))

vi.mock('@/stores/auth', () => ({
  useAuthStore: () => mocks.authStore,
}))

vi.mock('@/core/ui/appErrorFeedback', () => ({
  showComposableApiErrorToast: mocks.showComposableApiErrorToast,
}))

vi.mock('element-plus', () => ({
  ElMessage: {
    error: mocks.error,
    success: mocks.success,
  },
  ElMessageBox: {
    confirm: mocks.confirm,
  },
}))

interface Deferred<T> {
  promise: Promise<T>
  resolve: (value: T) => void
}

function createDeferred<T>(): Deferred<T> {
  let resolve: (value: T) => void = () => undefined
  const promise = new Promise<T>((resolvePromise) => {
    resolve = resolvePromise
  })
  return { promise, resolve }
}

function createModule(overrides: Partial<AvailableModule> = {}): AvailableModule {
  return {
    code: 'DIET_LOG',
    name: '飲食紀錄',
    description: '記錄每日飲食',
    current_status: 'none',
    ...overrides,
  }
}

interface MountedUserModule {
  state: UseUserModuleReturn
  unmount: () => void
}

function mountUserModule(): MountedUserModule {
  let captured: UseUserModuleReturn | null = null
  const wrapper = mount(
    defineComponent({
      setup() {
        captured = useUserModule()
        return () => h('div')
      },
    }),
  )
  if (!captured) throw new Error('User Module composable was not created')
  return {
    state: captured,
    unmount: () => wrapper.unmount(),
  }
}

describe('useUserModule', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
    mocks.authStore.user = { user_uuid: 'user-7' }
    mocks.confirm.mockResolvedValue('confirm')
    mocks.getModules.mockResolvedValue({
      result: true,
      data: [createModule()],
    })
    mocks.applyModule.mockResolvedValue({
      result: true,
      data: {
        status: 'pending',
        detail: '已送出申請',
      } satisfies ModuleApplyResult,
    })
  })

  it('掛載時取得 Module 清單與目前狀態', async () => {
    const { state, unmount } = mountUserModule()
    await flushPromises()

    expect(mocks.getModules).toHaveBeenCalledTimes(1)
    expect(state.modules.value).toEqual([createModule()])
    expect(state.isLoadingModules.value).toBe(false)
    unmount()
  })

  it('載入失敗時清空舊資料並允許 RES_NOT_FOUND 靜默處理', async () => {
    const { state, unmount } = mountUserModule()
    await flushPromises()
    const error = new Error('List failed')
    mocks.getModules.mockRejectedValueOnce(error)

    await state.fetchModules()

    expect(state.modules.value).toEqual([])
    expect(state.isLoadingModules.value).toBe(false)
    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(error, '載入模組列表失敗', {
      silentCodes: ['RES_NOT_FOUND'],
    })
    unmount()
  })

  it('本機已有上次成功取得的快取時，掛載當下先顯示快取內容，API 成功後照常覆蓋成最新資料', async () => {
    localStorage.setItem(
      'user_modules:user-7',
      JSON.stringify([createModule({ code: 'WORKOUT_LOG', name: '健身紀錄' })]),
    )
    const { state, unmount } = mountUserModule()

    expect(state.modules.value).toEqual([createModule({ code: 'WORKOUT_LOG', name: '健身紀錄' })])

    await flushPromises()

    expect(state.modules.value).toEqual([createModule()])
    unmount()
  })

  it('連不上伺服器但本機已有快取時，安靜保留快取列表，不清空、不跳錯誤', async () => {
    localStorage.setItem(
      'user_modules:user-7',
      JSON.stringify([createModule({ code: 'WORKOUT_LOG', name: '健身紀錄' })]),
    )
    mocks.getModules.mockRejectedValueOnce(
      new AppError({ message: 'Network Error', code: 'UNKNOWN', status: 0, handled: false }),
    )
    const { state, unmount } = mountUserModule()
    await flushPromises()

    expect(state.modules.value).toEqual([createModule({ code: 'WORKOUT_LOG', name: '健身紀錄' })])
    expect(mocks.showComposableApiErrorToast).not.toHaveBeenCalled()
    unmount()
  })

  it('API 成功但本機快取寫入失敗時仍顯示清單，不當成載入失敗', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    const setItem = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError')
    })
    const { state, unmount } = mountUserModule()
    await flushPromises()

    expect(state.modules.value).toEqual([createModule()])
    expect(mocks.showComposableApiErrorToast).not.toHaveBeenCalled()
    expect(warn).toHaveBeenCalled()
    setItem.mockRestore()
    warn.mockRestore()
    unmount()
  })

  it('確認申請成功後顯示後端 detail 並刷新狀態', async () => {
    const { state, unmount } = mountUserModule()
    await flushPromises()
    mocks.getModules.mockClear()

    await state.applyModule('DIET_LOG', '飲食紀錄')

    expect(mocks.confirm).toHaveBeenCalledWith('確定要申請開通「飲食紀錄」嗎？', '申請確認', {
      confirmButtonText: '確定申請',
      cancelButtonText: '取消',
      type: 'info',
    })
    expect(mocks.applyModule).toHaveBeenCalledWith('DIET_LOG')
    expect(mocks.success).toHaveBeenCalledWith('已送出申請')
    expect(mocks.getModules).toHaveBeenCalledTimes(1)
    expect(state.applyingModuleCode.value).toBeNull()
    unmount()
  })

  it.each(['cancel', 'close'])('%s 關閉確認框時不送 API，也不顯示錯誤', async (action) => {
    mocks.confirm.mockRejectedValueOnce(action)
    const { state, unmount } = mountUserModule()
    await flushPromises()

    await state.applyModule('DIET_LOG', '飲食紀錄')

    expect(mocks.applyModule).not.toHaveBeenCalled()
    expect(mocks.showComposableApiErrorToast).not.toHaveBeenCalled()
    expect(state.applyingModuleCode.value).toBeNull()
    unmount()
  })

  it('申請失敗時復原操作狀態並交由共用 feedback', async () => {
    const error = new Error('Apply failed')
    mocks.applyModule.mockRejectedValueOnce(error)
    const { state, unmount } = mountUserModule()
    await flushPromises()

    await state.applyModule('DIET_LOG', '飲食紀錄')

    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(error, '申請失敗')
    expect(state.applyingModuleCode.value).toBeNull()
    unmount()
  })

  it('申請 result=false 顯示後端訊息且不刷新模組清單', async () => {
    mocks.applyModule.mockResolvedValueOnce({
      result: false,
      message: '已有待審申請',
      data: null,
    })
    const { state, unmount } = mountUserModule()
    await flushPromises()
    mocks.getModules.mockClear()

    await state.applyModule('DIET_LOG', '飲食紀錄')

    expect(mocks.error).toHaveBeenCalledWith('已有待審申請')
    expect(mocks.success).not.toHaveBeenCalled()
    expect(mocks.getModules).not.toHaveBeenCalled()
    expect(state.applyingModuleCode.value).toBeNull()
    unmount()
  })

  it('申請進行中忽略重複操作，避免多開確認框與重複 POST', async () => {
    const deferred = createDeferred<{
      result: boolean
      data: ModuleApplyResult
    }>()
    mocks.applyModule.mockReturnValueOnce(deferred.promise)
    const { state, unmount } = mountUserModule()
    await flushPromises()
    mocks.getModules.mockClear()

    const first = state.applyModule('DIET_LOG', '飲食紀錄')
    const second = state.applyModule('FINANCE', '財務管理')
    await flushPromises()

    expect(state.applyingModuleCode.value).toBe('DIET_LOG')
    expect(mocks.confirm).toHaveBeenCalledTimes(1)
    expect(mocks.applyModule).toHaveBeenCalledTimes(1)
    deferred.resolve({
      result: true,
      data: {
        status: 'pending',
        detail: '已送出申請',
      },
    })
    await Promise.all([first, second])

    expect(mocks.applyModule).toHaveBeenCalledTimes(1)
    expect(mocks.success).toHaveBeenCalledTimes(1)
    expect(state.applyingModuleCode.value).toBeNull()
    unmount()
  })
})
