import type { ComputedRef, Ref } from 'vue'

import {
  PROFILE_CALORIE_OFFSET_MIN,
  PROFILE_CALORIE_OFFSET_MAX,
} from '@/features/user/constants/profileLimits'
import { ActivityLevel } from '@/features/body-metric/types'
import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { todayTpeYmd } from '@/core/utils/date'
import { consumePendingShopCheckout, SHOP_CHECKOUT_PATH } from '@/core/utils/pendingShopCheckout'
import { SystemModuleCode } from '@/core/types'
import { bodyMetricAPI } from '@/features/body-metric/api'
import { createDraft } from '@/features/body-metric/offline/mirrorRepository'
import { useModuleSyncMode } from '@/offline/mode/useModuleSyncMode'
import { readProfileSnapshot } from '@/offline/storage/profileSnapshotCache'
import { useAuthStore } from '@/stores/auth'
import type { CreateBodyMetricData } from '@/features/body-metric/types'
import { userAPI } from '@/features/user/api'
import { useDietGoalHints } from '@/features/user/composables/useDietGoalHints'
import {
  applyUserDetailToAuthStore,
  refreshTokenIfSessionDriftedOnUserDetail,
} from '@/features/user/composables/userDetailSession'
import type { BodyGoalType, UpdateProfileData } from '@/features/user/types'
import { isMacroRatioTotalValid, sumMacroRatios } from '@/features/user/utils/macroRatios'

import { DIET_MACRO_PRESETS, type DietMacroPresetId } from '../constants/dietMacroPresets'

/** 個資精靈步驟數（0-based：0..3） */
export const ONBOARDING_PROFILE_STEP_COUNT = 4

/** 必須與後端 UserProfileUpdate.calorie_offset 的限制一致 */
export const ONBOARDING_CALORIE_OFFSET_MIN = PROFILE_CALORIE_OFFSET_MIN
export const ONBOARDING_CALORIE_OFFSET_MAX = PROFILE_CALORIE_OFFSET_MAX

const DEFAULT_CALORIE_OFFSET_BY_GOAL: Record<BodyGoalType, number> = {
  cut: -250,
  maintain: 0,
  bulk: 250,
}

/**
 * `purpose`（使用目的）後端其實是自由文字欄位，且全站沒有任何地方依它的值做計算或判斷，
 * 純粹存起來顯示；前端原本把它做成獨立一步的 4 選 1 下拉，跟同樣是精靈裡的 `goal_type`
 * （飲食目標：減脂/維持/增肌，會實際驅動熱量預設值與提示文字）語意重疊，等於同一件事問兩次。
 * 移除這一步，改成送出時直接依 goal_type 推導對應值，帳戶設定頁仍保留獨立可編輯欄位。
 */
const PURPOSE_BY_GOAL_TYPE: Record<BodyGoalType, string> = {
  cut: 'lose_fat',
  maintain: 'maintain_health',
  bulk: 'gain_muscle',
}

const ACTIVITY_OPTIONS: { label: string; value: ActivityLevel; desc: string }[] = [
  {
    label: '久坐族',
    value: ActivityLevel.SEDENTARY,
    desc: '幾乎不運動',
  },
  {
    label: '輕量活動',
    value: ActivityLevel.LIGHT,
    desc: '每週 1-3 天',
  },
  {
    label: '中度活動',
    value: ActivityLevel.MODERATE,
    desc: '每週 3-5 天',
  },
  {
    label: '高度活動',
    value: ActivityLevel.ACTIVE,
    desc: '每週 6-7 天',
  },
  {
    label: '非常活躍',
    value: ActivityLevel.VERY_ACTIVE,
    desc: '每天高強度運動',
  },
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
  goalDirectionWarning: ComputedRef<string | null>
  setGoalType: (goalType: BodyGoalType) => void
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
  const loadGuard = useAsyncGuard()
  const saveGuard = useAsyncGuard()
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

  /**
   * 目標與熱量方向不一致時只提供提醒，不阻擋儲存。
   *
   * goal_type 代表使用者長期方向；
   * calorie_offset 仍允許依個人計畫自行設定。
   */
  const goalDirectionWarning = computed<string | null>(() => {
    const goalType = profileForm.goal_type
    const calorieOffset = profileForm.calorie_offset

    if (!goalType || calorieOffset == null || !Number.isFinite(calorieOffset)) {
      return null
    }

    const offsetLabel = calorieOffset > 0 ? `+${calorieOffset}` : String(calorieOffset)

    if (goalType === 'cut' && calorieOffset >= 0) {
      return `目前設定為「減脂／${offsetLabel} kcal」，與一般減脂計畫的熱量赤字方向不同；仍可儲存，請確認這是你的預期設定。`
    }

    if (goalType === 'bulk' && calorieOffset <= 0) {
      return `目前設定為「增肌／${offsetLabel} kcal」，與一般增肌計畫的熱量盈餘方向不同；仍可儲存，請確認這是你的預期設定。`
    }

    if (goalType === 'maintain' && calorieOffset !== 0) {
      return `目前設定為「維持／${offsetLabel} kcal」；這會讓每日熱量高於或低於維持熱量，仍可儲存，請確認符合你的計畫。`
    }

    return null
  })

  /**
   * 只有使用者在畫面上主動切換目標時，才套用建議預設值。
   *
   * loadMe() 載入既有資料時會直接寫入 profileForm，
   * 不會呼叫此函式，因此不會覆蓋既有的自訂設定。
   */
  const setGoalType = (goalType: BodyGoalType): void => {
    profileForm.goal_type = goalType
    profileForm.calorie_offset = DEFAULT_CALORIE_OFFSET_BY_GOAL[goalType]
  }

  const applyMacroPreset = (id: DietMacroPresetId): void => {
    const preset = DIET_MACRO_PRESETS.find((item) => item.id === id)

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
        (preset) =>
          preset.carbs_ratio === profileForm.carbs_ratio &&
          preset.protein_ratio === profileForm.protein_ratio &&
          preset.fat_ratio === profileForm.fat_ratio,
      )

      selectedPresetId.value = match?.id ?? 'custom'
    },
  )

  const loadMe = async (): Promise<void> => {
    isLoadingInit.value = true

    try {
      const result = await loadGuard.run(() => userAPI.getMe())
      if (!result.ok) return
      const res = result.value

      if (res.result && res.data) {
        await refreshTokenIfSessionDriftedOnUserDetail(res.data)

        if (!loadGuard.alive()) return

        applyUserDetailToAuthStore(res.data)

        if (res.data.profile) {
          const profile = res.data.profile

          profileForm.nickname = profile.nickname
          profileForm.purpose = profile.purpose
          profileForm.gender = profile.gender
          profileForm.birthday = profile.birthday
          profileForm.carbs_ratio = profile.carbs_ratio ?? 50
          profileForm.protein_ratio = profile.protein_ratio ?? 20
          profileForm.fat_ratio = profile.fat_ratio ?? 30
          profileForm.goal_type = profile.goal_type ?? 'maintain'
          profileForm.calorie_offset = profile.calorie_offset ?? 0
          profileForm.target_weight_kg = profile.target_weight_kg ?? null
        }

        const match = DIET_MACRO_PRESETS.find(
          (preset) =>
            preset.carbs_ratio === profileForm.carbs_ratio &&
            preset.protein_ratio === profileForm.protein_ratio &&
            preset.fat_ratio === profileForm.fat_ratio,
        )

        selectedPresetId.value = match?.id ?? 'custom'
      }
    } catch (error) {
      showComposableApiErrorToast(error, '載入個人資料失敗')
    } finally {
      if (loadGuard.alive()) {
        isLoadingInit.value = false
      }
    }
  }

  const validateCalorieOffset = (): boolean => {
    const calorieOffset = profileForm.calorie_offset

    if (calorieOffset == null || !Number.isFinite(calorieOffset)) {
      ElMessage.warning('請輸入每日熱量調整值')
      return false
    }

    if (!Number.isInteger(calorieOffset)) {
      ElMessage.warning('每日熱量調整值必須是整數')
      return false
    }

    if (
      calorieOffset < ONBOARDING_CALORIE_OFFSET_MIN ||
      calorieOffset > ONBOARDING_CALORIE_OFFSET_MAX
    ) {
      ElMessage.warning(
        `每日熱量調整值請介於 ${ONBOARDING_CALORIE_OFFSET_MIN}～${ONBOARDING_CALORIE_OFFSET_MAX} kcal`,
      )
      return false
    }

    return true
  }

  const validateDietGoalStep = (): boolean => {
    if (!profileForm.goal_type) {
      ElMessage.warning('請選擇飲食目標')
      return false
    }

    if (!validateCalorieOffset()) {
      return false
    }

    const targetWeight = profileForm.target_weight_kg

    if (targetWeight == null || !Number.isFinite(targetWeight)) {
      ElMessage.warning('請填寫目標體重')
      return false
    }

    if (targetWeight < 20 || targetWeight > 300) {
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
    const step = profileStep.value

    if (step === 1) {
      if (!profileForm.gender) {
        ElMessage.warning('請選擇性別')
        return false
      }
      if (!profileForm.birthday) {
        ElMessage.warning('請選擇生日')
        return false
      }
    }

    if (step === 2) {
      return validateDietGoalStep()
    }

    if (step === 3) {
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

  const goPrevProfileStep = (): void => {
    if (profileStep.value > 0) {
      profileStep.value -= 1
      return
    }

    void router.push({ name: 'OnboardingIntro' })
  }

  const submitProfileAndGoBody = async (): Promise<void> => {
    if (isSaving.value) return

    if (!validateDietGoalStep()) {
      profileStep.value = 2
      return
    }

    if (!validateMacrosStep()) {
      profileStep.value = 3
      return
    }

    isSaving.value = true

    try {
      // purpose 已不在精靈裡單獨詢問，改依 goal_type 推導（見 PURPOSE_BY_GOAL_TYPE 說明）
      const purpose = profileForm.goal_type ? PURPOSE_BY_GOAL_TYPE[profileForm.goal_type] : null
      const result = await saveGuard.run(() => userAPI.updateMe({ ...profileForm, purpose }))
      if (!result.ok) return
      const res = result.value

      if (res.result && res.data) {
        await refreshTokenIfSessionDriftedOnUserDetail(res.data)

        if (!saveGuard.alive()) return

        applyUserDetailToAuthStore(res.data)

        ElMessage.success('基本資料已儲存')
        await router.push({ name: 'OnboardingBody' })
      } else {
        ElMessage.error(res.message || '儲存個人資料失敗')
      }
    } catch (error) {
      showComposableApiErrorToast(error, '儲存個人資料失敗')
    } finally {
      if (saveGuard.alive()) {
        isSaving.value = false
      }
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
    goalDirectionWarning,
    activityOptions: ACTIVITY_OPTIONS,
    setGoalType,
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
  const goAfterOnboarding = async (): Promise<void> => {
    // 被登入守衛從結帳頁擋下、又先經過新手引導的人，完成後回到結帳；其餘維持回首頁
    await router.push(
      consumePendingShopCheckout() ? { path: SHOP_CHECKOUT_PATH } : { name: 'home' },
    )
  }
  const isSubmitting = ref(false)
  const guard = useAsyncGuard()
  const authStore = useAuthStore()
  // 體態模組為 Local-Only（PWA 且關閉同步）時第一筆體態不可上傳，改寫本機草稿
  const { isLocalOnly } = useModuleSyncMode(SystemModuleCode.BODY_METRIC)
  // 寫入失敗重試沿用同一個 client_uuid，createDraft 是 put，不會重複建立
  let localClientUuid: string | null = null

  /** 重用 body-metric 本機建立路徑；profile 快照在送出當下才讀，確保 BMR 用的是剛存好的性別／生日 */
  const saveLocalDraft = async (): Promise<void> => {
    localClientUuid ??= crypto.randomUUID()
    const userUuid = authStore.user?.user_uuid
    const snapshot = userUuid ? await readProfileSnapshot(userUuid) : null
    await createDraft(
      {
        recordDate: bodyForm.record_date ?? todayTpeYmd(),
        weight: bodyForm.weight,
        height: bodyForm.height ?? null,
        bodyFat: bodyForm.body_fat ?? null,
        activityLevel: bodyForm.activity_level ?? null,
      },
      snapshot,
      localClientUuid,
    )
  }

  const bodyForm = reactive<CreateBodyMetricData>({
    record_date: todayTpeYmd(),
    weight: 0,
    height: undefined,
    body_fat: undefined,
    activity_level: undefined,
  })

  const submitBodyAndGoHome = async (): Promise<void> => {
    if (isSubmitting.value) return

    if (!Number.isFinite(bodyForm.weight) || bodyForm.weight <= 0) {
      ElMessage.warning('請輸入有效體重')
      return
    }

    // 身高／活動量（連同體重、性別、生日）是 BMR/TDEE 計算的必要輸入，任一缺漏就整組算不出來
    // （見 bmrCalculator.ts），這裡強制填寫避免使用者事後才發現熱量目標算不出來。
    if (bodyForm.height == null || !Number.isFinite(bodyForm.height) || bodyForm.height <= 0) {
      ElMessage.warning('請輸入有效身高')
      return
    }

    if (!bodyForm.activity_level) {
      ElMessage.warning('請選擇活動量')
      return
    }

    isSubmitting.value = true

    try {
      if (isLocalOnly.value) {
        const saved = await guard.run(saveLocalDraft)
        if (!saved.ok) return
        ElMessage.success('體態資料已先存在本機')
        await goAfterOnboarding()
        return
      }

      const result = await guard.run(() => bodyMetricAPI.create({ ...bodyForm }))
      if (!result.ok) return
      const res = result.value

      if (res.result) {
        ElMessage.success('體態資料已建立')
        await goAfterOnboarding()
      } else {
        ElMessage.error(res.message || '建立體態資料失敗')
      }
    } catch (error) {
      showComposableApiErrorToast(error, '建立體態資料失敗')
    } finally {
      if (guard.alive()) {
        isSubmitting.value = false
      }
    }
  }

  return {
    isSubmitting,
    bodyForm,
    activityOptions: ACTIVITY_OPTIONS,
    submitBodyAndGoHome,
  }
}
