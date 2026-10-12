/**
 * 模組廣場（UserModuleSquare.vue）清單的本機快取：以 localStorage 存最後一次成功取得的
 * AvailableModule[]，每次 `GET /v1/users/modules` 成功時覆寫；連不上伺服器時當作離線優先顯示用，
 * 不判斷衝突、不回寫伺服器。做法跟 userPreferencesSession.ts 的偏好設定快取一致。
 */
import type { AvailableModule } from '../types'

function buildCacheKey(userUuid: string): string {
  return `user_modules:${userUuid}`
}

export function readModulesCache(userUuid: string): AvailableModule[] | null {
  try {
    const raw = localStorage.getItem(buildCacheKey(userUuid))
    if (!raw) return null
    return JSON.parse(raw) as AvailableModule[]
  } catch {
    return null
  }
}

/** 快取只是離線 fallback：寫入失敗不影響本次 API 成功結果，記錄後繼續。 */
export function writeModulesCache(userUuid: string, modules: AvailableModule[]): void {
  try {
    localStorage.setItem(buildCacheKey(userUuid), JSON.stringify(modules))
  } catch (error) {
    console.warn('[user] 寫入模組清單快取失敗', error)
  }
}

/** 模組狀態僅是快取；登出清除目前帳號，失敗記錄但不中斷 session 清理。 */
export function clearModulesCache(userUuid: string): void {
  try {
    localStorage.removeItem(buildCacheKey(userUuid))
  } catch (error: unknown) {
    console.warn('[user] 清除模組清單快取失敗', error)
  }
}
