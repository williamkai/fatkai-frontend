import { AppError } from '@/core/errors'
import { userAPI } from '../api'
import type { UpdateProfileData } from '../types'

export function useUserProfile() {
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
  })

  const fetchProfile = async () => {
    isLoadingProfile.value = true
    try {
      const res = await userAPI.getMe()
      if (res.result && res.data.profile) {
        profileForm.nickname = res.data.profile.nickname
        profileForm.purpose = res.data.profile.purpose
        profileForm.gender = res.data.profile.gender
        profileForm.birthday = res.data.profile.birthday
        profileForm.carbs_ratio = res.data.profile.carbs_ratio ?? 50
        profileForm.protein_ratio = res.data.profile.protein_ratio ?? 20
        profileForm.fat_ratio = res.data.profile.fat_ratio ?? 30
      }
    } catch (error) {
      if (error instanceof AppError && !error.handled) {
        ElMessage.error('載入個人資料失敗')
      }
    } finally {
      isLoadingProfile.value = false
    }
  }

  const updateProfile = async () => {
    isSavingProfile.value = true
    try {
      const res = await userAPI.updateMe({ ...profileForm })
      ElMessage.success('個人資料更新成功')
      return res.data
    } catch (error) {
      if (error instanceof AppError && !error.handled) {
        ElMessage.error('更新個人資料失敗')
      }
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
