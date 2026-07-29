<script setup lang="ts">
import { useResponsiveDatePickerPlacement } from '@/composables/useResponsiveDatePickerPlacement'
import type { BodyGoalType } from '@/features/user/types'

import {
  ONBOARDING_CALORIE_OFFSET_MAX,
  ONBOARDING_CALORIE_OFFSET_MIN,
  ONBOARDING_PROFILE_STEP_COUNT,
  useOnboardingProfileWizard,
} from '../composables/useOnboardingWizard'
import type { DietMacroPresetId } from '../constants/dietMacroPresets'

const {
  isLoadingInit,
  isSaving,
  profileStep,
  profileStepCount,
  profileForm,
  macrosTotal,
  isMacrosValid,
  selectedPresetId,
  showAdvancedMacros,
  dietMacroPresets,
  applyMacroPreset,
  targetWeightHint,
  calorieOffsetHint,
  goalDirectionWarning,
  setGoalType,
  goNextProfileStep,
  goPrevProfileStep,
  submitProfileAndGoBody,
} = useOnboardingProfileWizard()

const { pickerPlacement, pickerPopperOptions } = useResponsiveDatePickerPlacement()

const lastProfileStepIndex = ONBOARDING_PROFILE_STEP_COUNT - 1

const handlePrimary = (): void => {
  if (profileStep.value < lastProfileStepIndex) {
    void goNextProfileStep()
    return
  }

  void submitProfileAndGoBody()
}

const handleGoalTypeChange = (value: BodyGoalType): void => {
  setGoalType(value)
}

const presetButtonClass = (id: DietMacroPresetId): string => {
  const isSelected = selectedPresetId.value === id

  return [
    'rounded-xl border p-3 text-left text-sm transition-all',
    isSelected
      ? 'border-indigo-600 bg-indigo-50 ring-1 ring-indigo-600 dark:bg-indigo-950/40 dark:ring-indigo-500'
      : 'border-gray-200 bg-white hover:border-gray-300 dark:border-zinc-600 dark:bg-zinc-800/80 dark:hover:border-zinc-500',
  ].join(' ')
}
</script>

<template>
  <div class="flex min-h-screen flex-col items-center justify-center px-4 py-8 sm:px-6 sm:py-10">
    <BaseCard class="relative w-full max-w-xl border-t-4 border-indigo-600 p-5 sm:p-8">
      <BaseLoading :active="isLoadingInit" theme="indigo" />

      <div class="mb-6 flex items-center justify-between gap-2">
        <h1 class="text-lg font-black text-gray-900 sm:text-xl dark:text-white">基本資料</h1>

        <span class="shrink-0 text-xs font-medium text-gray-500 dark:text-gray-400">
          <span class="sr-only" aria-live="polite">目前</span>
          步驟 {{ profileStep + 1 }} / {{ profileStepCount }}
        </span>
      </div>

      <el-form
        :model="profileForm"
        :disabled="isLoadingInit"
        label-position="top"
        aria-label="基本資料設定步驟"
        class="app-custom-form space-y-1"
      >
        <template v-if="profileStep === 0">
          <el-form-item label="顯示暱稱">
            <el-input
              id="onboarding-nickname"
              v-model="profileForm.nickname"
              name="nickname"
              aria-label="顯示暱稱"
              autocomplete="name"
              placeholder="可留空，日後再補"
              clearable
            />
          </el-form-item>
        </template>

        <template v-else-if="profileStep === 1">
          <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <el-form-item label="性別">
              <el-select
                id="onboarding-gender"
                v-model="profileForm.gender"
                name="gender"
                aria-label="性別"
                placeholder="請選擇"
                class="w-full"
              >
                <el-option label="男性" value="M" />
                <el-option label="女性" value="F" />
                <el-option label="其他／不公開" value="O" />
              </el-select>
            </el-form-item>

            <el-form-item label="生日" class="min-w-0">
              <div
                class="relative w-full h-10 bg-gray-50/50 dark:bg-zinc-900/30 rounded-xl border border-dashed border-gray-200 dark:border-zinc-700/50"
              >
                <div
                  class="absolute inset-0.5 bg-white dark:bg-zinc-800 rounded-[10px] ring-1 ring-gray-200 dark:ring-zinc-700 flex items-center justify-center px-2 gap-1.5 pointer-events-none"
                  aria-hidden="true"
                >
                  <el-icon class="text-gray-400 shrink-0">
                    <i-ep-calendar />
                  </el-icon>

                  <span
                    class="text-xs font-bold text-gray-700 dark:text-gray-200 font-mono summary-date-picker-label"
                  >
                    {{ profileForm.birthday || '選擇生日' }}
                  </span>
                </div>

                <el-date-picker
                  id="onboarding-birthday"
                  :model-value="profileForm.birthday || undefined"
                  name="birthday"
                  aria-label="生日"
                  type="date"
                  placeholder="選擇生日"
                  format="YYYY-MM-DD"
                  value-format="YYYY-MM-DD"
                  :clearable="false"
                  :editable="false"
                  :placement="pickerPlacement"
                  :teleported="true"
                  :popper-options="pickerPopperOptions"
                  class="summary-date-picker-trigger"
                  @update:model-value="profileForm.birthday = String($event ?? '')"
                />
              </div>
            </el-form-item>
          </div>
        </template>

        <template v-else-if="profileStep === 2">
          <el-form-item label="使用目的">
            <el-select
              id="onboarding-purpose"
              v-model="profileForm.purpose"
              name="purpose"
              aria-label="使用目的"
              placeholder="您使用本系統的主要目標"
              class="w-full"
            >
              <el-option label="減脂" value="lose_fat" />
              <el-option label="增肌" value="gain_muscle" />
              <el-option label="健康維持" value="maintain_health" />
              <el-option label="提升運動表現" value="improve_performance" />
            </el-select>
          </el-form-item>
        </template>

        <template v-else-if="profileStep === 3">
          <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <el-form-item label="飲食目標">
              <el-select
                id="onboarding-goal-type"
                :model-value="profileForm.goal_type"
                name="goal_type"
                aria-label="飲食目標"
                class="w-full"
                @update:model-value="handleGoalTypeChange"
              >
                <el-option label="減脂 (Cut)" value="cut" />
                <el-option label="維持 (Maintain)" value="maintain" />
                <el-option label="增肌 (Bulk)" value="bulk" />
              </el-select>
            </el-form-item>

            <el-form-item label="每日熱量調整 (kcal)">
              <el-input-number
                id="onboarding-calorie-offset"
                v-model="profileForm.calorie_offset"
                name="calorie_offset"
                aria-label="每日熱量調整（大卡）"
                :min="ONBOARDING_CALORIE_OFFSET_MIN"
                :max="ONBOARDING_CALORIE_OFFSET_MAX"
                :step="50"
                :precision="0"
                controls-position="right"
                class="w-full!"
              />

              <p
                class="mt-2 rounded-lg bg-gray-50 p-2.5 text-sm leading-relaxed text-gray-600 dark:bg-zinc-800/60 dark:text-gray-400"
              >
                {{ calorieOffsetHint }}
              </p>

              <p
                v-if="goalDirectionWarning"
                role="status"
                aria-live="polite"
                class="mt-2 rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-sm font-semibold leading-relaxed text-amber-700 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-400"
              >
                {{ goalDirectionWarning }}
              </p>
            </el-form-item>
          </div>

          <el-form-item label="目標體重 (kg)" required>
            <el-input-number
              id="onboarding-target-weight"
              v-model="profileForm.target_weight_kg"
              name="target_weight_kg"
              aria-label="目標體重（公斤）"
              :min="20"
              :max="300"
              :step="0.1"
              :precision="1"
              controls-position="right"
              class="w-full!"
            />

            <p class="mt-1 text-xs text-gray-500 dark:text-gray-400">
              {{ targetWeightHint }}
            </p>
          </el-form-item>
        </template>

        <template v-else-if="profileStep === 4">
          <p class="mb-3 text-sm text-gray-600 dark:text-gray-400">
            選擇飲食方式（可套用預設三大營養素比例）
          </p>

          <div class="grid gap-3 sm:grid-cols-2">
            <button
              v-for="preset in dietMacroPresets"
              :key="preset.id"
              type="button"
              :disabled="isLoadingInit"
              :class="presetButtonClass(preset.id)"
              :aria-pressed="selectedPresetId === preset.id"
              @click="applyMacroPreset(preset.id)"
            >
              <div class="font-bold text-gray-900 dark:text-white">
                {{ preset.label }}
              </div>

              <p class="mt-1 text-xs leading-snug text-gray-600 dark:text-gray-400">
                {{ preset.description }}
              </p>

              <p class="mt-2 text-[10px] text-gray-500">
                碳水 {{ preset.carbs_ratio }}% ／ 蛋白 {{ preset.protein_ratio }}% ／ 脂肪
                {{ preset.fat_ratio }}%
              </p>
            </button>
          </div>

          <div
            v-if="selectedPresetId === 'custom'"
            class="mt-2 text-xs font-medium text-amber-600 dark:text-amber-400"
          >
            目前為自訂比例（與預設範本不同）
          </div>

          <div class="mt-6 flex flex-col gap-3 border-t border-gray-100 pt-4 dark:border-zinc-700">
            <div class="flex items-center justify-between gap-3">
              <span class="text-sm font-bold text-gray-700 dark:text-gray-200">
                進階：自訂比例
              </span>

              <el-switch
                id="onboarding-advanced-macros"
                v-model="showAdvancedMacros"
                aria-label="切換自訂營養素比例"
              />
            </div>

            <div v-if="showAdvancedMacros" class="grid grid-cols-3 gap-3">
              <el-form-item label="碳水 (%)">
                <el-input-number
                  id="onboarding-carbs-ratio"
                  v-model="profileForm.carbs_ratio"
                  name="carbs_ratio"
                  aria-label="碳水比例（百分比）"
                  :min="0"
                  :max="100"
                  :step="0.1"
                  :precision="1"
                  controls-position="right"
                  class="w-full!"
                />
              </el-form-item>

              <el-form-item label="蛋白 (%)">
                <el-input-number
                  id="onboarding-protein-ratio"
                  v-model="profileForm.protein_ratio"
                  name="protein_ratio"
                  aria-label="蛋白質比例（百分比）"
                  :min="0"
                  :max="100"
                  :step="0.1"
                  :precision="1"
                  controls-position="right"
                  class="w-full!"
                />
              </el-form-item>

              <el-form-item label="脂肪 (%)">
                <el-input-number
                  id="onboarding-fat-ratio"
                  v-model="profileForm.fat_ratio"
                  name="fat_ratio"
                  aria-label="脂肪比例（百分比）"
                  :min="0"
                  :max="100"
                  :step="0.1"
                  :precision="1"
                  controls-position="right"
                  class="w-full!"
                />
              </el-form-item>
            </div>

            <div v-if="showAdvancedMacros" class="flex flex-col items-center gap-1 text-xs">
              <span
                :class="isMacrosValid ? 'font-bold text-emerald-600' : 'font-bold text-red-600'"
              >
                當前總和: {{ macrosTotal }}%
              </span>

              <span v-show="!isMacrosValid" class="text-center text-red-600">
                請調整至 100% 才可進入下一步
              </span>
            </div>
          </div>
        </template>
      </el-form>

      <div class="mt-8 flex flex-col-reverse gap-3 sm:flex-row sm:justify-between sm:gap-4">
        <button
          type="button"
          :disabled="isSaving || isLoadingInit"
          class="rounded-xl border border-gray-200 px-5 py-2.5 text-sm font-bold text-gray-700 transition-colors hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-600 dark:text-gray-200 dark:hover:bg-zinc-800"
          @click="goPrevProfileStep"
        >
          上一步
        </button>

        <button
          type="button"
          :disabled="isSaving || isLoadingInit"
          :aria-busy="isSaving"
          class="rounded-xl bg-indigo-600 px-6 py-2.5 text-sm font-bold text-white shadow-sm transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
          @click="handlePrimary"
        >
          <span v-if="profileStep < lastProfileStepIndex"> 下一步 </span>

          <span v-else>
            {{ isSaving ? '儲存中…' : '儲存並填寫體態' }}
          </span>
        </button>
      </div>
    </BaseCard>
  </div>
</template>
