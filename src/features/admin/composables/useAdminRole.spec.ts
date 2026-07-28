import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ApiResponse } from '@/core/types'
import type { RoleItem } from '../types'
import { createAdminRole } from '../test/fixtures'
import { useAdminRole, type UseAdminRoleReturn } from './useAdminRole'

const mocks = vi.hoisted(() => ({
  error: vi.fn(),
  list: vi.fn(),
  showComposableApiErrorToast: vi.fn(),
  success: vi.fn(),
  update: vi.fn(),
  warning: vi.fn(),
}))

vi.mock('../api', () => ({
  adminRoleAPI: {
    list: mocks.list,
    update: mocks.update,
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

interface MountedAdminRole {
  state: UseAdminRoleReturn
  unmount: () => void
}

function mountAdminRole(): MountedAdminRole {
  let captured: UseAdminRoleReturn | null = null
  const wrapper = mount(
    defineComponent({
      setup() {
        captured = useAdminRole()
        return () => h('div')
      },
    }),
  )
  if (!captured) throw new Error('Admin Role composable was not created')
  return { state: captured, unmount: () => wrapper.unmount() }
}

describe('useAdminRole', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.list.mockResolvedValue({ data: [createAdminRole()], result: true })
  })

  it('掛載載入角色並在失敗時清空舊資料與委派錯誤', async () => {
    const { state, unmount } = mountAdminRole()
    await flushPromises()

    expect(state.roles.value).toEqual([createAdminRole()])
    mocks.list.mockRejectedValueOnce(new Error('offline'))
    await state.fetchRoles()

    expect(state.roles.value).toEqual([])
    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(
      expect.objectContaining({ message: 'offline' }),
      '載入角色失敗',
      { silentCodes: ['RES_NOT_FOUND'] },
    )
    expect(state.isLoading.value).toBe(false)
    unmount()
  })

  it('重疊讀取只接受最新角色資料', async () => {
    const { state, unmount } = mountAdminRole()
    await flushPromises()
    const first = createDeferred<ApiResponse<RoleItem[]>>()
    const second = createDeferred<ApiResponse<RoleItem[]>>()
    mocks.list.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise)

    const firstRequest = state.fetchRoles()
    const secondRequest = state.fetchRoles()
    second.resolve({
      data: [createAdminRole({ display_name: '最新名稱' })],
      result: true,
    })
    await secondRequest
    first.resolve({
      data: [createAdminRole({ display_name: '過期名稱' })],
      result: true,
    })
    await firstRequest

    expect(state.roles.value[0]?.display_name).toBe('最新名稱')
    expect(state.isLoading.value).toBe(false)
    unmount()
  })

  it('角色更新防重入，成功刷新後關閉 Dialog', async () => {
    const update = createDeferred<ApiResponse<RoleItem>>()
    mocks.update.mockReturnValue(update.promise)
    const { state, unmount } = mountAdminRole()
    await flushPromises()
    state.openEdit(createAdminRole())
    state.form.display_name = '  會員  '

    const first = state.submitAndClose()
    const second = state.submitAndClose()
    expect(mocks.update).toHaveBeenCalledTimes(1)
    expect(state.isSaving.value).toBe(true)

    update.resolve({ data: createAdminRole({ display_name: '會員' }), result: true })
    await Promise.all([first, second])

    expect(mocks.update).toHaveBeenCalledWith(2, { display_name: '會員' })
    expect(mocks.success).toHaveBeenCalledWith('角色更新成功')
    expect(state.showDialog.value).toBe(false)
    expect(state.isSaving.value).toBe(false)
    unmount()
  })

  it('角色更新 result false 不誤報成功並保留 Dialog', async () => {
    mocks.update.mockResolvedValue({
      data: createAdminRole(),
      message: '名稱重複',
      result: false,
    })
    const { state, unmount } = mountAdminRole()
    await flushPromises()
    state.openEdit(createAdminRole())

    await state.submitAndClose()

    expect(mocks.error).toHaveBeenCalledWith('名稱重複')
    expect(mocks.success).not.toHaveBeenCalled()
    expect(state.showDialog.value).toBe(true)
    unmount()
  })

  it('純空白顯示名稱不送出 API', async () => {
    const { state, unmount } = mountAdminRole()
    await flushPromises()
    state.openEdit(createAdminRole())
    state.form.display_name = '   '

    await state.submitAndClose()

    expect(mocks.warning).toHaveBeenCalledWith('請填寫顯示名稱')
    expect(mocks.update).not.toHaveBeenCalled()
    unmount()
  })
})
