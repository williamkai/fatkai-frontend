/**
 * 將 GET/PATCH /v1/users/me 回傳併入 Pinia，並在角色／模組變更時嘗試換證。
 * 供 useUserProfile、onboarding 等共用。
 */
import { writeProfileSnapshot } from '@/offline/storage/profileSnapshotCache'
import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import request from '@/core/http/request'
import type { UserInfo } from '@/features/auth/types'

import type { UserDetail } from '../types'

/** 與 hasModule 一致：模組代碼正規化後比對 */
const normalizeModuleCode = (code: string): string => code.trim().toUpperCase()

/** 比對登入快照與伺服器回傳是否身分或模組不一致（順序無關）。若回應未帶 active_modules，不比對模組以免誤觸換證。 */
function sessionPermissionDiffers(snapshot: UserInfo, detail: UserDetail): boolean {
  if (snapshot.role_name !== detail.role_name) return true
  if (detail.active_modules === undefined) return false
  const a = new Set((snapshot.active_modules ?? []).map((m) => normalizeModuleCode(String(m))))
  const b = new Set(detail.active_modules.map((m) => normalizeModuleCode(String(m))))
  if (a.size !== b.size) return true
  for (const x of a) {
    if (!b.has(x)) return true
  }
  return false
}

/**
 * 若伺服器上的身分／模組與目前 session 不同，先換證再 merge，讓 Cookie 內新簽發的 claims 與導覽列一致。
 * 換證失敗時仍會由呼叫端 merge（畫面與 getMe 一致），但後續請求可能仍帶舊憑證，需重新登入。
 */
export async function refreshTokenIfSessionDriftedOnUserDetail(detail: UserDetail): Promise<void> {
  const authStore = useAuthStore()
  const snapshot = authStore.user
  if (!snapshot) return
  if (!sessionPermissionDiffers(snapshot, detail)) return
  try {
    // 走與攔截器相同的跨分頁鎖與 in-tab 去重；refresh JTI 只能用一次，直接打 API 會讓輸家被當成 session 失效而登出
    const refreshed = await request.refreshSession()
    if (refreshed?.user) {
      authStore.refreshSuccess(refreshed.user)
    } else {
      // 別處剛換證成功（Cookie 已更新），本地快照仍要同步到伺服器的角色／模組
      authStore.mergeSessionUser({
        role_name: detail.role_name,
        ...(detail.active_modules !== undefined && { active_modules: detail.active_modules }),
      })
    }
  } catch (error) {
    showComposableApiErrorToast(error, '權限已更新，請重新登入以同步憑證', { variant: 'warning' })
  }
}

/** 將 UserDetail 併入 auth store；若有 active_modules 才更新，避免 undefined 蓋掉既有權限；性別取自 profile。 */
export function applyUserDetailToAuthStore(data: UserDetail): void {
  const authStore = useAuthStore()
  const genderRaw = data.profile?.gender
  const gender = genderRaw != null && String(genderRaw).trim() !== '' ? String(genderRaw) : null

  const patch: Partial<UserInfo> = {
    id: data.id,
    user_uuid: data.user_uuid,
    username: data.username,
    role_name: data.role_name,
    nickname: data.profile?.nickname ?? null,
    gender,
  }
  if (data.active_modules !== undefined) {
    patch.active_modules = data.active_modules
  }
  authStore.mergeSessionUser(patch)

  // 離線 BMR/TDEE 計算用的 profile 快取；best-effort 寫入，不阻塞 session merge
  writeProfileSnapshot(data.user_uuid, data.profile).catch((error: unknown) => {
    console.warn('[userDetailSession] 離線 profile 快照寫入失敗', error)
  })
}
