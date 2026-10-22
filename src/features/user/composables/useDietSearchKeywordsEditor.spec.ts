import { beforeEach, describe, expect, it, vi } from 'vitest'
import {
  DEFAULT_DIET_SEARCH_KEYWORDS,
  DIET_SEARCH_KEYWORD_MAX,
  DIET_SEARCH_KEYWORD_MAX_LEN,
} from '../constants/dietSearchKeywords'
import type { UserDetail } from '../types'
import {
  clearPreferencesSession,
  preferencesState,
  syncFromUserDetail,
} from './userPreferencesSession'
import { useDietSearchKeywordsEditor } from './useDietSearchKeywordsEditor'

const mocks = vi.hoisted(() => ({
  applyUserDetailToAuthStore: vi.fn(),
  ensureLoaded: vi.fn(),
  loadFailed: { value: false },
  error: vi.fn(),
  refreshTokenIfSessionDriftedOnUserDetail: vi.fn(),
  showComposableApiErrorToast: vi.fn(),
  success: vi.fn(),
  updateMe: vi.fn(),
  warning: vi.fn(),
}))

vi.mock('../api', () => ({
  userAPI: {
    updateMe: mocks.updateMe,
  },
}))

vi.mock('./userDetailSession', () => ({
  applyUserDetailToAuthStore: mocks.applyUserDetailToAuthStore,
  refreshTokenIfSessionDriftedOnUserDetail: mocks.refreshTokenIfSessionDriftedOnUserDetail,
}))

vi.mock('./useUserPreferences', () => ({
  useUserPreferences: () => ({
    dietSearchKeywords: { value: [] },
    loadFailed: mocks.loadFailed,
    ensureLoaded: mocks.ensureLoaded,
    isLoading: { value: false },
  }),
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

function createUserDetail(keywords: string[] = []): UserDetail {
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

describe('useDietSearchKeywordsEditor', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
    clearPreferencesSession()
    mocks.updateMe.mockResolvedValue({
      result: true,
      data: createUserDetail(['雞胸肉', '乳清']),
    })
  })

  it('偏好載入失敗時不送出儲存與恢復預設', async () => {
    mocks.loadFailed.value = true
    const editor = useDietSearchKeywordsEditor()

    expect(await editor.saveDietSearchKeywords(['雞胸肉'])).toBe(false)
    expect(await editor.clearDietSearchKeywords()).toBe(false)
    expect(mocks.updateMe).not.toHaveBeenCalled()
    mocks.loadFailed.value = false
  })

  it('沿用 preferences 的自訂值，沒有自訂值時改用預設捷徑副本', () => {
    syncFromUserDetail(createUserDetail(['雞胸肉', '乳清']))
    const editor = useDietSearchKeywordsEditor()

    editor.loadEditableFromState()
    expect(editor.editableKeywords.value).toEqual(['雞胸肉', '乳清'])

    preferencesState.value = { diet_log: { search_keywords: [] } }
    editor.loadEditableFromState()
    expect(editor.editableKeywords.value).toEqual(DEFAULT_DIET_SEARCH_KEYWORDS)
    expect(editor.editableKeywords.value).not.toBe(DEFAULT_DIET_SEARCH_KEYWORDS)
  })

  it('ensureLoaded 直接委派偏好載入流程', async () => {
    const editor = useDietSearchKeywordsEditor()

    await editor.ensureLoaded()

    expect(mocks.ensureLoaded).toHaveBeenCalledTimes(1)
  })

  it('新增關鍵字會 trim，空白則直接忽略', () => {
    const editor = useDietSearchKeywordsEditor()

    expect(editor.addEditableKeyword(['全家'], '  雞胸肉  ')).toEqual(['全家', '雞胸肉'])
    expect(editor.addEditableKeyword(['全家'], '   ')).toBeNull()
    expect(mocks.warning).not.toHaveBeenCalled()
  })

  it.each([
    {
      name: '過長',
      current: [] as string[],
      raw: '長'.repeat(DIET_SEARCH_KEYWORD_MAX_LEN + 1),
      message: `關鍵字不可超過 ${DIET_SEARCH_KEYWORD_MAX_LEN} 字`,
    },
    {
      name: '重複',
      current: ['雞胸肉'],
      raw: '雞胸肉',
      message: '此關鍵字已存在',
    },
    {
      name: '超過數量',
      current: Array.from({ length: DIET_SEARCH_KEYWORD_MAX }, (_, index) => `關鍵字${index}`),
      raw: '新關鍵字',
      message: `最多 ${DIET_SEARCH_KEYWORD_MAX} 個搜尋捷徑`,
    },
  ])('$name 的關鍵字不加入並顯示原因', ({ current, raw, message }) => {
    const editor = useDietSearchKeywordsEditor()

    expect(editor.addEditableKeyword(current, raw)).toBeNull()
    expect(mocks.warning).toHaveBeenCalledWith(message)
  })

  it('儲存前正規化空白與重複值，成功後同步 session 與編輯狀態', async () => {
    const detail = createUserDetail(['雞胸肉', '乳清'])
    mocks.updateMe.mockResolvedValueOnce({ result: true, data: detail })
    const editor = useDietSearchKeywordsEditor()

    await expect(editor.saveDietSearchKeywords([' 雞胸肉 ', '', '雞胸肉', '乳清'])).resolves.toBe(
      true,
    )

    expect(mocks.updateMe).toHaveBeenCalledWith({
      preferences: {
        diet_log: {
          search_keywords: ['雞胸肉', '乳清'],
        },
      },
    })
    expect(mocks.refreshTokenIfSessionDriftedOnUserDetail).toHaveBeenCalledWith(detail)
    expect(mocks.applyUserDetailToAuthStore).toHaveBeenCalledWith(detail)
    expect(preferencesState.value?.diet_log?.search_keywords).toEqual(['雞胸肉', '乳清'])
    expect(editor.editableKeywords.value).toEqual(['雞胸肉', '乳清'])
    expect(mocks.success).toHaveBeenCalledWith('搜尋捷徑已儲存')
    expect(editor.isSaving.value).toBe(false)
  })

  it('正規化後沒有關鍵字時不送出 API', async () => {
    const editor = useDietSearchKeywordsEditor()

    await expect(editor.saveDietSearchKeywords(['', '   '])).resolves.toBe(false)

    expect(mocks.warning).toHaveBeenCalledWith('請至少保留一個搜尋捷徑，或使用恢復預設')
    expect(mocks.updateMe).not.toHaveBeenCalled()
  })

  it('恢復預設時送出空陣列並重設編輯狀態', async () => {
    const detail = createUserDetail([])
    mocks.updateMe.mockResolvedValueOnce({ result: true, data: detail })
    const editor = useDietSearchKeywordsEditor()
    editor.editableKeywords.value = ['自訂']

    await expect(editor.clearDietSearchKeywords()).resolves.toBe(true)

    expect(mocks.updateMe).toHaveBeenCalledWith({
      preferences: {
        diet_log: {
          search_keywords: [],
        },
      },
    })
    expect(editor.editableKeywords.value).toEqual(DEFAULT_DIET_SEARCH_KEYWORDS)
    expect(mocks.success).toHaveBeenCalledWith('已恢復預設搜尋捷徑')
    expect(editor.isSaving.value).toBe(false)
  })

  it.each([
    ['儲存', 'saveDietSearchKeywords'] as const,
    ['恢復預設', 'clearDietSearchKeywords'] as const,
  ])('%s失敗時復原 saving 並交由共用 feedback', async (name, method) => {
    const error = new Error(`${name} failed`)
    mocks.updateMe.mockRejectedValueOnce(error)
    const editor = useDietSearchKeywordsEditor()

    const result =
      method === 'saveDietSearchKeywords'
        ? await editor.saveDietSearchKeywords(['雞胸肉'])
        : await editor.clearDietSearchKeywords()

    expect(result).toBe(false)
    expect(editor.isSaving.value).toBe(false)
    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(
      error,
      method === 'saveDietSearchKeywords' ? '儲存搜尋捷徑失敗' : '恢復預設失敗',
    )
  })

  it.each([
    ['儲存', 'saveDietSearchKeywords', '儲存搜尋捷徑失敗'] as const,
    ['恢復預設', 'clearDietSearchKeywords', '恢復預設失敗'] as const,
  ])('%s的 result=false 顯示業務錯誤且不寫入本機狀態', async (_, method, fallback) => {
    mocks.updateMe.mockResolvedValueOnce({
      result: false,
      data: null,
    })
    const editor = useDietSearchKeywordsEditor()
    editor.editableKeywords.value = ['原值']

    const result =
      method === 'saveDietSearchKeywords'
        ? await editor.saveDietSearchKeywords(['新值'])
        : await editor.clearDietSearchKeywords()

    expect(result).toBe(false)
    expect(mocks.error).toHaveBeenCalledWith(fallback)
    expect(mocks.applyUserDetailToAuthStore).not.toHaveBeenCalled()
    expect(editor.editableKeywords.value).toEqual(['原值'])
    expect(editor.isSaving.value).toBe(false)
  })

  it('寫入期間忽略儲存與重設的重複操作，避免送出兩次 PATCH', async () => {
    const deferred = createDeferred<{
      result: boolean
      data: UserDetail
    }>()
    mocks.updateMe.mockReturnValueOnce(deferred.promise)
    const editor = useDietSearchKeywordsEditor()

    const first = editor.saveDietSearchKeywords(['雞胸肉'])
    const second = editor.clearDietSearchKeywords()

    expect(editor.isSaving.value).toBe(true)
    expect(mocks.updateMe).toHaveBeenCalledTimes(1)
    await expect(second).resolves.toBe(false)
    deferred.resolve({
      result: true,
      data: createUserDetail(['雞胸肉']),
    })
    await expect(first).resolves.toBe(true)

    expect(mocks.updateMe).toHaveBeenCalledTimes(1)
    expect(mocks.success).toHaveBeenCalledTimes(1)
    expect(editor.isSaving.value).toBe(false)
  })
})
