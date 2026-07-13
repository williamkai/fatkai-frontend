import type { ComputedRef, Ref } from 'vue'

import { ActivityLevel } from '@/core/types'
import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { formatDateLocal } from '@/core/utils/date'
import { bodyMetricAPI } from '@/features/body-metric/api'
import type { CreateBodyMetricData } from '@/features/body-metric/types'
import { userAPI } from '@/features/user/api'
import { useDietGoalHints } from '@/features/user/composables/useDietGoalHints'
import {
  applyUserDetailToAuthStore,
  refreshTokenIfSessionDriftedOnUserDetail,
} from '@/features/user/composables/userDetailSession'
import type { BodyGoalType, UpdateProfileData } from '@/features/user/types'
import { isMacroRatioTotalValid, sumMacroRatios } from '@/features/user/utils/macro-ratios'

import { DIET_MACRO_PRESETS, type DietMacroPresetId } from '../constants/dietMacroPresets'

/** 個資精靈步驟數（0-based：0..4） */
export const ONBOARDING_PROFILE_STEP_COUNT = 5

const ACTIVITY_OPTIONS: { label: string; value: ActivityLevel; desc: string }[] = [
  { label: '久坐族', value: ActivityLevel.SEDENTARY, desc: '幾乎不運動' },
  { label: '輕量活動', value: ActivityLevel.LIGHT, desc: '每週 1-3 天' },
  { label: '中度活動', value: ActivityLevel.MODERATE, desc: '每週 3-5 天' },
  { label: '高度活動', value: ActivityLevel.ACTIVE, desc: '每週 6-7 天' },
  { label: '非常活躍', value: ActivityLevel.VERY_ACTIVE, desc: '每天高強度' },
]

export interface UseOnboardingProfileWizardReturn {
  isLoadingInit: Ref<boolean>
  isSaving: Ref<boolean>
  profileStep: Ref<number>
  profileStepCount: typeof ONBOARDING_PROFILE_STEP_COUNT
  profileForm: UpdateProfileData
  macrosTotal: ComputedRef<number>
  isMacrosValid: ComputedRef<boolean>
  selectedPresetId: Ref<DietMacroPresetId | 'custom' | null>
  showAdvancedMacros: Ref<boolean>
  activityOptions: typeof ACTIVITY_OPTIONS
  targetWeightHint: ComputedRef<string>
  calorieOffsetHint: ComputedRef<string>
  applyMacroPreset: (id: DietMacroPresetId) => void
  goNextProfileStep: () => Promise<boolean>
  goPrevProfileStep: () => void
  submitProfileAndGoBody: () => Promise<void>
  dietMacroPresets: typeof DIET_MACRO_PRESETS
}

export function useOnboardingProfileWizard(): UseOnboardingProfileWizardReturn {
  const router = useRouter()
  const isLoadingInit = ref(true)
  const isSaving = ref(false)
  const profileStep = ref(0)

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

  const selectedPresetId = ref<DietMacroPresetId | 'custom' | null>('balanced')
  const showAdvancedMacros = ref(false)

  const macrosTotal = computed(() => sumMacroRatios(profileForm))
  const isMacrosValid = computed(() => isMacroRatioTotalValid(profileForm))

  const { targetWeightHint, calorieOffsetHint } = useDietGoalHints(() => profileForm.goal_type, {
    targetWeightRequired: true,
  })

  const applyMacroPreset = (id: DietMacroPresetId) => {
    const preset = DIET_MACRO_PRESETS.find((x) => x.id === id)
    if (!preset) return
    profileForm.carbs_ratio = preset.carbs_ratio
    profileForm.protein_ratio = preset.protein_ratio
    profileForm.fat_ratio = preset.fat_ratio
    selectedPresetId.value = id
  }

  watch(
    () => [profileForm.carbs_ratio, profileForm.protein_ratio, profileForm.fat_ratio] as const,
    () => {
      const match = DIET_MACRO_PRESETS.find(
        (p) =>
          p.carbs_ratio === profileForm.carbs_ratio &&
          p.protein_ratio === profileForm.protein_ratio &&
          p.fat_ratio === profileForm.fat_ratio,
      )
      selectedPresetId.value = match?.id ?? 'custom'
    },
  )

  const loadMe = async () => {
    isLoadingInit.value = true
    try {
      const res = await userAPI.getMe()
      if (res.result && res.data) {
        await refreshTokenIfSessionDriftedOnUserDetail(res.data)
        applyUserDetailToAuthStore(res.data)
        if (res.data.profile) {
          const pr = res.data.profile
          profileForm.nickname = pr.nickname
          profileForm.purpose = pr.purpose
          profileForm.gender = pr.gender
          profileForm.birthday = pr.birthday
          profileForm.carbs_ratio = pr.carbs_ratio ?? 50
          profileForm.protein_ratio = pr.protein_ratio ?? 20
          profileForm.fat_ratio = pr.fat_ratio ?? 30
          profileForm.goal_type = (pr.goal_type ?? 'maintain') as BodyGoalType
          profileForm.calorie_offset = pr.calorie_offset ?? 0
          profileForm.target_weight_kg = pr.target_weight_kg ?? null
        }
        const match = DIET_MACRO_PRESETS.find(
          (p) =>
            p.carbs_ratio === profileForm.carbs_ratio &&
            p.protein_ratio === profileForm.protein_ratio &&
            p.fat_ratio === profileForm.fat_ratio,
        )
        selectedPresetId.value = match?.id ?? 'custom'
      }
    } catch (error) {
      showComposableApiErrorToast(error, '載入個人資料失敗')
    } finally {
      isLoadingInit.value = false
    }
  }

  const validateDietGoalStep = (): boolean => {
    const tw = profileForm.target_weight_kg
    if (tw == null) {
      ElMessage.warning('請填寫目標體重')
      return false
    }
    if (tw < 20 || tw > 300) {
      ElMessage.warning('目標體重請介於 20–300 kg')
      return false
    }
    return true
  }

  const validateMacrosStep = (): boolean => {
    if (!isMacrosValid.value) {
      ElMessage.warning(`三大營養素比例總和必須為 100% (當前: ${macrosTotal.value}%)`)
      return false
    }
    return true
  }

  const validateCurrentProfileStep = (): boolean => {
    const s = profileStep.value
    if (s === 1) {
      if (!profileForm.gender) {
        ElMessage.warning('請選擇性別')
        return false
      }
    }
    if (s === 2) {
      if (!profileForm.purpose?.trim()) {
        ElMessage.warning('請選擇使用目的')
        return false
      }
    }
    if (s === 3) {
      return validateDietGoalStep()
    }
    if (s === 4) {
      return validateMacrosStep()
    }
    return true
  }

  const goNextProfileStep = async (): Promise<boolean> => {
    if (!validateCurrentProfileStep()) return false
    if (profileStep.value < ONBOARDING_PROFILE_STEP_COUNT - 1) {
      profileStep.value += 1
      return true
    }
    return false
  }

  const goPrevProfileStep = () => {
    if (profileStep.value > 0) {
      profileStep.value -= 1
    } else {
      void router.push({ name: 'OnboardingIntro' })
    }
  }

  const submitProfileAndGoBody = async () => {
    if (!validateDietGoalStep()) {
      profileStep.value = 3
      return
    }
    if (!validateMacrosStep()) return
    isSaving.value = true
    try {
      const res = await userAPI.updateMe({ ...profileForm })
      if (res.result && res.data) {
        await refreshTokenIfSessionDriftedOnUserDetail(res.data)
        applyUserDetailToAuthStore(res.data)
        ElMessage.success('基本資料已儲存')
        await router.push({ name: 'OnboardingBody' })
      } else {
        ElMessage.error(res.message || '儲存個人資料失敗')
      }
    } catch (error) {
      showComposableApiErrorToast(error, '儲存個人資料失敗')
    } finally {
      isSaving.value = false
    }
  }

  onMounted(() => {
    void loadMe()
  })

  return {
    isLoadingInit,
    isSaving,
    profileStep,
    profileStepCount: ONBOARDING_PROFILE_STEP_COUNT,
    profileForm,
    macrosTotal,
    isMacrosValid,
    selectedPresetId,
    showAdvancedMacros,
    targetWeightHint,
    calorieOffsetHint,
    activityOptions: ACTIVITY_OPTIONS,
    applyMacroPreset,
    goNextProfileStep,
    goPrevProfileStep,
    submitProfileAndGoBody,
    dietMacroPresets: DIET_MACRO_PRESETS,
  }
}

export interface UseOnboardingBodyStepReturn {
  isSubmitting: Ref<boolean>
  bodyForm: CreateBodyMetricData
  activityOptions: typeof ACTIVITY_OPTIONS
  submitBodyAndGoHome: () => Promise<void>
}

export function useOnboardingBodyStep(): UseOnboardingBodyStepReturn {
  const router = useRouter()
  const isSubmitting = ref(false)
  const bodyForm = reactive<CreateBodyMetricData>({
    record_date: formatDateLocal(),
    weight: 0,
    height: undefined,
    body_fat: undefined,
    activity_level: undefined,
  })

  const submitBodyAndGoHome = async () => {
    if (isSubmitting.value) return
    if (!bodyForm.weight || bodyForm.weight <= 0) {
      ElMessage.warning('請輸入有效體重')
      return
    }
    isSubmitting.value = true
    try {
      const res = await bodyMetricAPI.create({ ...bodyForm })
      if (res.result) {
        ElMessage.success('體態資料已建立')
        await router.push({ name: 'home' })
      } else {
        ElMessage.error(res.message || '建立體態資料失敗')
      }
    } catch (error) {
      showComposableApiErrorToast(error, '建立體態資料失敗')
    } finally {
      isSubmitting.value = false
    }
  }

  return {
    isSubmitting,
    bodyForm,
    activityOptions: ACTIVITY_OPTIONS,
    submitBodyAndGoHome,
  }
}
