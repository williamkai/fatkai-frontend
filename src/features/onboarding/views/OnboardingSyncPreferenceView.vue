<script setup lang="ts">
import { LOCAL_ONLY_NOTICE_ITEMS, LOCAL_ONLY_NOTICE_TITLE } from '@/config/localOnlyNotice'
import { SystemModuleCode } from '@/core/types'
import { useSyncPreferenceOnboarding } from '../composables/useSyncPreferenceOnboarding'

const { modules, finish } = useSyncPreferenceOnboarding()

/** 每個模組的差異說明；食物/動作資料庫的背景同步說明統一放在頂部介紹區塊 */
const MODULE_HINTS: Partial<Record<SystemModuleCode, string>> = {
  [SystemModuleCode.BODY_METRIC]: '體重、體脂、活動量等紀錄。',
  [SystemModuleCode.DIET_LOG]: '每日飲食與熱量紀錄，可搭配食物資料庫離線挑選公開項目。',
  [SystemModuleCode.WORKOUT_LOG]: '訓練場次、組數與重量紀錄，可搭配動作資料庫離線挑選公開項目。',
  [SystemModuleCode.FINANCE]: '收支、預算與財務目標，屬於隱私優先的模組。',
}
</script>

<template>
  <div class="flex min-h-screen flex-col items-center justify-center px-4 py-10 sm:px-6">
    <BaseCard class="w-full max-w-lg border-t-4 border-indigo-600 p-6 sm:p-8">
      <div class="text-center">
        <h1 class="text-xl font-black tracking-tight text-gray-900 sm:text-2xl dark:text-white">
          這台裝置要怎麼保存資料？
        </h1>
        <p class="mt-2 text-sm text-gray-600 dark:text-gray-400">
          偵測到你是以
          App（PWA）方式使用，可以逐模組選擇「不同步（只存這台裝置）」或「同步」，之後也能在設定頁隨時調整。
        </p>
      </div>

      <div
        class="mt-6 rounded-xl border border-gray-100 bg-gray-50/80 px-4 py-3 text-xs text-gray-500 dark:border-zinc-700 dark:bg-zinc-800/50 dark:text-zinc-400"
      >
        <p>
          <strong class="text-gray-700 dark:text-gray-300">不同步</strong
          >：資料只留在這台裝置，換裝置或用網頁版登入看不到。
        </p>
        <p class="mt-1">
          <strong class="text-gray-700 dark:text-gray-300">同步</strong
          >：資料上傳到伺服器，任何裝置、任何瀏覽器都看得到。
        </p>
        <p class="mt-1">
          食物／動作資料庫（公開項目）不受這裡的選擇影響，一律會背景同步下載，離線也能查詢與挑選。
        </p>
        <details data-test="local-only-notice" class="mt-2">
          <summary class="cursor-pointer font-bold text-gray-700 dark:text-gray-300">
            {{ LOCAL_ONLY_NOTICE_TITLE }}
          </summary>
          <ul class="mt-1 list-disc space-y-0.5 pl-5">
            <li v-for="item in LOCAL_ONLY_NOTICE_ITEMS" :key="item">{{ item }}</li>
          </ul>
        </details>
      </div>

      <ul class="mt-6 space-y-3 text-left text-sm text-gray-700 dark:text-gray-300">
        <li
          v-for="module in modules"
          :key="module.code"
          class="rounded-xl border border-gray-100 px-4 py-3 dark:border-zinc-700"
        >
          <div class="flex items-center justify-between gap-3">
            <span class="font-bold text-gray-800 dark:text-gray-100">{{ module.label }}</span>
            <ElSwitch
              :model-value="module.isSyncEnabled.value"
              :disabled="!module.hasModulePermission.value"
              :active-text="'同步'"
              :inactive-text="'不同步'"
              :width="80"
              inline-prompt
              :aria-label="`${module.label}同步開關`"
              @update:model-value="(val) => module.setSyncEnabled(Boolean(val))"
            />
          </div>
          <p class="mt-1 text-xs text-gray-500 dark:text-zinc-400">
            {{ MODULE_HINTS[module.code] }}
          </p>
          <p
            v-if="!module.hasModulePermission.value"
            class="mt-1 text-xs text-amber-600 dark:text-amber-400"
          >
            需先申請此模組權限才能開啟同步；沒有權限一樣可以離線使用，資料只留在這台裝置。
          </p>
        </li>
      </ul>

      <div class="mt-8 flex justify-center">
        <button
          type="button"
          class="rounded-xl bg-indigo-600 px-8 py-3 text-sm font-bold text-white shadow-sm transition-colors hover:bg-indigo-700"
          @click="finish"
        >
          完成設定，開始使用
        </button>
      </div>
    </BaseCard>
  </div>
</template>
