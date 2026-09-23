<script setup lang="ts">
import { useResponsiveDatePickerPlacement } from '@/composables/useResponsiveDatePickerPlacement'
import { BODY_METRIC_INPUT } from '@/config/inputPrecision'

import { useOnboardingBodyStep } from '../composables/useOnboardingWizard'

const router = useRouter()

const { isSubmitting, bodyForm, activityOptions, submitBodyAndGoHome } = useOnboardingBodyStep()

const { pickerPlacement, pickerPopperOptions } = useResponsiveDatePickerPlacement()

const goBackProfile = (): void => {
  void router.push({ name: 'OnboardingProfile' })
}
</script>

<template>
  <div class="flex min-h-screen flex-col items-center justify-center px-4 py-8 sm:px-6 sm:py-10">
    <BaseCard class="w-full max-w-xl border-t-4 border-indigo-600 p-5 sm:p-8">
      <h1 class="text-lg font-black text-gray-900 sm:text-xl dark:text-white">體態初值</h1>

      <p class="mt-2 text-sm text-gray-600 dark:text-gray-400">
        建立一筆今日身體數據，系統可計算 BMR／TDEE 等參考值（與個人設定頁相同邏輯）。
      </p>

      <div class="mt-6 space-y-5">
        <div class="app-form-field">
          <label for="onboarding-record-date" class="app-form-field__label"> 紀錄日期 </label>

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
                {{ bodyForm.record_date || '選擇日期' }}
              </span>
            </div>

            <el-date-picker
              id="onboarding-record-date"
              aria-label="紀錄日期"
              :model-value="bodyForm.record_date || undefined"
              name="record_date"
              type="date"
              format="YYYY-MM-DD"
              value-format="YYYY-MM-DD"
              :clearable="false"
              :editable="false"
              :placement="pickerPlacement"
              :teleported="true"
              :popper-options="pickerPopperOptions"
              class="summary-date-picker-trigger"
              @update:model-value="bodyForm.record_date = String($event ?? '')"
            />
          </div>
        </div>

        <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div class="app-form-field">
            <label for="onboarding-weight" class="app-form-field__label">
              體重
              <span class="text-red-500">*</span>
              <span class="app-form-field__unit">kg</span>
            </label>

            <el-input-number
              id="onboarding-weight"
              v-model="bodyForm.weight"
              name="weight"
              aria-label="體重（公斤）"
              :min="0"
              v-bind="BODY_METRIC_INPUT.measure"
              class="w-full!"
              controls-position="right"
            />
          </div>

          <div class="app-form-field">
            <label for="onboarding-height" class="app-form-field__label">
              身高
              <span class="text-red-500">*</span>
              <span class="app-form-field__unit">cm</span>
            </label>

            <el-input-number
              id="onboarding-height"
              v-model="bodyForm.height"
              name="height"
              aria-label="身高（公分）"
              :min="0"
              v-bind="BODY_METRIC_INPUT.measure"
              class="w-full!"
              controls-position="right"
            />
          </div>
        </div>

        <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div class="app-form-field">
            <label for="onboarding-body-fat" class="app-form-field__label">
              體脂率
              <span class="app-form-field__unit">%</span>
            </label>

            <el-input-number
              id="onboarding-body-fat"
              v-model="bodyForm.body_fat"
              name="body_fat"
              aria-label="體脂率（百分比）"
              :min="0"
              :max="80"
              v-bind="BODY_METRIC_INPUT.measure"
              class="w-full!"
              controls-position="right"
            />
          </div>

          <div class="app-form-field">
            <label for="onboarding-activity-level" class="app-form-field__label">
              活動量
              <span class="text-red-500">*</span>
            </label>

            <el-select
              id="onboarding-activity-level"
              v-model="bodyForm.activity_level"
              name="activity_level"
              aria-label="活動量"
              placeholder="選擇活動量"
              class="w-full!"
            >
              <el-option
                v-for="item in activityOptions"
                :key="item.value"
                :label="item.label"
                :value="item.value"
              >
                <div class="flex flex-col py-0.5">
                  <span class="text-sm font-bold">{{ item.label }}</span>
                  <span class="text-xs opacity-60">{{ item.desc }}</span>
                </div>
              </el-option>
            </el-select>
          </div>
        </div>

        <p
          class="rounded-xl bg-gray-50 p-3 text-xs leading-relaxed text-gray-500 dark:bg-zinc-800/60 dark:text-zinc-400"
        >
          BMR 與 TDEE 將根據體重、身高、體脂率與活動量自動計算。
        </p>
      </div>

      <div class="mt-8 flex flex-col-reverse gap-3 sm:flex-row sm:justify-between sm:gap-4">
        <button
          type="button"
          :disabled="isSubmitting"
          class="rounded-xl border border-gray-200 px-5 py-2.5 text-sm font-bold text-gray-700 transition-colors hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50 dark:border-zinc-600 dark:text-gray-200 dark:hover:bg-zinc-800"
          @click="goBackProfile"
        >
          返回修改基本資料
        </button>

        <button
          type="button"
          :disabled="isSubmitting"
          :aria-busy="isSubmitting"
          class="rounded-xl bg-indigo-600 px-6 py-2.5 text-sm font-bold text-white shadow-sm transition-colors hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-50"
          @click="submitBodyAndGoHome"
        >
          {{ isSubmitting ? '建立中…' : '完成並進入主畫面' }}
        </button>
      </div>
    </BaseCard>
  </div>
</template>
