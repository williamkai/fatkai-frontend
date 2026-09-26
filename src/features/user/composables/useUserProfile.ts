import type { Ref } from 'vue'

import { isServerUnreachable } from '@/core/http/errors'
import { readProfileSnapshot } from '@/offline/storage/profileSnapshotCache'
import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { userAPI } from '../api'
import type { BodyGoalType, UpdateProfileData, UserDetail } from '../types'
import { isMacroRatioTotalValid, sumMacroRatios } from '../utils/macroRatios'

import {
  applyUserDetailToAuthStore,
  refreshTokenIfSessionDriftedOnUserDetail,
} from './userDetailSession'
import { syncFromUserDetail } from './userPreferencesSession'

export interface UseUserProfileOptions {
  /** 為 false 時不在 onMounted 自動拉取（例如 onboarding 父層自行控制載入時機） */
  autoFetchOnMount?: boolean
}

export interface UseUserProfileReturn {
  isLoadingProfile: Ref<boolean>
  isSavingProfile: Ref<boolean>
  profileForm: UpdateProfileData
  fetchProfile: () => Promise<void>
  updateProfile: () => Promise<UserDetail | null>
  saveProfile: () => Promise<void>
}

export function useUserProfile(options: UseUserProfileOptions = {}): UseUserProfileReturn {
  const { autoFetchOnMount = true } = options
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
    target_weight_kg: null,
  })

  /** 本機優先顯示用：讀 profile_snapshot 套進表單，離線或 API 打不到時至少不是空白表單 */
  const hydrateFromSnapshot = async (): Promise<boolean> => {
    const userUuid = useAuthStore().user?.user_uuid
    if (!userUuid) return false
    const snapshot = await readProfileSnapshot(userUuid)
    if (!snapshot) return false
    profileForm.nickname = snapshot.nickname
    profileForm.purpose = snapshot.purpose
    profileForm.gender = snapshot.gender
    profileForm.birthday = snapshot.birthday
    profileForm.carbs_ratio = snapshot.carbsRatio ?? 50
    profileForm.protein_ratio = snapshot.proteinRatio ?? 20
    profileForm.fat_ratio = snapshot.fatRatio ?? 30
    profileForm.goal_type = (snapshot.goalType as BodyGoalType | null) ?? 'maintain'
    profileForm.calorie_offset = snapshot.calorieOffset ?? 0
    profileForm.target_weight_kg = snapshot.targetWeightKg
    return true
  }

  const fetchProfile = async (): Promise<void> => {
    const hydratedFromCache = await hydrateFromSnapshot()

    isLoadingProfile.value = true
    try {
      const res = await userAPI.getMe()
      if (res.result && res.data) {
        await refreshTokenIfSessionDriftedOnUserDetail(res.data)
        applyUserDetailToAuthStore(res.data)
        syncFromUserDetail(res.data)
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
          profileForm.target_weight_kg = res.data.profile.target_weight_kg ?? null
        }
      }
    } catch (error) {
      // 連不上伺服器但已經有本機快取可顯示時安靜略過，不用跳錯誤蓋掉已經顯示出來的資料
      if (!(hydratedFromCache && isServerUnreachable(error))) {
        showComposableApiErrorToast(error, '載入個人資料失敗')
      }
    } finally {
      isLoadingProfile.value = false
    }
  }

  const updateProfile = async (): Promise<UserDetail | null> => {
    if (isSavingProfile.value) return null
    isSavingProfile.value = true
    try {
      const payload: UpdateProfileData = {
        ...profileForm,
        birthday:
          profileForm.birthday && String(profileForm.birthday).trim() !== ''
            ? profileForm.birthday
            : null,
      }
      const res = await userAPI.updateMe(payload)
      if (!res.result || !res.data) {
        ElMessage.error(res.message || '更新個人資料失敗')
        return null
      }
      await refreshTokenIfSessionDriftedOnUserDetail(res.data)
      applyUserDetailToAuthStore(res.data)
      syncFromUserDetail(res.data)
      ElMessage.success('個人資料更新成功')
      return res.data
    } catch (error) {
      showComposableApiErrorToast(error, '更新個人資料失敗')
      return null
    } finally {
      isSavingProfile.value = false
    }
  }

  /** 含 macros 同步驗證；通過後呼叫 updateProfile */
  const saveProfile = async (): Promise<void> => {
    const macrosTotal = sumMacroRatios(profileForm)
    if (!isMacroRatioTotalValid(profileForm)) {
      ElMessage.warning(`三大營養素比例總和必須為 100% (當前: ${macrosTotal}%)`)
      return
    }
    await updateProfile()
  }

  onMounted(() => {
    if (autoFetchOnMount) void fetchProfile()
  })

  return {
    isLoadingProfile,
    isSavingProfile,
    profileForm,
    fetchProfile,
    updateProfile,
    saveProfile,
  }
}
