import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { UserInfo } from '@/features/auth/types'
import type { UserDetail } from '../types'
import {
  applyUserDetailToAuthStore,
  refreshTokenIfSessionDriftedOnUserDetail,
} from './userDetailSession'

const mocks = vi.hoisted(() => ({
  authStore: {
    mergeSessionUser: vi.fn(),
    refreshSuccess: vi.fn(),
    user: null as UserInfo | null,
  },
  refresh: vi.fn(),
  showComposableApiErrorToast: vi.fn(),
  warning: vi.fn(),
  writeProfileSnapshot: vi.fn(),
}))

vi.mock('@/features/auth/api', () => ({
  authAPI: {
    refresh: mocks.refresh,
  },
}))

vi.mock('@/offline/storage/profileSnapshotCache', () => ({
  writeProfileSnapshot: mocks.writeProfileSnapshot,
}))

vi.mock('@/core/ui/appErrorFeedback', () => ({
  showComposableApiErrorToast: mocks.showComposableApiErrorToast,
}))

vi.mock('@/stores/auth', () => ({
  useAuthStore: () => mocks.authStore,
}))

vi.mock('element-plus', () => ({
  ElMessage: {
    warning: mocks.warning,
  },
}))

function createUserInfo(overrides: Partial<UserInfo> = {}): UserInfo {
  return {
    id: 7,
    user_uuid: 'user-7',
    username: 'william',
    nickname: '威廉',
    role_name: 'user',
    gender: 'M',
    active_modules: ['FOOD_LIB', 'FILES'],
    ...overrides,
  }
}

function createUserDetail(overrides: Partial<UserDetail> = {}): UserDetail {
  return {
    id: 7,
    user_uuid: 'user-7',
    username: 'william',
    email: 'william@example.com',
    is_active: true,
    role_name: 'user',
    active_modules: ['FOOD_LIB', 'FILES'],
    profile: {
      nickname: '威廉',
      purpose: '健康管理',
      gender: 'M',
      birthday: '1990-01-01',
      avatar_url: null,
      carbs_ratio: 50,
      protein_ratio: 20,
      fat_ratio: 30,
      goal_type: 'maintain',
      calorie_offset: 0,
      target_weight_kg: 70,
    },
    ...overrides,
  }
}

describe('userDetailSession', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.writeProfileSnapshot.mockResolvedValue(undefined)
    mocks.authStore.user = createUserInfo()
  })

  it('沒有登入快照時不嘗試 refresh', async () => {
    mocks.authStore.user = null

    await refreshTokenIfSessionDriftedOnUserDetail(createUserDetail())

    expect(mocks.refresh).not.toHaveBeenCalled()
  })

  it('Role 與 Module 集合相同時忽略順序、大小寫與空白，不做多餘 refresh', async () => {
    const detail = createUserDetail({
      active_modules: [' files ', 'food_lib'],
    })

    await refreshTokenIfSessionDriftedOnUserDetail(detail)

    expect(mocks.refresh).not.toHaveBeenCalled()
  })

  it.each([
    {
      name: 'Role 改變',
      detail: createUserDetail({ role_name: 'admin' }),
    },
    {
      name: 'Module 集合改變',
      detail: createUserDetail({ active_modules: ['FOOD_LIB', 'FINANCE'] }),
    },
  ])('$name 時 refresh Cookie claims 並以後端 user 覆寫 session', async ({ detail }) => {
    const refreshedUser = createUserInfo({
      role_name: detail.role_name,
      active_modules: detail.active_modules ?? [],
    })
    mocks.refresh.mockResolvedValue({
      result: true,
      data: {
        access_token: 'cookie-access-value',
        refresh_token: 'cookie-refresh-value',
        token_type: 'bearer',
        user: refreshedUser,
      },
    })

    await refreshTokenIfSessionDriftedOnUserDetail(detail)

    expect(mocks.refresh).toHaveBeenCalledTimes(1)
    expect(mocks.authStore.refreshSuccess).toHaveBeenCalledWith(refreshedUser)
  })

  it('PATCH 回應省略 active_modules 時不誤判 session drift', async () => {
    const detail = createUserDetail({ active_modules: undefined })

    await refreshTokenIfSessionDriftedOnUserDetail(detail)

    expect(mocks.refresh).not.toHaveBeenCalled()
  })

  it('refresh 失敗時保留呼叫端後續 merge 的可能，並只補一則 warning', async () => {
    const error = new Error('Refresh unavailable')
    mocks.refresh.mockRejectedValue(error)

    await expect(
      refreshTokenIfSessionDriftedOnUserDetail(createUserDetail({ active_modules: ['FINANCE'] })),
    ).resolves.toBeUndefined()

    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(
      error,
      '權限已更新，請重新登入以同步憑證',
      { variant: 'warning' },
    )
  })

  it('refresh result=false 不以殘留 data 覆寫 session，並提示重新登入', async () => {
    mocks.refresh.mockResolvedValueOnce({
      result: false,
      message: 'Cookie 已過期',
      data: {
        user: createUserInfo({ role_name: 'admin' }),
      },
    })

    await refreshTokenIfSessionDriftedOnUserDetail(
      createUserDetail({ active_modules: ['FINANCE'] }),
    )

    expect(mocks.authStore.refreshSuccess).not.toHaveBeenCalled()
    expect(mocks.warning).toHaveBeenCalledWith('Cookie 已過期')
  })

  it('套用 UserDetail 時正規化空白 gender，且省略的 Module 不覆蓋既有值', () => {
    applyUserDetailToAuthStore(
      createUserDetail({
        active_modules: undefined,
        profile: {
          ...createUserDetail().profile!,
          gender: null,
          nickname: null,
        },
      }),
    )

    expect(mocks.authStore.mergeSessionUser).toHaveBeenCalledWith({
      id: 7,
      user_uuid: 'user-7',
      username: 'william',
      role_name: 'user',
      nickname: null,
      gender: null,
    })
  })

  it('UserDetail 帶 active_modules 時同步更新 Module 快照', () => {
    applyUserDetailToAuthStore(
      createUserDetail({
        active_modules: ['FINANCE'],
      }),
    )

    expect(mocks.authStore.mergeSessionUser).toHaveBeenCalledWith(
      expect.objectContaining({
        active_modules: ['FINANCE'],
      }),
    )
  })

  it('套用 UserDetail 時 best-effort 寫入離線 profile 快照', () => {
    const detail = createUserDetail()

    applyUserDetailToAuthStore(detail)

    expect(mocks.writeProfileSnapshot).toHaveBeenCalledWith('user-7', detail.profile)
  })

  it('L-079：離線 profile 快照寫入 reject（配額不足、私密模式等）時被接住並記錄警告，session merge 不受影響', async () => {
    const warnSpy = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const failure = new Error('QuotaExceededError')
    mocks.writeProfileSnapshot.mockRejectedValueOnce(failure)

    applyUserDetailToAuthStore(createUserDetail())
    await new Promise((resolve) => setTimeout(resolve, 0))

    expect(mocks.authStore.mergeSessionUser).toHaveBeenCalled()
    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('profile'), failure)
    warnSpy.mockRestore()
  })
})
