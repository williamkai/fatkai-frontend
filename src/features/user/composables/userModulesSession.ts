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

export function writeModulesCache(userUuid: string, modules: AvailableModule[]): void {
  localStorage.setItem(buildCacheKey(userUuid), JSON.stringify(modules))
}
