import {
  DEFAULT_DIET_SEARCH_KEYWORDS,
  DIET_SEARCH_KEYWORD_MAX,
  DIET_SEARCH_KEYWORD_MAX_LEN,
} from '../constants/dietSearchKeywords'
import { NOTE_TAG_SHORTCUT_MAX, NOTE_TAG_SHORTCUT_MAX_LEN } from '../constants/noteTagShortcuts'
import type { UserDetail, UserPreferences } from '../types'

export const preferencesState = ref<UserPreferences | null>(null)

let loadedForUserUuid: string | null = null

function buildCacheKey(userUuid: string): string {
  return `user_preferences:${userUuid}`
}

export function getLoadedForUserUuid(): string | null {
  return loadedForUserUuid
}

export function hasPreferencesSession(): boolean {
  return preferencesState.value !== null && loadedForUserUuid !== null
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

export function readPreferencesCache(userUuid: string): UserPreferences | null {
  try {
    const raw = localStorage.getItem(buildCacheKey(userUuid))
    if (!raw) return null
    return JSON.parse(raw) as UserPreferences
  } catch {
    return null
  }
}

function writePreferencesCache(userUuid: string, prefs: UserPreferences): void {
  localStorage.setItem(buildCacheKey(userUuid), JSON.stringify(prefs))
}

export function syncFromUserDetail(detail: UserDetail): void {
  const prefs = detail.profile?.preferences ?? {}
  preferencesState.value = prefs
  loadedForUserUuid = detail.user_uuid
  writePreferencesCache(detail.user_uuid, prefs)
}

export function clearPreferencesSession(): void {
  if (loadedForUserUuid) {
    localStorage.removeItem(buildCacheKey(loadedForUserUuid))
  }
  preferencesState.value = null
  loadedForUserUuid = null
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
 * 這次啟動還沒成功打過 API（loadedForUserUuid 還是 null）時，改用呼叫端傳入的目前登入使用者
 * user_uuid 去找 localStorage——這份 cache 是上次成功同步時寫的，跟本次 API 有沒有打成功無關，
 * 不應該因為這次 bootstrap 剛好連不上就白白浪費掉。
 */
export function tryLoadPreferencesFromCache(fallbackUserUuid?: string | null): boolean {
  const userUuid = loadedForUserUuid ?? fallbackUserUuid
  if (!userUuid) return false
  const cached = readPreferencesCache(userUuid)
  if (!cached) return false
  preferencesState.value = cached
  loadedForUserUuid = userUuid
  return true
}
