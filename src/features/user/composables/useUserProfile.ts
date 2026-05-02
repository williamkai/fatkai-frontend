import axios from 'axios'
import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import type { UserInfo } from '@/features/auth/types'
import { userAPI } from '../api'
import type { UpdateProfileData, UserDetail } from '../types'

/** 與 hasModule 一致：模組代碼正規化後比對 */
const normalizeModuleCode = (code: string): string => code.trim().toUpperCase()

/** 比對登入快照與伺服器回傳是否身分或模組不一致（順序無關）。若回應未帶 active_modules（如部分 PATCH），不比對模組以免誤觸換證。 */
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

export function useUserProfile() {
  const authStore = useAuthStore()
  const isLoadingProfile = ref(false)
  const isSavingProfile = ref(false)

  const profileForm = reactive<UpdateProfileData>({
    nickname: null,
    purpose: null,
    gender: null,
    birthday: null,
    carbs_ratio: 50,
    protein_ratio: 20,
    fat_ratio: 30,
    goal_type: 'maintain',
    calorie_offset: 0,
  })

  /**
   * 若伺服器上的身分／模組與目前 session 不同，先換證再 merge，讓 Cookie 內新簽發的 claims 與導覽列一致。
   * 換證失敗時仍會由呼叫端 merge（畫面與 getMe 一致），但後續請求可能仍帶舊憑證，需重新登入。
   */
  const refreshTokenIfSessionDrifted = async (detail: UserDetail) => {
    const snapshot = authStore.user
    if (!snapshot) return
    if (!sessionPermissionDiffers(snapshot, detail)) return
    try {
      // 直接呼叫 axios 繞過攔截器，避免 AUTH_TOKEN_EXPIRED 被攔截器先行強制登出
      const baseURL = import.meta.env.VITE_API_BASE_URL || 'http://localhost:8000'
      await axios.post(`${baseURL}/v1/auth/refresh`, {}, { withCredentials: true })
      authStore.refreshSuccess()
    } catch (error) {
      showComposableApiErrorToast(error, '權限已更新，請重新登入以同步憑證', { variant: 'warning' })
    }
  }

  /** 將 /users/me 等回應併入 auth store；若有 active_modules 才更新，避免 undefined 蓋掉既有權限 */
  const applyUserDetailToAuthStore = (data: UserDetail) => {
    const patch: Partial<UserInfo> = {
      username: data.username,
      role_name: data.role_name,
      nickname: data.profile?.nickname ?? null,
    }
    if (data.active_modules !== undefined) {
      patch.active_modules = data.active_modules
    }
    authStore.mergeSessionUser(patch)
  }

  const fetchProfile = async () => {
    isLoadingProfile.value = true
    try {
      const res = await userAPI.getMe()
      if (res.result && res.data) {
        await refreshTokenIfSessionDrifted(res.data)
        applyUserDetailToAuthStore(res.data)
        if (res.data.profile) {
          profileForm.nickname = res.data.profile.nickname
          profileForm.purpose = res.data.profile.purpose
          profileForm.gender = res.data.profile.gender
          profileForm.birthday = res.data.profile.birthday
          profileForm.carbs_ratio = res.data.profile.carbs_ratio ?? 50
          profileForm.protein_ratio = res.data.profile.protein_ratio ?? 20
          profileForm.fat_ratio = res.data.profile.fat_ratio ?? 30
          profileForm.goal_type = res.data.profile.goal_type ?? 'maintain'
          profileForm.calorie_offset = res.data.profile.calorie_offset ?? 0
        }
      }
    } catch (error) {
      showComposableApiErrorToast(error, '載入個人資料失敗')
    } finally {
      isLoadingProfile.value = false
    }
  }

  const updateProfile = async () => {
    isSavingProfile.value = true
    try {
      const res = await userAPI.updateMe({ ...profileForm })
      if (res.result && res.data) {
        await refreshTokenIfSessionDrifted(res.data)
        applyUserDetailToAuthStore(res.data)
      }
      ElMessage.success('個人資料更新成功')
      return res.data
    } catch (error) {
      showComposableApiErrorToast(error, '更新個人資料失敗')
      return null
    } finally {
      isSavingProfile.value = false
    }
  }

  onMounted(() => {
    void fetchProfile()
  })

  return {
    isLoadingProfile,
    isSavingProfile,
    profileForm,
    fetchProfile,
    updateProfile,
  }
}
