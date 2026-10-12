import type { UserDetail } from '../types'
import {
  applyUserDetailToAuthStore,
  refreshTokenIfSessionDriftedOnUserDetail,
} from './userDetailSession'
import { syncFromUserDetail } from './userPreferencesSession'

interface PreferenceEntryLimits {
  maxLength: number
  maxItems: number
  label: string
  listLabel: string
}

/** 同 feature 的偏好清單共用新增驗證；訊息仍由各清單指定。 */
export function appendPreferenceEntry(
  entries: string[],
  raw: string,
  limits: PreferenceEntryLimits,
): string[] | null {
  const entry = raw.trim()
  if (!entry) return null
  if (entry.length > limits.maxLength) {
    ElMessage.warning(`${limits.label}不可超過 ${limits.maxLength} 字`)
    return null
  }
  if (entries.includes(entry)) {
    ElMessage.warning(`此${limits.label}已存在`)
    return null
  }
  if (entries.length >= limits.maxItems) {
    ElMessage.warning(`最多 ${limits.maxItems} 個${limits.listLabel}`)
    return null
  }
  return [...entries, entry]
}

/** 先換證，再同步登入快照與偏好，避免各 editor 的儲存順序漂移。 */
export async function applyPreferencesResponse(detail: UserDetail): Promise<void> {
  await refreshTokenIfSessionDriftedOnUserDetail(detail)
  applyUserDetailToAuthStore(detail)
  syncFromUserDetail(detail)
}
