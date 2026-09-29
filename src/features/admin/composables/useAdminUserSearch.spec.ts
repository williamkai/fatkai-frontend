import { mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AppError } from '@/core/http/errors'
import { UserRole } from '@/core/types'
import type { AdminUserItem } from '../types'
import { useAdminUserSearch, type UseAdminUserSearchReturn } from './useAdminUserSearch'

const mocks = vi.hoisted(() => ({
  error: vi.fn(),
  list: vi.fn(),
  showComposableApiErrorToast: vi.fn(),
  warning: vi.fn(),
}))

vi.mock('../api', () => ({
  adminUserAPI: {
    list: mocks.list,
  },
}))

vi.mock('@/core/ui/appErrorFeedback', () => ({
  showComposableApiErrorToast: mocks.showComposableApiErrorToast,
}))

vi.mock('element-plus', () => ({
  ElMessage: {
    error: mocks.error,
    warning: mocks.warning,
  },
}))

function createAdminUser(overrides: Partial<AdminUserItem> = {}): AdminUserItem {
  return {
    id: 7,
    user_uuid: 'target-user',
    username: 'william',
    email: 'william@example.com',
    is_active: true,
    created_at: '2026-07-25T00:00:00Z',
    role_id: 2,
    role_name: UserRole.USER,
    profile: null,
    module_access: [],
    ...overrides,
  }
}

interface Mounted {
  state: UseAdminUserSearchReturn
  unmount: () => void
}

function mountUseAdminUserSearch(): Mounted {
  let captured: UseAdminUserSearchReturn | null = null
  const wrapper = mount(
    defineComponent({
      setup() {
        captured = useAdminUserSearch()
        return () => h('div')
      },
    }),
  )
  if (!captured) throw new Error('useAdminUserSearch was not created')
  return { state: captured, unmount: () => wrapper.unmount() }
}

describe('useAdminUserSearch', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('M-024：較早的搜尋較晚回應時，不覆蓋較新搜尋的結果，也不提早結束 loading', async () => {
    let resolveOlder: (value: unknown) => void = () => undefined
    let resolveNewer: (value: unknown) => void = () => undefined
    mocks.list
      .mockReturnValueOnce(new Promise((resolve) => (resolveOlder = resolve)))
      .mockReturnValueOnce(new Promise((resolve) => (resolveNewer = resolve)))
    const { state, unmount } = mountUseAdminUserSearch()

    const older = state.searchUsers('a')
    const newer = state.searchUsers('ab')
    resolveNewer({
      result: true,
      data: {
        items: [createAdminUser({ id: 2 })],
        total: 1,
        page: 1,
        per_page: 20,
        total_pages: 1,
      },
    })
    await newer
    resolveOlder({
      result: true,
      data: {
        items: [createAdminUser({ id: 1 })],
        total: 1,
        page: 1,
        per_page: 20,
        total_pages: 1,
      },
    })
    await older

    expect(state.userOptions.value.map((user) => user.id)).toEqual([2])
    expect(state.isSearchingUsers.value).toBe(false)
    unmount()
  })

  it('M-024：較早搜尋失敗（reject）不清空較新搜尋已套用的選項、也不跳過期的錯誤', async () => {
    let rejectOlder: (reason: unknown) => void = () => undefined
    mocks.list
      .mockReturnValueOnce(new Promise((_, reject) => (rejectOlder = reject)))
      .mockResolvedValueOnce({
        result: true,
        data: {
          items: [createAdminUser({ id: 2 })],
          total: 1,
          page: 1,
          per_page: 20,
          total_pages: 1,
        },
      })
    const { state, unmount } = mountUseAdminUserSearch()

    const older = state.searchUsers('a')
    await state.searchUsers('ab')
    rejectOlder(new Error('late failure'))
    await older

    expect(state.userOptions.value.map((user) => user.id)).toEqual([2])
    expect(mocks.showComposableApiErrorToast).not.toHaveBeenCalled()
    unmount()
  })

  it('searchUsers 成功時填入選項；失敗（result:false）時清空並顯示錯誤訊息', async () => {
    mocks.list.mockResolvedValueOnce({
      result: true,
      data: { items: [createAdminUser()], total: 1, page: 1, per_page: 20, total_pages: 1 },
    })
    const { state, unmount } = mountUseAdminUserSearch()

    await state.searchUsers('will')
    expect(state.userOptions.value).toHaveLength(1)
    expect(mocks.list).toHaveBeenCalledWith({ keyword: 'will', per_page: 20 })

    mocks.list.mockResolvedValueOnce({ result: false, message: '查無資料', data: null })
    await state.searchUsers('none')

    expect(state.userOptions.value).toEqual([])
    expect(mocks.error).toHaveBeenCalledWith('查無資料')
    unmount()
  })

  it('searchUsers 遇到未經全域處理的錯誤（靜默錯誤碼）時，補上一次錯誤提示而非靜默失敗（M-01 迴歸測試）', async () => {
    const error = new AppError({ code: 'RES_NOT_FOUND', handled: false, message: '', status: 404 })
    mocks.list.mockRejectedValueOnce(error)
    const { state, unmount } = mountUseAdminUserSearch()

    await state.searchUsers('will')

    expect(state.userOptions.value).toEqual([])
    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(error, '搜尋使用者失敗')
    unmount()
  })

  it('selectAllUsers 超過單次上限時提示，並回傳目前頁的使用者供呼叫端全選', async () => {
    mocks.list.mockResolvedValueOnce({
      result: true,
      data: {
        items: [createAdminUser({ id: 1 }), createAdminUser({ id: 2 })],
        total: 500,
        page: 1,
        per_page: 200,
        total_pages: 3,
      },
    })
    const { state, unmount } = mountUseAdminUserSearch()

    const users = await state.selectAllUsers()

    expect(users.map((u) => u.id)).toEqual([1, 2])
    expect(mocks.warning).toHaveBeenCalledWith(expect.stringContaining('超過單次上限'))
    unmount()
  })
})
