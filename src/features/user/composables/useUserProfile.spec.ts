import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AppError } from '@/core/http/errors'
import type { UserDetail } from '../types'
import {
  useUserProfile,
  type UseUserProfileOptions,
  type UseUserProfileReturn,
} from './useUserProfile'

const mocks = vi.hoisted(() => ({
  applyUserDetailToAuthStore: vi.fn(),
  authStore: { user: { user_uuid: 'user-7' } as { user_uuid: string } | null },
  error: vi.fn(),
  getMe: vi.fn(),
  readProfileSnapshot: vi.fn(),
  refreshTokenIfSessionDriftedOnUserDetail: vi.fn(),
  showComposableApiErrorToast: vi.fn(),
  success: vi.fn(),
  syncFromUserDetail: vi.fn(),
  updateMe: vi.fn(),
  warning: vi.fn(),
}))

vi.mock('../api', () => ({
  userAPI: {
    getMe: mocks.getMe,
    updateMe: mocks.updateMe,
  },
}))

vi.mock('./userDetailSession', () => ({
  applyUserDetailToAuthStore: mocks.applyUserDetailToAuthStore,
  refreshTokenIfSessionDriftedOnUserDetail: mocks.refreshTokenIfSessionDriftedOnUserDetail,
}))

vi.mock('./userPreferencesSession', () => ({
  syncFromUserDetail: mocks.syncFromUserDetail,
}))

vi.mock('@/stores/auth', () => ({
  useAuthStore: () => mocks.authStore,
}))

vi.mock('@/offline/storage/profileSnapshotCache', () => ({
  readProfileSnapshot: mocks.readProfileSnapshot,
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

function createUserDetail(overrides: Partial<UserDetail> = {}): UserDetail {
  return {
    id: 7,
    user_uuid: 'user-7',
    username: 'william',
    email: 'william@example.com',
    is_active: true,
    role_name: 'user',
    active_modules: ['DIET_LOG'],
    profile: {
      nickname: '威廉',
      purpose: '健康管理',
      gender: 'M',
      birthday: '1990-01-01',
      avatar_url: null,
      carbs_ratio: 45,
      protein_ratio: 25,
      fat_ratio: 30,
      goal_type: 'maintain',
      calorie_offset: 0,
      target_weight_kg: 70,
      preferences: {
        diet_log: {
          search_keywords: ['雞胸肉'],
        },
      },
    },
    ...overrides,
  }
}

interface MountedUserProfile {
  state: UseUserProfileReturn
  unmount: () => void
}

function mountUserProfile(options?: UseUserProfileOptions): MountedUserProfile {
  let captured: UseUserProfileReturn | null = null
  const wrapper = mount(
    defineComponent({
      setup() {
        captured = useUserProfile(options)
        return () => h('div')
      },
    }),
  )
  if (!captured) throw new Error('User Profile composable was not created')
  return {
    state: captured,
    unmount: () => wrapper.unmount(),
  }
}

describe('useUserProfile', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.authStore.user = { user_uuid: 'user-7' }
    mocks.readProfileSnapshot.mockResolvedValue(null)
    mocks.getMe.mockResolvedValue({
      result: true,
      data: createUserDetail(),
    })
    mocks.updateMe.mockResolvedValue({
      result: true,
      data: createUserDetail(),
    })
  })

  it('預設掛載時取得個人資料並同步 session、preferences 與表單', async () => {
    const { state, unmount } = mountUserProfile()
    await flushPromises()
    const detail = createUserDetail()

    expect(mocks.getMe).toHaveBeenCalledTimes(1)
    expect(mocks.refreshTokenIfSessionDriftedOnUserDetail).toHaveBeenCalledWith(detail)
    expect(mocks.applyUserDetailToAuthStore).toHaveBeenCalledWith(detail)
    expect(mocks.syncFromUserDetail).toHaveBeenCalledWith(detail)
    expect(state.profileForm).toMatchObject({
      nickname: '威廉',
      birthday: '1990-01-01',
      carbs_ratio: 45,
      protein_ratio: 25,
      fat_ratio: 30,
      target_weight_kg: 70,
    })
    expect(state.isLoadingProfile.value).toBe(false)
    unmount()
  })

  it('autoFetchOnMount=false 時由呼叫端決定載入時機', async () => {
    const { state, unmount } = mountUserProfile({ autoFetchOnMount: false })
    await flushPromises()

    expect(mocks.getMe).not.toHaveBeenCalled()
    await state.fetchProfile()
    expect(mocks.getMe).toHaveBeenCalledTimes(1)
    unmount()
  })

  it('後端 profile 缺省營養欄位時套用安全預設值', async () => {
    mocks.getMe.mockResolvedValueOnce({
      result: true,
      data: createUserDetail({
        profile: {
          ...createUserDetail().profile!,
          carbs_ratio: undefined as never,
          protein_ratio: undefined as never,
          fat_ratio: undefined as never,
          goal_type: undefined as never,
          calorie_offset: undefined as never,
          target_weight_kg: undefined as never,
        },
      }),
    })
    const { state, unmount } = mountUserProfile()
    await flushPromises()

    expect(state.profileForm).toMatchObject({
      carbs_ratio: 50,
      protein_ratio: 20,
      fat_ratio: 30,
      goal_type: 'maintain',
      calorie_offset: 0,
      target_weight_kg: null,
    })
    unmount()
  })

  it('載入失敗時結束 loading 並交由共用 feedback', async () => {
    const error = new Error('Profile unavailable')
    mocks.getMe.mockRejectedValueOnce(error)
    const { state, unmount } = mountUserProfile()
    await flushPromises()

    expect(state.isLoadingProfile.value).toBe(false)
    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(error, '載入個人資料失敗')
    unmount()
  })

  function cachedSnapshot() {
    return {
      userUuid: 'user-7',
      gender: 'F' as const,
      birthday: '1985-05-05',
      goalType: 'cut',
      calorieOffset: -300,
      proteinRatio: 30,
      fatRatio: 20,
      carbsRatio: 50,
      targetWeightKg: 60,
      nickname: '快取暱稱',
      purpose: '快取簡介',
    }
  }

  it('本機有快取時，API 仍照常執行並覆蓋成最新資料', async () => {
    mocks.readProfileSnapshot.mockResolvedValue(cachedSnapshot())
    const { state, unmount } = mountUserProfile()
    await flushPromises()

    expect(mocks.getMe).toHaveBeenCalledTimes(1)
    expect(state.profileForm).toMatchObject({ nickname: '威廉', birthday: '1990-01-01' })
    unmount()
  })

  it('連不上伺服器但本機已有快取時，安靜保留快取資料，不跳錯誤', async () => {
    mocks.readProfileSnapshot.mockResolvedValue(cachedSnapshot())
    mocks.getMe.mockRejectedValueOnce(
      new AppError({ message: 'Network Error', code: 'UNKNOWN', status: 0, handled: false }),
    )
    const { state, unmount } = mountUserProfile()
    await flushPromises()

    expect(state.profileForm).toMatchObject({
      nickname: '快取暱稱',
      purpose: '快取簡介',
      birthday: '1985-05-05',
    })
    expect(mocks.showComposableApiErrorToast).not.toHaveBeenCalled()
    expect(state.isLoadingProfile.value).toBe(false)
    unmount()
  })

  it('本機有快取，但失敗原因不是連不上伺服器時仍照常顯示錯誤', async () => {
    mocks.readProfileSnapshot.mockResolvedValue(cachedSnapshot())
    const error = new Error('Some other failure')
    mocks.getMe.mockRejectedValueOnce(error)
    const { unmount } = mountUserProfile()
    await flushPromises()

    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(error, '載入個人資料失敗')
    unmount()
  })

  it('更新時將空白生日正規化為 null，成功後同步 session 並提示一次', async () => {
    const { state, unmount } = mountUserProfile({ autoFetchOnMount: false })
    state.profileForm.birthday = '   '

    const result = await state.updateProfile()

    expect(mocks.updateMe).toHaveBeenCalledWith(
      expect.objectContaining({
        birthday: null,
      }),
    )
    expect(mocks.refreshTokenIfSessionDriftedOnUserDetail).toHaveBeenCalledTimes(1)
    expect(mocks.applyUserDetailToAuthStore).toHaveBeenCalledTimes(1)
    expect(mocks.syncFromUserDetail).toHaveBeenCalledTimes(1)
    expect(mocks.success).toHaveBeenCalledWith('個人資料更新成功')
    expect(result).toEqual(createUserDetail())
    expect(state.isSavingProfile.value).toBe(false)
    unmount()
  })

  it('更新失敗時回傳 null、復原 saving 並交由共用 feedback', async () => {
    const error = new Error('Update failed')
    mocks.updateMe.mockRejectedValueOnce(error)
    const { state, unmount } = mountUserProfile({ autoFetchOnMount: false })

    await expect(state.updateProfile()).resolves.toBeNull()

    expect(state.isSavingProfile.value).toBe(false)
    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(error, '更新個人資料失敗')
    unmount()
  })

  it('更新 result=false 即使夾帶 data 也不污染 session，並回傳 null', async () => {
    mocks.updateMe.mockResolvedValueOnce({
      result: false,
      message: '生日格式錯誤',
      data: createUserDetail(),
    })
    const { state, unmount } = mountUserProfile({ autoFetchOnMount: false })

    await expect(state.updateProfile()).resolves.toBeNull()

    expect(mocks.error).toHaveBeenCalledWith('生日格式錯誤')
    expect(mocks.refreshTokenIfSessionDriftedOnUserDetail).not.toHaveBeenCalled()
    expect(mocks.applyUserDetailToAuthStore).not.toHaveBeenCalled()
    expect(mocks.syncFromUserDetail).not.toHaveBeenCalled()
    expect(mocks.success).not.toHaveBeenCalled()
    expect(state.isSavingProfile.value).toBe(false)
    unmount()
  })

  it('三大營養素比例不是 100% 時不送出 API', async () => {
    const { state, unmount } = mountUserProfile({ autoFetchOnMount: false })
    state.profileForm.carbs_ratio = 40
    state.profileForm.protein_ratio = 20
    state.profileForm.fat_ratio = 20

    await state.saveProfile()

    expect(mocks.warning).toHaveBeenCalledWith('三大營養素比例總和必須為 100% (當前: 80%)')
    expect(mocks.updateMe).not.toHaveBeenCalled()
    unmount()
  })

  it('儲存期間忽略重複操作，避免送出兩次 PATCH', async () => {
    const deferred = createDeferred<{
      result: boolean
      data: UserDetail
    }>()
    mocks.updateMe.mockReturnValueOnce(deferred.promise)
    const { state, unmount } = mountUserProfile({ autoFetchOnMount: false })

    const first = state.saveProfile()
    const second = state.saveProfile()

    expect(state.isSavingProfile.value).toBe(true)
    expect(mocks.updateMe).toHaveBeenCalledTimes(1)
    deferred.resolve({
      result: true,
      data: createUserDetail(),
    })
    await Promise.all([first, second])

    expect(mocks.updateMe).toHaveBeenCalledTimes(1)
    expect(mocks.success).toHaveBeenCalledTimes(1)
    expect(state.isSavingProfile.value).toBe(false)
    unmount()
  })
})
