<script setup lang="ts">
import { useResponsiveDatePickerPlacement } from '@/composables/useResponsiveDatePickerPlacement'
import { isAfterTpeToday } from '@/core/utils/date'
import {
  PROFILE_CALORIE_OFFSET_MIN,
  PROFILE_CALORIE_OFFSET_MAX,
  PROFILE_NICKNAME_MAX_LENGTH,
} from '../constants/profileLimits'
import { isMacroRatioTotalValid, sumMacroRatios } from '../utils/macroRatios'

const authStore = useAuthStore()
const { isLoadingProfile, isSavingProfile, profileForm, saveProfile } = useUserProfile()
const { pickerPlacement, pickerPopperOptions } = useResponsiveDatePickerPlacement()

const macrosTotal = computed(() => sumMacroRatios(profileForm))
const isMacrosValid = computed(() => isMacroRatioTotalValid(profileForm))

const { calorieOffsetHint, targetWeightHint } = useDietGoalHints(() => profileForm.goal_type)
</script>

<template>
  <BaseCard class="relative min-h-100">
    <BaseLoading :active="isLoadingProfile" theme="indigo" />

    <div class="max-w-xl mx-auto mt-4">
      <el-form :model="profileForm" label-position="top" class="space-y-4 app-custom-form">
        <el-form-item label="登入帳號">
          <el-input :model-value="authStore.user?.username" disabled />
          <p class="text-[10px] text-gray-400 mt-1">帳號不可修改</p>
        </el-form-item>

        <el-form-item label="顯示暱稱 (Nickname)">
          <el-input
            v-model="profileForm.nickname"
            :maxlength="PROFILE_NICKNAME_MAX_LENGTH"
            placeholder="系統中顯示的名稱"
          />
        </el-form-item>

        <div class="grid grid-cols-2 gap-4">
          <el-form-item label="性別">
            <el-select v-model="profileForm.gender" placeholder="選擇性別" class="w-full">
              <el-option label="男性" value="M" />
              <el-option label="女性" value="F" />
              <el-option label="其他/不公開" value="O" />
            </el-select>
          </el-form-item>

          <el-form-item label="生日" class="min-w-0">
            <div
              class="relative w-full h-10 bg-gray-50/50 dark:bg-zinc-900/30 rounded-xl border border-dashed border-gray-200 dark:border-zinc-700/50"
            >
              <div
                class="absolute inset-0.5 bg-white dark:bg-zinc-800 rounded-[10px] ring-1 ring-gray-200 dark:ring-zinc-700 flex items-center justify-center px-2 gap-1.5 pointer-events-none"
              >
                <el-icon class="text-gray-400 shrink-0"><i-ep-calendar /></el-icon>
                <span
                  class="text-xs font-bold text-gray-700 dark:text-gray-200 font-mono summary-date-picker-label"
                  >{{ profileForm.birthday || '選擇生日' }}</span
                >
              </div>
              <el-date-picker
                :model-value="profileForm.birthday || undefined"
                type="date"
                placeholder="選擇生日"
                format="YYYY-MM-DD"
                value-format="YYYY-MM-DD"
                :clearable="true"
                :editable="false"
                :disabled-date="isAfterTpeToday"
                :placement="pickerPlacement"
                :teleported="true"
                :popper-options="pickerPopperOptions"
                class="summary-date-picker-trigger"
                @update:model-value="profileForm.birthday = $event ? String($event) : null"
              />
            </div>
          </el-form-item>
        </div>

        <el-form-item label="使用目的 (Purpose)">
          <el-select
            v-model="profileForm.purpose"
            placeholder="您使用本系統的主要目標"
            class="w-full"
          >
            <el-option label="減脂" value="lose_fat" />
            <el-option label="增肌" value="gain_muscle" />
            <el-option label="健康維持" value="maintain_health" />
          </el-select>
        </el-form-item>
        <div class="pt-4 border-t border-gray-100 dark:border-zinc-700">
          <h3 class="text-sm font-bold text-gray-700 dark:text-gray-200 mb-4 text-center">
            飲食目標設定
          </h3>

          <div class="grid grid-cols-2 gap-4">
            <el-form-item label="飲食目標 (Goal)">
              <el-select v-model="profileForm.goal_type" class="w-full">
                <el-option label="減脂 (Cut)" value="cut" />
                <el-option label="維持 (Maintain)" value="maintain" />
                <el-option label="增肌 (Bulk)" value="bulk" />
              </el-select>
            </el-form-item>

            <el-form-item label="熱量缺口 (kcal)">
              <el-input-number
                v-model="profileForm.calorie_offset"
                :min="PROFILE_CALORIE_OFFSET_MIN"
                :max="PROFILE_CALORIE_OFFSET_MAX"
                :step="50"
                controls-position="right"
                class="w-full!"
              />
              <p
                class="mt-2 text-sm leading-relaxed"
                :class="
                  profileForm.goal_type === 'cut'
                    ? 'rounded-lg bg-amber-50 p-2.5 font-semibold text-amber-700 dark:bg-amber-950/30 dark:text-amber-400'
                    : 'text-gray-600 dark:text-gray-400'
                "
              >
                {{ calorieOffsetHint }}
              </p>
            </el-form-item>
          </div>

          <el-form-item label="目標體重 (kg)">
            <el-input-number
              v-model="profileForm.target_weight_kg"
              :min="20"
              :max="300"
              :step="0.1"
              :precision="1"
              controls-position="right"
              placeholder="選填"
              class="w-full!"
            />
            <p class="mt-1 text-xs text-gray-500 dark:text-gray-400">
              {{ targetWeightHint }}
            </p>
          </el-form-item>
        </div>

        <div class="pt-4 border-t border-gray-100 dark:border-zinc-700">
          <h3 class="text-sm font-bold text-gray-700 dark:text-gray-200 mb-4 text-center">
            飲食策略 (營養素比例)
          </h3>

          <div class="grid grid-cols-3 gap-3">
            <el-form-item label="碳水 (%)">
              <el-input-number
                v-model="profileForm.carbs_ratio"
                :min="0"
                :max="100"
                :step="1"
                :precision="0"
                controls-position="right"
                class="w-full!"
              />
            </el-form-item>
            <el-form-item label="蛋白質 (%)">
              <el-input-number
                v-model="profileForm.protein_ratio"
                :min="0"
                :max="100"
                :step="1"
                :precision="0"
                controls-position="right"
                class="w-full!"
              />
            </el-form-item>
            <el-form-item label="脂肪 (%)">
              <el-input-number
                v-model="profileForm.fat_ratio"
                :min="0"
                :max="100"
                :step="1"
                :precision="0"
                controls-position="right"
                class="w-full!"
              />
            </el-form-item>
          </div>

          <div class="flex flex-col items-center text-xs mt-1 px-1 gap-1">
            <span
              :class="isMacrosValid ? 'text-emerald-500 font-bold' : 'text-red-500 font-bold'"
              class="text-center"
            >
              當前總和: {{ Number(macrosTotal.toFixed(1)) }}%
            </span>
            <span v-show="!isMacrosValid" class="text-red-500 text-center">
              請調整至 100% 才可儲存
            </span>
          </div>
        </div>

        <div class="pt-4 flex justify-center">
          <button
            type="button"
            @click="saveProfile"
            :disabled="isSavingProfile"
            class="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl transition-all disabled:opacity-50 disabled:cursor-not-allowed"
          >
            {{ isSavingProfile ? '儲存中...' : '儲存變更' }}
          </button>
        </div>
      </el-form>
    </div>
  </BaseCard>
</template>
