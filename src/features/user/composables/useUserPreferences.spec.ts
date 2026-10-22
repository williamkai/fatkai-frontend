import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { UserDetail } from '../types'
import {
  clearPreferencesSession,
  hasPreferencesSession,
  preferencesState,
  syncFromUserDetail,
} from './userPreferencesSession'
import { useUserPreferences } from './useUserPreferences'

const mocks = vi.hoisted(() => ({
  applyUserDetailToAuthStore: vi.fn(),
  authStore: {
    isLoggedIn: true,
    user: { user_uuid: 'user-7' } as { user_uuid: string } | null,
  },
  getMe: vi.fn(),
  refreshTokenIfSessionDriftedOnUserDetail: vi.fn(),
  showComposableApiErrorToast: vi.fn(),
}))

vi.mock('@/stores/auth', () => ({
  useAuthStore: () => mocks.authStore,
}))

vi.mock('../api', () => ({
  userAPI: {
    getMe: mocks.getMe,
  },
}))

vi.mock('./userDetailSession', () => ({
  applyUserDetailToAuthStore: mocks.applyUserDetailToAuthStore,
  refreshTokenIfSessionDriftedOnUserDetail: mocks.refreshTokenIfSessionDriftedOnUserDetail,
}))

vi.mock('@/core/ui/appErrorFeedback', () => ({
  showComposableApiErrorToast: mocks.showComposableApiErrorToast,
}))

function createUserDetail(keywords: string[] = ['雞胸肉']): UserDetail {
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
      carbs_ratio: 50,
      protein_ratio: 20,
      fat_ratio: 30,
      goal_type: 'maintain',
      calorie_offset: 0,
      target_weight_kg: 70,
      preferences: {
        diet_log: {
          search_keywords: keywords,
        },
      },
    },
  }
}

describe('useUserPreferences', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
    clearPreferencesSession()
    mocks.authStore.isLoggedIn = true
    mocks.authStore.user = { user_uuid: 'user-7' }
    mocks.getMe.mockResolvedValue({
      result: true,
      data: createUserDetail(),
    })
  })

  it('未登入時清除前一位使用者狀態且不呼叫 API', async () => {
    syncFromUserDetail(createUserDetail(['前一位']))
    mocks.authStore.isLoggedIn = false
    const preferences = useUserPreferences()

    await preferences.ensureLoaded()

    expect(hasPreferencesSession()).toBe(false)
    expect(preferencesState.value).toBeNull()
    expect(mocks.getMe).not.toHaveBeenCalled()
  })

  it('記憶體已有目前 session 時直接提供 computed 關鍵字', async () => {
    syncFromUserDetail(createUserDetail(['全家', '乳清']))
    const preferences = useUserPreferences()

    await preferences.ensureLoaded()

    expect(preferences.dietSearchKeywords.value).toEqual(['全家', '乳清'])
    expect(mocks.getMe).not.toHaveBeenCalled()
  })

  it('noteTagShortcuts 沒有自訂值時為空陣列（無通用預設，交由呼叫端隱藏快篩列）', async () => {
    syncFromUserDetail(createUserDetail())
    const preferences = useUserPreferences()

    await preferences.ensureLoaded()

    expect(preferences.noteTagShortcuts.value).toEqual([])
  })

  it('noteTagShortcuts 沿用 preferences.note.tag_shortcuts 的自訂值', async () => {
    const detail = createUserDetail()
    detail.profile!.preferences = { note: { tag_shortcuts: ['旅行', '健身'] } }
    syncFromUserDetail(detail)
    const preferences = useUserPreferences()

    await preferences.ensureLoaded()

    expect(preferences.noteTagShortcuts.value).toEqual(['旅行', '健身'])
  })

  it('記憶體是前一位使用者的偏好時不沿用，改取目前使用者資料', async () => {
    syncFromUserDetail(createUserDetail(['前一位']))
    mocks.authStore.user = { user_uuid: 'user-8' }
    mocks.getMe.mockResolvedValue({
      result: true,
      data: { ...createUserDetail(['目前使用者']), user_uuid: 'user-8' },
    })
    const preferences = useUserPreferences()

    await preferences.ensureLoaded()

    expect(mocks.getMe).toHaveBeenCalledTimes(1)
    expect(preferences.dietSearchKeywords.value).toEqual(['目前使用者'])
  })

  it('記憶體遺失但同一使用者 cache 存在時 hydrate，不重打 API', async () => {
    syncFromUserDetail(createUserDetail(['快取關鍵字']))
    preferencesState.value = null
    const preferences = useUserPreferences()

    await preferences.ensureLoaded()

    expect(preferences.dietSearchKeywords.value).toEqual(['快取關鍵字'])
    expect(mocks.getMe).not.toHaveBeenCalled()
  })

  it('本次啟動 bootstrap 打 API 失敗（loadedForUserUuid 仍是 null），但 authStore 已知目前使用者且 localStorage 有上次快取時直接使用，不再打 API', async () => {
    localStorage.setItem(
      'user_preferences:user-7',
      JSON.stringify({ diet_log: { search_keywords: ['bootstrap 失敗前存的快取'] } }),
    )
    const preferences = useUserPreferences()

    await preferences.ensureLoaded()

    expect(preferences.dietSearchKeywords.value).toEqual(['bootstrap 失敗前存的快取'])
    expect(mocks.getMe).not.toHaveBeenCalled()
    expect(mocks.showComposableApiErrorToast).not.toHaveBeenCalled()
  })

  it('沒有 session 或 cache 時取得 UserDetail 並依序同步權限與偏好', async () => {
    const detail = createUserDetail(['雞胸肉', '乳清'])
    mocks.getMe.mockResolvedValueOnce({ result: true, data: detail })
    const preferences = useUserPreferences()

    await preferences.ensureLoaded()

    expect(mocks.getMe).toHaveBeenCalledTimes(1)
    expect(mocks.refreshTokenIfSessionDriftedOnUserDetail).toHaveBeenCalledWith(detail)
    expect(mocks.applyUserDetailToAuthStore).toHaveBeenCalledWith(detail)
    expect(preferences.dietSearchKeywords.value).toEqual(['雞胸肉', '乳清'])
    expect(preferences.isLoading.value).toBe(false)
  })

  it('API 失敗時復原 loading 並交由共用 feedback', async () => {
    const error = new Error('Preferences unavailable')
    mocks.getMe.mockRejectedValueOnce(error)
    const preferences = useUserPreferences()

    await preferences.ensureLoaded()

    expect(preferences.isLoading.value).toBe(false)
    expect(preferences.loadFailed.value).toBe(true)
    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(error, '載入偏好設定失敗')
  })

  it('回應 result=false 時標記 loadFailed；之後成功載入會復原', async () => {
    mocks.getMe.mockResolvedValueOnce({ result: false, data: null })
    const preferences = useUserPreferences()

    await preferences.ensureLoaded()
    expect(preferences.loadFailed.value).toBe(true)

    mocks.getMe.mockResolvedValueOnce({ result: true, data: createUserDetail() })
    await preferences.ensureLoaded()
    expect(preferences.loadFailed.value).toBe(false)
  })
})
