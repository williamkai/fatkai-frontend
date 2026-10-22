import {
  DEFAULT_DIET_SEARCH_KEYWORDS,
  DIET_SEARCH_KEYWORD_MAX,
  DIET_SEARCH_KEYWORD_MAX_LEN,
} from '../constants/dietSearchKeywords'
import { NOTE_TAG_SHORTCUT_MAX, NOTE_TAG_SHORTCUT_MAX_LEN } from '../constants/noteTagShortcuts'
import type { FoodRecommendationPreferences, UserDetail, UserPreferences } from '../types'

export const preferencesState = ref<UserPreferences | null>(null)

let loadedForUserUuid: string | null = null

function buildCacheKey(userUuid: string): string {
  return `user_preferences:${userUuid}`
}

export function getLoadedForUserUuid(): string | null {
  return loadedForUserUuid
}

/** 傳入目前使用者 user_uuid 時，記憶體必須屬於同一位使用者才算命中，避免切換帳號後沿用前一位的偏好。 */
export function hasPreferencesSession(currentUserUuid?: string | null): boolean {
  if (preferencesState.value === null || loadedForUserUuid === null) return false
  return !currentUserUuid || loadedForUserUuid === currentUserUuid
}

export function resolveDietSearchKeywords(prefs: UserPreferences | null | undefined): string[] {
  const custom = prefs?.diet_log?.search_keywords?.filter((keyword) => keyword.trim()) ?? []
  if (custom.length > 0) return [...custom]
  return [...DEFAULT_DIET_SEARCH_KEYWORDS]
}

/** 筆記標籤快篩沒有通用預設值，使用者未自訂時回傳空陣列（呼叫端據此隱藏快篩列）。 */
export function resolveNoteTagShortcuts(prefs: UserPreferences | null | undefined): string[] {
  return prefs?.note?.tag_shortcuts?.filter((tag) => tag.trim()) ?? []
}

/** 食物推薦的「我的預設」；從未儲存過為 null（呼叫端沿用內建預設）。 */
export function resolveFoodRecommendation(
  prefs: UserPreferences | null | undefined,
): FoodRecommendationPreferences | null {
  return prefs?.food_recommendation ?? null
}

export function readPreferencesCache(userUuid: string): UserPreferences | null {
  try {
    const raw = localStorage.getItem(buildCacheKey(userUuid))
    if (!raw) return null
    return JSON.parse(raw) as UserPreferences
  } catch {
    return null
  }
}

/** 快取只是離線 fallback：寫入失敗（空間已滿、瀏覽器封鎖）不影響本次 API 結果，記錄後繼續。 */
function writePreferencesCache(userUuid: string, prefs: UserPreferences): void {
  try {
    localStorage.setItem(buildCacheKey(userUuid), JSON.stringify(prefs))
  } catch (error) {
    console.warn('[user] 寫入偏好設定快取失敗', error)
  }
}

export function syncFromUserDetail(detail: UserDetail): void {
  const prefs = detail.profile?.preferences ?? {}
  preferencesState.value = prefs
  loadedForUserUuid = detail.user_uuid
  writePreferencesCache(detail.user_uuid, prefs)
}

/**
 * 記憶體狀態一定先清掉；storage 移除失敗只記錄，不能中斷登出，也不能讓下一位使用者沿用記憶體偏好。
 * 整頁重載後偏好可能尚未載入（記憶體為空），呼叫端應傳入目前登入者 user_uuid，才能移除其 localStorage 快取。
 */
export function clearPreferencesSession(userUuid?: string | null): void {
  const loadedUuid = loadedForUserUuid
  preferencesState.value = null
  loadedForUserUuid = null
  for (const uuid of new Set([loadedUuid, userUuid])) {
    if (!uuid) continue
    try {
      localStorage.removeItem(buildCacheKey(uuid))
    } catch (error) {
      console.warn('[user] 清除偏好設定快取失敗', error)
    }
  }
}

export function normalizeDietSearchKeywords(keywords: string[]): string[] {
  const seen = new Set<string>()
  const result: string[] = []
  for (const raw of keywords) {
    const keyword = raw.trim()
    if (!keyword || seen.has(keyword)) continue
    if (keyword.length > DIET_SEARCH_KEYWORD_MAX_LEN) continue
    seen.add(keyword)
    result.push(keyword)
    if (result.length >= DIET_SEARCH_KEYWORD_MAX) break
  }
  return result
}

export function normalizeNoteTagShortcuts(tags: string[]): string[] {
  const seen = new Set<string>()
  const result: string[] = []
  for (const raw of tags) {
    const tag = raw.trim()
    if (!tag || seen.has(tag)) continue
    if (tag.length > NOTE_TAG_SHORTCUT_MAX_LEN) continue
    seen.add(tag)
    result.push(tag)
    if (result.length >= NOTE_TAG_SHORTCUT_MAX) break
  }
  return result
}

/**
 * 優先用呼叫端傳入的目前登入使用者 user_uuid 找 localStorage——這份 cache 是上次成功同步時寫的，
 * 跟本次 API 有沒有打成功無關，不應該因為這次 bootstrap 剛好連不上就白白浪費掉。
 * 沒傳時才沿用記憶體裡已載入的使用者；記憶體可能屬於前一位使用者，所以不能蓋過傳入值。
 */
export function tryLoadPreferencesFromCache(currentUserUuid?: string | null): boolean {
  const userUuid = currentUserUuid ?? loadedForUserUuid
  if (!userUuid) return false
  const cached = readPreferencesCache(userUuid)
  if (!cached) return false
  preferencesState.value = cached
  loadedForUserUuid = userUuid
  return true
}
