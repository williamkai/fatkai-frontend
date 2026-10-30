import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { SystemModuleItem, UserModuleAccessItem } from '../types'
import {
  useAdminModule,
  type UseAdminModuleOptions,
  type UseAdminModuleReturn,
} from './useAdminModule'

const mocks = vi.hoisted(() => ({
  confirm: vi.fn(),
  error: vi.fn(),
  grantModule: vi.fn(),
  grantModuleBulk: vi.fn(),
  listAccessLogs: vi.fn(),
  listModules: vi.fn(),
  revokeModule: vi.fn(),
  showComposableApiErrorToast: vi.fn(),
  success: vi.fn(),
  updateModule: vi.fn(),
  warning: vi.fn(),
}))

vi.mock('../api', () => ({
  adminModuleAPI: {
    grantModule: mocks.grantModule,
    grantModuleBulk: mocks.grantModuleBulk,
    listAccessLogs: mocks.listAccessLogs,
    listModules: mocks.listModules,
    revokeModule: mocks.revokeModule,
    updateModule: mocks.updateModule,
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

function createModule(overrides: Partial<SystemModuleItem> = {}): SystemModuleItem {
  return {
    id: 8,
    code: 'FINANCE',
    name: 'Finance',
    description: 'Finance module',
    is_active: true,
    ...overrides,
  }
}

function createAccessLog(overrides: Partial<UserModuleAccessItem> = {}): UserModuleAccessItem {
  return {
    id: 9,
    user_id: 7,
    module_id: 8,
    status: 'pending',
    admin_note: null,
    created_at: '2026-07-25T00:00:00Z',
    updated_at: '2026-07-25T00:00:00Z',
    module_code: 'FINANCE',
    module_name: 'Finance',
    username: 'william',
    email: 'william@example.com',
    ...overrides,
  }
}

function createLogResponse(items: UserModuleAccessItem[]) {
  return {
    result: true,
    data: {
      items,
      total: items.length,
      page: 1,
      per_page: 10,
      total_pages: 1,
    },
  }
}

interface MountedAdminModule {
  state: UseAdminModuleReturn
  unmount: () => void
}

function mountAdminModule(options?: UseAdminModuleOptions): MountedAdminModule {
  let captured: UseAdminModuleReturn | null = null
  const wrapper = mount(
    defineComponent({
      setup() {
        captured = useAdminModule(options)
        return () => h('div')
      },
    }),
  )
  if (!captured) throw new Error('Admin Module composable was not created')
  return {
    state: captured,
    unmount: () => wrapper.unmount(),
  }
}

describe('useAdminModule', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.confirm.mockResolvedValue('confirm')
    mocks.listModules.mockResolvedValue({
      result: true,
      data: [createModule()],
    })
    mocks.listAccessLogs.mockResolvedValue(createLogResponse([]))
    mocks.updateModule.mockResolvedValue({ data: createModule(), result: true })
    mocks.grantModule.mockResolvedValue({
      data: createAccessLog({ status: 'active' }),
      result: true,
    })
    mocks.revokeModule.mockResolvedValue({
      data: createAccessLog({ status: 'revoked' }),
      result: true,
    })
    mocks.grantModuleBulk.mockResolvedValue({
      data: { granted_count: 3, already_active_count: 1, failed_count: 0, total_user_count: 4 },
      result: true,
    })
  })

  it('autoFetchModules 掛載後取得 Module 清單', async () => {
    const { state, unmount } = mountAdminModule({ autoFetchModules: true })
    await flushPromises()

    expect(mocks.listModules).toHaveBeenCalledTimes(1)
    expect(state.modules.value).toEqual([createModule()])
    expect(state.isLoadingModules.value).toBe(false)
    unmount()
  })

  it('載入 Module 失敗時清空舊資料並交由共用 feedback', async () => {
    const error = new Error('List modules failed')
    mocks.listModules.mockRejectedValueOnce(error)
    const { state, unmount } = mountAdminModule()
    state.modules.value = [createModule()]

    await state.fetchModules()

    expect(state.modules.value).toEqual([])
    expect(state.isLoadingModules.value).toBe(false)
    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(error, '載入模組失敗', {
      silentCodes: ['RES_NOT_FOUND'],
    })
    unmount()
  })

  it('fetchModules 較舊呼叫較晚 resolve 時，不會蓋掉較新一次呼叫仍在進行中的 loading 狀態', async () => {
    const first = createDeferred<ReturnType<typeof mocks.listModules>>()
    const second = createDeferred<ReturnType<typeof mocks.listModules>>()
    mocks.listModules.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise)
    const { state, unmount } = mountAdminModule()

    const firstRequest = state.fetchModules()
    const secondRequest = state.fetchModules()

    // 較舊那次（first）先 resolve：不能因此把 loading 收掉，因為較新那次（second）還在進行中
    first.resolve({ data: [createModule({ id: 99 })], result: true })
    await firstRequest
    expect(state.isLoadingModules.value).toBe(true)
    expect(state.modules.value).toEqual([]) // 舊回應不得套用

    second.resolve({ data: [createModule({ id: 1 })], result: true })
    await secondRequest
    expect(state.isLoadingModules.value).toBe(false)
    expect(state.modules.value).toEqual([createModule({ id: 1 })])
    unmount()
  })

  it('Module 編輯送出期間忽略重複操作，成功後刷新並關閉 Dialog', async () => {
    const deferred = createDeferred<unknown>()
    mocks.updateModule.mockReturnValue(deferred.promise)
    const { state, unmount } = mountAdminModule()
    state.openModuleEdit(createModule())

    const first = state.submitModuleAndClose()
    const second = state.submitModuleAndClose()

    expect(state.isSavingModule.value).toBe(true)
    expect(mocks.updateModule).toHaveBeenCalledTimes(1)
    deferred.resolve({ data: createModule(), result: true })
    await Promise.all([first, second])

    expect(mocks.updateModule).toHaveBeenCalledWith(8, {
      name: 'Finance',
      description: 'Finance module',
      is_active: true,
    })
    expect(mocks.success).toHaveBeenCalledWith('模組更新成功')
    expect(mocks.listModules).toHaveBeenCalledTimes(1)
    expect(state.showModuleDialog.value).toBe(false)
    expect(state.isSavingModule.value).toBe(false)
    unmount()
  })

  it('由啟用改為停用前先確認；確認後才送出', async () => {
    mocks.updateModule.mockResolvedValue({ data: createModule(), result: true })
    const { state, unmount } = mountAdminModule()
    state.openModuleEdit(createModule({ is_active: true }))
    state.moduleForm.is_active = false

    await state.submitModuleAndClose()

    expect(mocks.confirm).toHaveBeenCalledWith(
      expect.stringContaining('所有一般使用者立即無法使用'),
      '確認停用模組',
      expect.anything(),
    )
    expect(mocks.updateModule).toHaveBeenCalledWith(
      8,
      expect.objectContaining({ is_active: false }),
    )
    unmount()
  })

  it('停用確認取消時不送出、對話框維持開啟', async () => {
    mocks.confirm.mockRejectedValueOnce('cancel')
    const { state, unmount } = mountAdminModule()
    state.openModuleEdit(createModule({ is_active: true }))
    state.moduleForm.is_active = false

    await state.submitModuleAndClose()

    expect(mocks.updateModule).not.toHaveBeenCalled()
    expect(state.showModuleDialog.value).toBe(true)
    expect(state.isSavingModule.value).toBe(false)
    unmount()
  })

  it('原本就是停用、或重新啟用時不需要確認', async () => {
    mocks.updateModule.mockResolvedValue({ data: createModule(), result: true })
    const { state, unmount } = mountAdminModule()
    state.openModuleEdit(createModule({ is_active: false }))
    state.moduleForm.is_active = true

    await state.submitModuleAndClose()

    expect(mocks.confirm).not.toHaveBeenCalled()
    expect(mocks.updateModule).toHaveBeenCalledTimes(1)
    unmount()
  })

  it('Module 名稱只有空白時不送出', async () => {
    const { state, unmount } = mountAdminModule()
    state.openModuleEdit(createModule({ name: '   ' }))

    await state.submitModuleAndClose()

    expect(mocks.warning).toHaveBeenCalledWith('請填寫模組名稱')
    expect(mocks.updateModule).not.toHaveBeenCalled()
    unmount()
  })

  it('Access Logs 較晚完成的舊回應不得覆蓋最新篩選結果', async () => {
    const first = createDeferred<ReturnType<typeof createLogResponse>>()
    const second = createDeferred<ReturnType<typeof createLogResponse>>()
    mocks.listAccessLogs.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise)
    const { state, unmount } = mountAdminModule()

    const firstRequest = state.fetchAccessLogs()
    state.logParams.status = 'active'
    const secondRequest = state.fetchAccessLogs()

    const latestLog = createAccessLog({ id: 10, status: 'active' })
    second.resolve(createLogResponse([latestLog]))
    await secondRequest
    first.resolve(createLogResponse([createAccessLog({ id: 9, status: 'pending' })]))
    await firstRequest

    expect(state.accessLogs.value).toEqual([latestLog])
    expect(state.totalLogs.value).toBe(1)
    expect(state.isLoadingLogs.value).toBe(false)
    expect(mocks.listAccessLogs).toHaveBeenNthCalledWith(1, {
      page: 1,
      per_page: 10,
    })
    expect(mocks.listAccessLogs).toHaveBeenNthCalledWith(2, {
      page: 1,
      per_page: 10,
      status: 'active',
    })
    unmount()
  })

  it('核准 Module 成功後刷新審核清單', async () => {
    const { state, unmount } = mountAdminModule()

    await state.grantModule(7, 'FINANCE')

    expect(mocks.grantModule).toHaveBeenCalledWith(7, 'FINANCE')
    expect(mocks.success).toHaveBeenCalledWith('已核准權限')
    expect(mocks.listAccessLogs).toHaveBeenCalledTimes(1)
    unmount()
  })

  it.each([
    ['pending', 'rejected', '確定要拒絕此申請嗎？', '已拒絕申請'],
    ['active', 'revoked', '確定要撤銷此模組權限嗎？', '已撤銷權限'],
    ['pending', 'revoked', '確定要拒絕此申請嗎？', '已撤銷權限'],
    ['active', 'rejected', '確定要撤銷此模組權限嗎？', '已拒絕申請'],
  ] as const)(
    '%s 操作收到 %s 時依後端結果顯示成功訊息',
    async (status, resultStatus, message, success) => {
      mocks.revokeModule.mockResolvedValue({
        data: createAccessLog({ status: resultStatus }),
        result: true,
      })
      mocks.listAccessLogs.mockResolvedValue(
        createLogResponse([createAccessLog({ status: resultStatus })]),
      )
      const { state, unmount } = mountAdminModule()

      await state.revokeModule(7, 'FINANCE', status)

      expect(mocks.confirm).toHaveBeenCalledWith(message, '確認操作')
      expect(mocks.revokeModule).toHaveBeenCalledWith(7, 'FINANCE')
      expect(mocks.success).toHaveBeenCalledWith(success)
      expect(mocks.listAccessLogs).toHaveBeenCalledTimes(1)
      expect(state.accessLogs.value[0]?.status).toBe(resultStatus)
      unmount()
    },
  )

  it.each(['rejected', 'revoked'] as const)('%s 篩選送出實際狀態並重設頁碼', async (status) => {
    const log = createAccessLog({ status })
    mocks.listAccessLogs.mockResolvedValue(createLogResponse([log]))
    const { state, unmount } = mountAdminModule()
    state.logParams.page = 3

    state.changeLogStatus(status)
    await flushPromises()

    expect(mocks.listAccessLogs).toHaveBeenCalledWith({ page: 1, per_page: 10, status })
    expect(state.accessLogs.value).toEqual([log])
    unmount()
  })

  it('核准失敗時不刷新列表並保留錯誤語意', async () => {
    const error = new Error('Grant failed')
    mocks.grantModule.mockRejectedValue(error)
    const { state, unmount } = mountAdminModule()

    await state.grantModule(7, 'FINANCE')

    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(error, '核准失敗')
    expect(mocks.listAccessLogs).not.toHaveBeenCalled()
    expect(state.isSavingAccess.value).toBe(false)
    unmount()
  })

  it('權限 API result false 不誤報成功，且操作進行中阻擋重複送出', async () => {
    const deferred = createDeferred<unknown>()
    mocks.grantModule.mockReturnValue(deferred.promise)
    const { state, unmount } = mountAdminModule()

    const first = state.grantModule(7, 'FINANCE')
    const second = state.grantModule(7, 'FINANCE')
    expect(mocks.grantModule).toHaveBeenCalledTimes(1)
    expect(state.isSavingAccess.value).toBe(true)

    deferred.resolve({
      data: createAccessLog(),
      message: '權限狀態已變更',
      result: false,
    })
    await Promise.all([first, second])
    expect(mocks.error).toHaveBeenCalledWith('權限狀態已變更')
    expect(mocks.success).not.toHaveBeenCalled()
    expect(mocks.listAccessLogs).not.toHaveBeenCalled()
    expect(state.isSavingAccess.value).toBe(false)
    unmount()
  })

  it('批量開通成功後刷新審核清單並顯示摘要', async () => {
    const { state, unmount } = mountAdminModule()

    const ok = await state.grantModuleBulk('FINANCE', [1, 2, 3, 4])

    expect(ok).toBe(true)
    expect(mocks.grantModuleBulk).toHaveBeenCalledWith({
      module_code: 'FINANCE',
      user_ids: [1, 2, 3, 4],
    })
    expect(mocks.success).toHaveBeenCalledWith('共 4 位：已開通 3 位，1 位原本就已開通')
    expect(mocks.listAccessLogs).toHaveBeenCalledTimes(1)
    unmount()
  })

  it('批量開通有失敗筆數時顯示 warning 而非 success', async () => {
    mocks.grantModuleBulk.mockResolvedValue({
      data: { granted_count: 2, already_active_count: 0, failed_count: 1, total_user_count: 3 },
      result: true,
    })
    const { state, unmount } = mountAdminModule()

    await state.grantModuleBulk('FINANCE', [1, 2, 3])

    expect(mocks.warning).toHaveBeenCalledWith('共 3 位：已開通 2 位，1 位處理失敗')
    expect(mocks.success).not.toHaveBeenCalled()
    unmount()
  })

  it('批量開通失敗時不刷新列表並保留錯誤語意', async () => {
    const error = new Error('Bulk grant failed')
    mocks.grantModuleBulk.mockRejectedValue(error)
    const { state, unmount } = mountAdminModule()

    const ok = await state.grantModuleBulk('FINANCE', [1])

    expect(ok).toBe(false)
    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(error, '批量開通失敗')
    expect(mocks.listAccessLogs).not.toHaveBeenCalled()
    expect(state.isSavingBulkGrant.value).toBe(false)
    unmount()
  })

  it('批量開通進行中阻擋重複送出', async () => {
    const deferred = createDeferred<unknown>()
    mocks.grantModuleBulk.mockReturnValue(deferred.promise)
    const { state, unmount } = mountAdminModule()

    const first = state.grantModuleBulk('FINANCE', [1])
    const second = state.grantModuleBulk('FINANCE', [1])
    expect(mocks.grantModuleBulk).toHaveBeenCalledTimes(1)
    expect(state.isSavingBulkGrant.value).toBe(true)

    deferred.resolve({
      data: { granted_count: 1, already_active_count: 0, failed_count: 0, total_user_count: 1 },
      result: true,
    })
    await Promise.all([first, second])
    expect(state.isSavingBulkGrant.value).toBe(false)
    unmount()
  })
})
