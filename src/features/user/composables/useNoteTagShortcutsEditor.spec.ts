import { beforeEach, describe, expect, it, vi } from 'vitest'
import { NOTE_TAG_SHORTCUT_MAX, NOTE_TAG_SHORTCUT_MAX_LEN } from '../constants/noteTagShortcuts'
import type { UserDetail } from '../types'
import {
  clearPreferencesSession,
  preferencesState,
  syncFromUserDetail,
} from './userPreferencesSession'
import { useNoteTagShortcutsEditor } from './useNoteTagShortcutsEditor'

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
    noteTagShortcuts: { value: [] },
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

function createUserDetail(tags: string[] = []): UserDetail {
  return {
    id: 7,
    user_uuid: 'user-7',
    username: 'william',
    email: 'william@example.com',
    is_active: true,
    role_name: 'user',
    active_modules: ['NOTE'],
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
        note: {
          tag_shortcuts: tags,
        },
      },
    },
  }
}

describe('useNoteTagShortcutsEditor', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    localStorage.clear()
    clearPreferencesSession()
    mocks.loadFailed.value = false
    mocks.updateMe.mockResolvedValue({
      result: true,
      data: createUserDetail(['旅行', '健身']),
    })
  })

  it('沿用 preferences 的自訂值，沒有自訂值時為空陣列（無通用預設）', () => {
    syncFromUserDetail(createUserDetail(['旅行', '健身']))
    const editor = useNoteTagShortcutsEditor()

    editor.loadEditableFromState()
    expect(editor.editableTags.value).toEqual(['旅行', '健身'])

    preferencesState.value = { note: { tag_shortcuts: [] } }
    editor.loadEditableFromState()
    expect(editor.editableTags.value).toEqual([])
  })

  it('ensureLoaded 直接委派偏好載入流程', async () => {
    const editor = useNoteTagShortcutsEditor()

    await editor.ensureLoaded()

    expect(mocks.ensureLoaded).toHaveBeenCalledTimes(1)
  })

  it('偏好載入失敗時拒絕儲存，不呼叫 updateMe 以免覆蓋伺服器上的快篩', async () => {
    mocks.loadFailed.value = true
    const editor = useNoteTagShortcutsEditor()

    await expect(editor.saveNoteTagShortcuts(['旅行'])).resolves.toBe(false)
    expect(mocks.updateMe).not.toHaveBeenCalled()
  })

  it('新增標籤會 trim，空白則直接忽略', () => {
    const editor = useNoteTagShortcutsEditor()

    expect(editor.addEditableTag(['讀書'], '  旅行  ')).toEqual(['讀書', '旅行'])
    expect(editor.addEditableTag(['讀書'], '   ')).toBeNull()
    expect(mocks.warning).not.toHaveBeenCalled()
  })

  it.each([
    {
      name: '過長',
      current: [] as string[],
      raw: '長'.repeat(NOTE_TAG_SHORTCUT_MAX_LEN + 1),
      message: `標籤不可超過 ${NOTE_TAG_SHORTCUT_MAX_LEN} 字`,
    },
    {
      name: '重複',
      current: ['旅行'],
      raw: '旅行',
      message: '此標籤已存在',
    },
    {
      name: '超過數量',
      current: Array.from({ length: NOTE_TAG_SHORTCUT_MAX }, (_, index) => `標籤${index}`),
      raw: '新標籤',
      message: `最多 ${NOTE_TAG_SHORTCUT_MAX} 個標籤快篩`,
    },
  ])('$name 的標籤不加入並顯示原因', ({ current, raw, message }) => {
    const editor = useNoteTagShortcutsEditor()

    expect(editor.addEditableTag(current, raw)).toBeNull()
    expect(mocks.warning).toHaveBeenCalledWith(message)
  })

  it('儲存前正規化空白與重複值，成功後同步 session 與編輯狀態', async () => {
    const detail = createUserDetail(['旅行', '健身'])
    mocks.updateMe.mockResolvedValueOnce({ result: true, data: detail })
    const editor = useNoteTagShortcutsEditor()

    await expect(editor.saveNoteTagShortcuts([' 旅行 ', '', '旅行', '健身'])).resolves.toBe(true)

    expect(mocks.updateMe).toHaveBeenCalledWith({
      preferences: {
        note: {
          tag_shortcuts: ['旅行', '健身'],
        },
      },
    })
    expect(mocks.refreshTokenIfSessionDriftedOnUserDetail).toHaveBeenCalledWith(detail)
    expect(mocks.applyUserDetailToAuthStore).toHaveBeenCalledWith(detail)
    expect(preferencesState.value?.note?.tag_shortcuts).toEqual(['旅行', '健身'])
    expect(editor.editableTags.value).toEqual(['旅行', '健身'])
    expect(mocks.success).toHaveBeenCalledWith('標籤快篩已儲存')
    expect(editor.isSaving.value).toBe(false)
  })

  it('正規化後沒有標籤時仍送出空陣列（清空是合法狀態，不用另外的恢復預設）', async () => {
    const detail = createUserDetail([])
    mocks.updateMe.mockResolvedValueOnce({ result: true, data: detail })
    const editor = useNoteTagShortcutsEditor()

    await expect(editor.saveNoteTagShortcuts(['', '   '])).resolves.toBe(true)

    expect(mocks.updateMe).toHaveBeenCalledWith({
      preferences: {
        note: {
          tag_shortcuts: [],
        },
      },
    })
    expect(editor.editableTags.value).toEqual([])
  })

  it('儲存失敗時復原 saving 並交由共用 feedback', async () => {
    const error = new Error('save failed')
    mocks.updateMe.mockRejectedValueOnce(error)
    const editor = useNoteTagShortcutsEditor()

    const result = await editor.saveNoteTagShortcuts(['旅行'])

    expect(result).toBe(false)
    expect(editor.isSaving.value).toBe(false)
    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(error, '儲存標籤快篩失敗')
  })

  it('result=false 顯示業務錯誤且不寫入本機狀態', async () => {
    mocks.updateMe.mockResolvedValueOnce({
      result: false,
      data: null,
    })
    const editor = useNoteTagShortcutsEditor()
    editor.editableTags.value = ['原值']

    const result = await editor.saveNoteTagShortcuts(['新值'])

    expect(result).toBe(false)
    expect(mocks.error).toHaveBeenCalledWith('儲存標籤快篩失敗')
    expect(mocks.applyUserDetailToAuthStore).not.toHaveBeenCalled()
    expect(editor.editableTags.value).toEqual(['原值'])
    expect(editor.isSaving.value).toBe(false)
  })

  it('寫入期間忽略重複的儲存操作，避免送出兩次 PATCH', async () => {
    const deferred = createDeferred<{
      result: boolean
      data: UserDetail
    }>()
    mocks.updateMe.mockReturnValueOnce(deferred.promise)
    const editor = useNoteTagShortcutsEditor()

    const first = editor.saveNoteTagShortcuts(['旅行'])
    const second = editor.saveNoteTagShortcuts(['健身'])

    expect(editor.isSaving.value).toBe(true)
    expect(mocks.updateMe).toHaveBeenCalledTimes(1)
    await expect(second).resolves.toBe(false)
    deferred.resolve({
      result: true,
      data: createUserDetail(['旅行']),
    })
    await expect(first).resolves.toBe(true)

    expect(mocks.updateMe).toHaveBeenCalledTimes(1)
    expect(mocks.success).toHaveBeenCalledTimes(1)
    expect(editor.isSaving.value).toBe(false)
  })
})
