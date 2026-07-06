import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { userAPI } from '../api'
import type { UpdateProfileData } from '../types'

import {
  applyUserDetailToAuthStore,
  refreshTokenIfSessionDriftedOnUserDetail,
} from './userDetailSession'
import { syncFromUserDetail } from './userPreferencesSession'

export interface UseUserProfileOptions {
  /** 為 false 時不在 onMounted 自動拉取（例如 onboarding 父層自行控制載入時機） */
  autoFetchOnMount?: boolean
}

export function useUserProfile(options: UseUserProfileOptions = {}) {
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

  const fetchProfile = async () => {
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
        await refreshTokenIfSessionDriftedOnUserDetail(res.data)
        applyUserDetailToAuthStore(res.data)
        syncFromUserDetail(res.data)
        ElMessage.success('個人資料更新成功')
      }
      return res.data
    } catch (error) {
      showComposableApiErrorToast(error, '更新個人資料失敗')
      return null
    } finally {
      isSavingProfile.value = false
    }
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
  }
}
