<script setup lang="ts">
/**
 * 首頁「能幫你做什麼」區塊：回答「為什麼要用」而不是「怎麼登入」——Hero 已經有完整的登入/註冊
 * CTA，這裡不重複那件事。圖示先沿用 guideModules.ts 既有的模組圖片（DIET_LOG/WORKOUT_LOG/
 * BODY_METRIC 都已經有現成圖檔）；文案是行銷語氣的簡短版，跟 GUIDE_MODULES 給指南頁用的
 * 條列說明分開維護，不要互相借用。
 */
import { GUIDE_MODULE_ICONS } from '../data/guideModules'
import { SystemModuleCode } from '@/core/types'

interface FeatureHighlight {
  key: string
  title: string
  description: string
  icon: string
}

const features: FeatureHighlight[] = [
  {
    key: 'diet',
    title: '飲食紀錄',
    description: '記錄三餐、熱量與營養素，養成不勉強的飲食習慣。',
    icon: GUIDE_MODULE_ICONS[SystemModuleCode.DIET_LOG],
  },
  {
    key: 'workout',
    title: '健身紀錄',
    description: '訓練組數、重量都記得住，每一次進步都看得見。',
    icon: GUIDE_MODULE_ICONS[SystemModuleCode.WORKOUT_LOG],
  },
  {
    key: 'body-metric',
    title: '體態紀錄',
    description: '體重、體脂變化畫成圖表，累積成屬於自己的長期趨勢。',
    icon: GUIDE_MODULE_ICONS[SystemModuleCode.BODY_METRIC],
  },
]
</script>

<template>
  <section
    id="features"
    class="scroll-mt-28 space-y-10 sm:space-y-12 max-w-6xl xl:max-w-7xl mx-auto"
  >
    <div class="text-center space-y-3 px-2">
      <h2
        class="text-2xl sm:text-3xl xl:text-4xl font-black tracking-tight text-gray-950 dark:text-white"
      >
        能幫你做什麼
      </h2>
      <p
        class="text-sm sm:text-base md:text-lg text-gray-600 dark:text-gray-400 max-w-2xl mx-auto leading-relaxed"
      >
        不用一次做到完美，每天留下幾筆紀錄，慢慢累積成屬於自己的數據。
      </p>
    </div>

    <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
      <BaseCard
        v-for="feature in features"
        :key="feature.key"
        class="p-6 sm:p-7! flex flex-col h-full border border-gray-100 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-sm hover:shadow-indigo-500/5 dark:hover:shadow-indigo-500/10 transition-all duration-300 rounded-3xl"
      >
        <span
          class="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-50 dark:bg-indigo-950/60 mb-4"
          aria-hidden="true"
        >
          <img :src="feature.icon" alt="" class="w-8 h-8 object-contain" width="32" height="32" />
        </span>
        <h3 class="text-lg font-extrabold text-gray-950 dark:text-white mb-2">
          {{ feature.title }}
        </h3>
        <p class="text-sm text-gray-600 dark:text-gray-400 leading-relaxed">
          {{ feature.description }}
        </p>
      </BaseCard>

      <BaseCard
        class="p-6 sm:p-7! flex flex-col h-full border border-gray-100 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-sm hover:shadow-indigo-500/5 dark:hover:shadow-indigo-500/10 transition-all duration-300 rounded-3xl"
      >
        <span
          class="inline-flex h-14 w-14 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400 mb-4"
          aria-hidden="true"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            class="w-7 h-7"
            fill="none"
            viewBox="0 0 24 24"
            stroke="currentColor"
            stroke-width="2"
          >
            <path
              stroke-linecap="round"
              stroke-linejoin="round"
              d="M3 15a4 4 0 004 4h9a5 5 0 001.7-9.7 6 6 0 00-11.3-2A5 5 0 003 15z"
            />
          </svg>
        </span>
        <h3 class="text-lg font-extrabold text-gray-950 dark:text-white mb-2">隨時同步</h3>
        <p class="text-sm text-gray-600 dark:text-gray-400 leading-relaxed">
          登入後資料自動同步，換手機、換裝置都不怕遺失。
        </p>
      </BaseCard>
    </div>
  </section>
</template>
