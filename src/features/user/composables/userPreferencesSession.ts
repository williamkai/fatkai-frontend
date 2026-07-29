import {
  DEFAULT_DIET_SEARCH_KEYWORDS,
  DIET_SEARCH_KEYWORD_MAX,
  DIET_SEARCH_KEYWORD_MAX_LEN,
} from '../constants/dietSearchKeywords'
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

export function tryLoadPreferencesFromCache(): boolean {
  if (!loadedForUserUuid) return false
  const cached = readPreferencesCache(loadedForUserUuid)
  if (!cached) return false
  preferencesState.value = cached
  return true
}
