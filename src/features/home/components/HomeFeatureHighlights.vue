<script setup lang="ts">
/**
 * 首頁「能幫你做什麼」區塊：回答「為什麼要用」而不是「怎麼登入」——Hero 已經有完整的登入/註冊
 * CTA，這裡不重複那件事。圖示先沿用 guideModules.ts 既有的模組圖片（DIET_LOG/WORKOUT_LOG/
 * BODY_METRIC 都已經有現成圖檔）；文案是行銷語氣的簡短版，跟 GUIDE_MODULES 給指南頁用的
 * 條列說明分開維護，不要互相借用。
 */
import { SystemModuleCode } from '@/core/types'
import { GUIDE_MODULE_ICONS } from '../data/guideModules'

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
    description: '記錄三餐與營養攝取，自動整理成每日、每週的熱量趨勢，知道自己到底吃了多少。',
    icon: GUIDE_MODULE_ICONS[SystemModuleCode.DIET_LOG],
  },
  {
    key: 'workout',
    title: '健身紀錄',
    description: '記錄重量、組數與訓練內容，回頭就能看見力量成長與訓練歷程。',
    icon: GUIDE_MODULE_ICONS[SystemModuleCode.WORKOUT_LOG],
  },
  {
    key: 'body-metric',
    title: '體態紀錄',
    description: '把每天的身體數據整理成圖表，體重、體脂與身體狀態的長期趨勢一目了然。',
    icon: GUIDE_MODULE_ICONS[SystemModuleCode.BODY_METRIC],
  },
  {
    key: 'cloud-sync',
    title: '隨時同步',
    description: '登入後資料自動同步，換手機、換裝置都不怕遺失。',
    icon: '/images/library/cloud-computing.png',
  },
]
</script>

<template>
  <section
    id="features"
    class="scroll-mt-28 mt-20 sm:mt-24 xl:mt-28 space-y-10 sm:space-y-12 max-w-6xl xl:max-w-7xl mx-auto"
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
    </div>
  </section>
</template>
