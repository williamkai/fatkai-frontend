import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h, reactive, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { UserRole } from '@/core/types'
import type { UserInfo } from '@/features/auth/types'
import type { AdminUserItem, RoleItem } from '../types'
import { useAdminUser, type UseAdminUserReturn } from './useAdminUser'

const mocks = vi.hoisted(() => ({
  authStore: {
    user: null as UserInfo | null,
  },
  confirm: vi.fn(),
  error: vi.fn(),
  fetchData: vi.fn(),
  listRoles: vi.fn(),
  showComposableApiErrorToast: vi.fn(),
  success: vi.fn(),
  updateStatus: vi.fn(),
  useBaseList: vi.fn(),
}))

vi.mock('@/composables/useBaseList', () => ({
  useBaseList: mocks.useBaseList,
}))

vi.mock('../api', () => ({
  adminRoleAPI: {
    list: mocks.listRoles,
  },
  adminUserAPI: {
    list: vi.fn(),
    updateStatus: mocks.updateStatus,
  },
}))

vi.mock('@/core/ui/appErrorFeedback', () => ({
  showComposableApiErrorToast: mocks.showComposableApiErrorToast,
}))

vi.mock('@/stores/auth', () => ({
  useAuthStore: () => mocks.authStore,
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

function createAuthUser(): UserInfo {
  return {
    id: 1,
    user_uuid: 'self-user',
    username: 'admin',
    nickname: '管理員',
    role_name: UserRole.ADMIN,
    gender: 'M',
    active_modules: [],
  }
}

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

function createRoles(): RoleItem[] {
  return [
    {
      id: 1,
      name: UserRole.ADMIN,
      display_name: '管理員',
      permissions: [],
      is_default: false,
    },
    {
      id: 2,
      name: UserRole.USER,
      display_name: '一般使用者',
      permissions: [],
      is_default: true,
    },
  ]
}

interface MountedAdminUser {
  state: UseAdminUserReturn
  unmount: () => void
}

function mountAdminUser(users: AdminUserItem[] = [createAdminUser()]): MountedAdminUser {
  mocks.useBaseList.mockReturnValue({
    changePage: vi.fn(),
    fetchData: mocks.fetchData,
    handleSearch: vi.fn(),
    isLoading: ref(false),
    list: ref(users),
    queryParams: reactive({
      page: 1,
      per_page: 10,
      keyword: '',
    }),
    total: ref(users.length),
  })
  let captured: UseAdminUserReturn | null = null
  const wrapper = mount(
    defineComponent({
      setup() {
        captured = useAdminUser()
        return () => h('div')
      },
    }),
  )
  if (!captured) throw new Error('Admin User composable was not created')
  return {
    state: captured,
    unmount: () => wrapper.unmount(),
  }
}

describe('useAdminUser', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.authStore.user = createAuthUser()
    mocks.confirm.mockResolvedValue('confirm')
    mocks.fetchData.mockResolvedValue(undefined)
    mocks.listRoles.mockResolvedValue({
      result: true,
      data: createRoles(),
    })
    mocks.updateStatus.mockResolvedValue({
      data: createAdminUser(),
      result: true,
    })
  })

  it('掛載時載入 User 與 Role，並建立可選 Role labels', async () => {
    const { state, unmount } = mountAdminUser()
    await flushPromises()

    expect(mocks.fetchData).toHaveBeenCalledTimes(1)
    expect(mocks.listRoles).toHaveBeenCalledTimes(1)
    expect(state.roleOptions.value).toEqual([
      { label: '管理員', value: 1 },
      { label: '一般使用者', value: 2 },
    ])
    expect(state.isLoadingRoles.value).toBe(false)
    unmount()
  })

  it('禁止管理員編輯或停權自己', async () => {
    const self = createAdminUser({
      id: 1,
      user_uuid: 'self-user',
      role_id: 1,
      role_name: UserRole.ADMIN,
    })
    const { state, unmount } = mountAdminUser([self])
    await flushPromises()

    expect(state.isSelfUser(self)).toBe(true)
    state.openEdit(self)
    await state.handleToggleActive(self)

    expect(state.showDialog.value).toBe(false)
    expect(state.editForm.value).toBeNull()
    expect(mocks.confirm).not.toHaveBeenCalled()
    expect(mocks.updateStatus).not.toHaveBeenCalled()
    unmount()
  })

  it('編輯送出期間忽略重複操作，成功後刷新列表並關閉 Dialog', async () => {
    const user = createAdminUser()
    const deferred = createDeferred<unknown>()
    mocks.updateStatus.mockReturnValue(deferred.promise)
    const { state, unmount } = mountAdminUser([user])
    await flushPromises()
    mocks.fetchData.mockClear()

    state.openEdit(user)
    state.editForm.value!.role_id = 1
    const first = state.submitAndClose()
    const second = state.submitAndClose()

    expect(state.isSaving.value).toBe(true)
    expect(mocks.updateStatus).toHaveBeenCalledTimes(1)
    deferred.resolve({ data: createAdminUser(), result: true })
    await Promise.all([first, second])

    expect(mocks.updateStatus).toHaveBeenCalledWith(7, {
      role_id: 1,
      is_active: true,
    })
    expect(mocks.fetchData).toHaveBeenCalledTimes(1)
    expect(mocks.success).toHaveBeenCalledWith('更新成功')
    expect(state.showDialog.value).toBe(false)
    expect(state.isSaving.value).toBe(false)
    unmount()
  })

  it('更新失敗時保留 Dialog 與編輯資料供重試', async () => {
    const error = new Error('Update failed')
    mocks.updateStatus.mockRejectedValue(error)
    const user = createAdminUser()
    const { state, unmount } = mountAdminUser([user])
    await flushPromises()
    state.openEdit(user)

    await state.submitAndClose()

    expect(state.showDialog.value).toBe(true)
    expect(state.editForm.value).toMatchObject({ id: 7 })
    expect(state.isSaving.value).toBe(false)
    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(error, '更新失敗')
    unmount()
  })

  it('停權確認成功後送出反向狀態與動作訊息', async () => {
    const user = createAdminUser({ is_active: true })
    const { state, unmount } = mountAdminUser([user])
    await flushPromises()
    mocks.fetchData.mockClear()

    await state.handleToggleActive(user)

    expect(mocks.confirm).toHaveBeenCalledWith('確定要停權帳號「william」嗎？', '狀態變更', {
      type: 'warning',
      confirmButtonText: '確認',
      cancelButtonText: '取消',
    })
    expect(mocks.updateStatus).toHaveBeenCalledWith(7, { is_active: false })
    expect(mocks.success).toHaveBeenCalledWith('已停權該帳號')
    expect(mocks.fetchData).toHaveBeenCalledTimes(1)
    unmount()
  })

  it('更新 API result false 不誤報成功或刷新', async () => {
    mocks.updateStatus.mockResolvedValue({
      data: createAdminUser(),
      message: '角色不存在',
      result: false,
    })
    const user = createAdminUser()
    const { state, unmount } = mountAdminUser([user])
    await flushPromises()
    mocks.fetchData.mockClear()
    state.openEdit(user)

    await state.submitAndClose()

    expect(mocks.error).toHaveBeenCalledWith('角色不存在')
    expect(mocks.success).not.toHaveBeenCalled()
    expect(mocks.fetchData).not.toHaveBeenCalled()
    expect(state.showDialog.value).toBe(true)
    unmount()
  })

  it('取消停權確認時不呼叫 API 也不顯示錯誤', async () => {
    mocks.confirm.mockRejectedValue('cancel')
    const user = createAdminUser()
    const { state, unmount } = mountAdminUser([user])
    await flushPromises()

    await state.handleToggleActive(user)

    expect(mocks.updateStatus).not.toHaveBeenCalled()
    expect(mocks.showComposableApiErrorToast).not.toHaveBeenCalled()
    unmount()
  })
})
