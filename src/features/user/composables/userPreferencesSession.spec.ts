import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import {
  DEFAULT_DIET_SEARCH_KEYWORDS,
  DIET_SEARCH_KEYWORD_MAX,
  DIET_SEARCH_KEYWORD_MAX_LEN,
} from '../constants/dietSearchKeywords'
import { NOTE_TAG_SHORTCUT_MAX, NOTE_TAG_SHORTCUT_MAX_LEN } from '../constants/noteTagShortcuts'
import type { UserDetail, UserPreferences } from '../types'
import {
  clearPreferencesSession,
  getLoadedForUserUuid,
  hasPreferencesSession,
  normalizeDietSearchKeywords,
  normalizeNoteTagShortcuts,
  preferencesState,
  readPreferencesCache,
  resolveDietSearchKeywords,
  resolveNoteTagShortcuts,
  syncFromUserDetail,
  tryLoadPreferencesFromCache,
} from './userPreferencesSession'

function createUserDetail(preferences?: UserPreferences): UserDetail {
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
      preferences,
    },
  }
}

describe('userPreferencesSession', () => {
  beforeEach(() => {
    localStorage.clear()
    clearPreferencesSession()
  })

  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('從 UserDetail 同步記憶體、使用者識別與 localStorage cache', () => {
    const preferences: UserPreferences = {
      version: 2,
      diet_log: {
        search_keywords: ['雞胸肉', '乳清'],
      },
    }

    syncFromUserDetail(createUserDetail(preferences))

    expect(preferencesState.value).toEqual(preferences)
    expect(getLoadedForUserUuid()).toBe('user-7')
    expect(hasPreferencesSession()).toBe(true)
    expect(readPreferencesCache('user-7')).toEqual(preferences)
  })

  it('profile 沒有 preferences 時同步為空物件而非殘留前一位使用者資料', () => {
    syncFromUserDetail(createUserDetail({ version: 1 }))
    syncFromUserDetail(createUserDetail())

    expect(preferencesState.value).toEqual({})
    expect(readPreferencesCache('user-7')).toEqual({})
  })

  it('保有載入使用者識別時可由 cache hydrate 記憶體狀態', () => {
    const preferences: UserPreferences = {
      diet_log: { search_keywords: ['全家'] },
    }
    syncFromUserDetail(createUserDetail(preferences))
    preferencesState.value = null

    expect(tryLoadPreferencesFromCache()).toBe(true)
    expect(preferencesState.value).toEqual(preferences)
    expect(hasPreferencesSession()).toBe(true)
  })

  it('本次啟動還沒打過 API（loadedForUserUuid 為 null）時，改用傳入的 fallback user_uuid 從 localStorage hydrate', () => {
    const preferences: UserPreferences = { diet_log: { search_keywords: ['上次同步的快取'] } }
    localStorage.setItem('user_preferences:user-7', JSON.stringify(preferences))

    expect(getLoadedForUserUuid()).toBeNull()
    expect(tryLoadPreferencesFromCache('user-7')).toBe(true)
    expect(preferencesState.value).toEqual(preferences)
    expect(hasPreferencesSession()).toBe(true)
    expect(getLoadedForUserUuid()).toBe('user-7')
  })

  it('沒有 loadedForUserUuid 也沒有傳入 fallback user_uuid 時無法 hydrate', () => {
    localStorage.setItem(
      'user_preferences:user-7',
      JSON.stringify({ diet_log: { search_keywords: ['x'] } }),
    )

    expect(tryLoadPreferencesFromCache()).toBe(false)
  })

  it('clear 後不得使用前一位使用者的 cache，且應移除 localStorage 中的殘留資料', () => {
    syncFromUserDetail(createUserDetail({ version: 3 }))
    expect(readPreferencesCache('user-7')).not.toBeNull()

    clearPreferencesSession()

    expect(preferencesState.value).toBeNull()
    expect(getLoadedForUserUuid()).toBeNull()
    expect(hasPreferencesSession()).toBe(false)
    expect(tryLoadPreferencesFromCache()).toBe(false)
    expect(readPreferencesCache('user-7')).toBeNull()
  })

  it('localStorage 移除失敗時仍清掉記憶體狀態，避免下一位使用者沿用', () => {
    syncFromUserDetail(createUserDetail({ diet_log: { search_keywords: ['前一位'] } }))
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new DOMException('blocked', 'SecurityError')
    })

    expect(() => clearPreferencesSession()).not.toThrow()

    expect(preferencesState.value).toBeNull()
    expect(getLoadedForUserUuid()).toBeNull()
    expect(warn).toHaveBeenCalled()
  })

  it('localStorage 寫入失敗時仍同步記憶體，不把快取錯誤往外拋', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError')
    })
    const preferences: UserPreferences = { diet_log: { search_keywords: ['乳清'] } }

    expect(() => syncFromUserDetail(createUserDetail(preferences))).not.toThrow()

    expect(preferencesState.value).toEqual(preferences)
    expect(getLoadedForUserUuid()).toBe('user-7')
    expect(warn).toHaveBeenCalled()
  })

  it('session 屬於其他使用者時不視為目前使用者的 session', () => {
    syncFromUserDetail(createUserDetail({ version: 3 }))

    expect(hasPreferencesSession('user-7')).toBe(true)
    expect(hasPreferencesSession('user-8')).toBe(false)
  })

  it('記憶體屬於前一位使用者時，以目前使用者的 cache hydrate', () => {
    syncFromUserDetail(createUserDetail({ diet_log: { search_keywords: ['前一位'] } }))
    const current: UserPreferences = { diet_log: { search_keywords: ['目前使用者'] } }
    localStorage.setItem('user_preferences:user-8', JSON.stringify(current))

    expect(tryLoadPreferencesFromCache('user-8')).toBe(true)
    expect(preferencesState.value).toEqual(current)
    expect(getLoadedForUserUuid()).toBe('user-8')
  })

  it('整頁重載後記憶體為空時，依傳入 uuid 仍移除 localStorage 快取', () => {
    localStorage.setItem('user_preferences:user-7', JSON.stringify({ version: 3 }))
    expect(getLoadedForUserUuid()).toBeNull()

    clearPreferencesSession('user-7')

    expect(readPreferencesCache('user-7')).toBeNull()
  })

  it('傳入 uuid 時 localStorage 移除失敗只記 warn，不中斷', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {})
    vi.spyOn(Storage.prototype, 'removeItem').mockImplementation(() => {
      throw new DOMException('blocked', 'SecurityError')
    })

    expect(() => clearPreferencesSession('user-7')).not.toThrow()
    expect(warn).toHaveBeenCalled()
  })

  it('尚未載入任何使用者時呼叫 clear 不應噴錯', () => {
    expect(() => clearPreferencesSession()).not.toThrow()
  })

  it('損壞的 JSON cache 安全回傳 null', () => {
    localStorage.setItem('user_preferences:user-7', '{broken-json')

    expect(readPreferencesCache('user-7')).toBeNull()
  })

  it('自訂 Diet Log 關鍵字存在時回傳副本，只有空白時改用預設值', () => {
    const custom = [' 雞胸肉 ', '', '   ', '乳清']

    const resolved = resolveDietSearchKeywords({
      diet_log: { search_keywords: custom },
    })
    const fallback = resolveDietSearchKeywords({
      diet_log: { search_keywords: ['', '   '] },
    })

    expect(resolved).toEqual([' 雞胸肉 ', '乳清'])
    expect(resolved).not.toBe(custom)
    expect(fallback).toEqual(DEFAULT_DIET_SEARCH_KEYWORDS)
    expect(fallback).not.toBe(DEFAULT_DIET_SEARCH_KEYWORDS)
  })

  it('正規化關鍵字會 trim、去重、移除過長值並限制最大數量', () => {
    const validKeywords = Array.from(
      { length: DIET_SEARCH_KEYWORD_MAX + 3 },
      (_, index) => `關鍵字${index}`,
    )
    const overlong = '長'.repeat(DIET_SEARCH_KEYWORD_MAX_LEN + 1)

    const normalized = normalizeDietSearchKeywords([
      '  雞胸肉 ',
      '雞胸肉',
      '',
      overlong,
      ...validKeywords,
    ])

    expect(normalized).toHaveLength(DIET_SEARCH_KEYWORD_MAX)
    expect(normalized[0]).toBe('雞胸肉')
    expect(new Set(normalized).size).toBe(normalized.length)
    expect(normalized).not.toContain(overlong)
  })

  it('筆記標籤快篩沒有通用預設值，未自訂時回傳空陣列', () => {
    const custom = [' 旅行 ', '', '   ', '健身']

    const resolved = resolveNoteTagShortcuts({ note: { tag_shortcuts: custom } })
    const empty = resolveNoteTagShortcuts({ note: { tag_shortcuts: ['', '   '] } })
    const missing = resolveNoteTagShortcuts(null)

    expect(resolved).toEqual([' 旅行 ', '健身'])
    expect(resolved).not.toBe(custom)
    expect(empty).toEqual([])
    expect(missing).toEqual([])
  })

  it('正規化標籤快篩會 trim、去重、移除過長值並限制最大數量', () => {
    const validTags = Array.from(
      { length: NOTE_TAG_SHORTCUT_MAX + 3 },
      (_, index) => `標籤${index}`,
    )
    const overlong = '長'.repeat(NOTE_TAG_SHORTCUT_MAX_LEN + 1)

    const normalized = normalizeNoteTagShortcuts(['  旅行 ', '旅行', '', overlong, ...validTags])

    expect(normalized).toHaveLength(NOTE_TAG_SHORTCUT_MAX)
    expect(normalized[0]).toBe('旅行')
    expect(new Set(normalized).size).toBe(normalized.length)
    expect(normalized).not.toContain(overlong)
  })
})
