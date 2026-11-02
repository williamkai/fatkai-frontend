<script setup lang="ts">
import { formatUtcIsoToTpeDateTime } from '@/core/utils/date'

import { useAdminRestaurantSettings } from '../composables/useAdminRestaurantSettings'
import { RESTAURANT_SETTINGS_GROUPS } from '../constants/restaurantSettings'
import { settingRangeError } from '../utils/restaurantSettings'

const {
  settings,
  form,
  isLoading,
  loadError,
  isSaving,
  invalidFields,
  isDirty,
  canSave,
  fetchData,
  save,
  reset,
} = useAdminRestaurantSettings()
</script>

<template>
  <div class="space-y-6">
    <BasePageHeader
      title="餐廳設定"
      subtitle="購物車保留時間與每人上限"
      icon="⚙️"
      theme="orange"
      layout="center"
    />
    <div
      class="relative mx-auto min-h-60 max-w-3xl overflow-hidden rounded-2xl border border-gray-100 bg-white p-4 shadow-sm sm:p-6 dark:border-zinc-800 dark:bg-zinc-900"
    >
      <BaseLoading :active="isLoading || isSaving" text="處理中..." theme="orange" />
      <BaseLoadError v-if="!isLoading && loadError" @retry="fetchData" />
      <el-form
        v-else-if="settings"
        label-position="top"
        :disabled="isSaving"
        class="flex flex-col gap-6"
        @submit.prevent
      >
        <el-alert
          type="info"
          :closable="false"
          show-icon
          title="修改只影響之後建立的購物車，已存在的購物車不受影響。調低上限時，已超過的購物車不會被取消，只是不能再加。"
        />
        <section v-for="group in RESTAURANT_SETTINGS_GROUPS" :key="group.title" class="space-y-2">
          <h2 class="text-base font-semibold">{{ group.title }}</h2>
          <el-form-item v-for="field in group.fields" :key="field.key" :label="field.label">
            <div class="w-full space-y-1">
              <div class="flex items-center gap-2">
                <el-input-number
                  v-model="form[field.key]"
                  :min="field.min"
                  :max="field.max"
                  :step="1"
                  :precision="0"
                  :aria-label="field.label"
                />
                <span>{{ field.unit }}</span>
              </div>
              <p v-if="invalidFields.has(field.key)" class="text-sm text-red-600" role="alert">
                {{ settingRangeError(field) }}
              </p>
              <p v-else class="text-sm text-gray-500 dark:text-zinc-400">
                {{ field.hint }}可設 {{ field.min }}～{{ field.max }} {{ field.unit }}。
              </p>
            </div>
          </el-form-item>
        </section>
        <div class="flex flex-wrap items-center justify-between gap-3">
          <p class="text-sm text-gray-500 dark:text-zinc-400">
            最後更新：{{ formatUtcIsoToTpeDateTime(settings.updated_at) }}
          </p>
          <div class="flex gap-2">
            <el-button :disabled="!isDirty || isSaving" @click="reset">還原</el-button>
            <el-button type="primary" :disabled="!canSave" @click="save">儲存</el-button>
          </div>
        </div>
      </el-form>
    </div>
  </div>
</template>
