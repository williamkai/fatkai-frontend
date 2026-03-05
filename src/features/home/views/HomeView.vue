<script setup lang="ts">
import BaseCard from '@/components/Base/BaseCard.vue' // 改用 BaseCard
import { useAuthStore } from '@/stores/auth'
import { RouterLink } from 'vue-router'

const authStore = useAuthStore()

// 資料定義
const features = [
  {
    icon: '🥗',
    title: '飲食資料庫',
    desc: '建立專屬的食物營養圖鑑，精準計算每日熱量與蛋白質攝取，告別模糊估算。',
    bgClass: 'bg-green-50 dark:bg-green-900/10',
    textClass: 'text-green-600 dark:text-green-400',
    link: '/food-items',
  },
  {
    icon: '💪',
    title: '動作資料庫',
    desc: '紀錄每一次的訓練量、組數與感受度，透過數據視覺化見證力量的成長軌跡。',
    bgClass: 'bg-orange-50 dark:bg-orange-900/10',
    textClass: 'text-orange-600 dark:text-orange-400',
    link: '/exercises',
  },
  {
    icon: '🛠️',
    title: '技術實驗室',
    desc: '基於 APIFlask (Python) 與 Vue 3 建構的高效能全端架構，持續迭代的最佳實踐場域。',
    bgClass: 'bg-blue-50 dark:bg-blue-900/10',
    textClass: 'text-blue-600 dark:text-blue-400',
    link: '/about',
  },
]
</script>

<template>
  <div class="space-y-16 pb-20">
    <section class="text-center py-16 relative">
      <div
        class="inline-block px-3 py-1 mb-6 text-xs font-bold tracking-wider text-indigo-600 uppercase bg-indigo-50 rounded-full dark:bg-indigo-900/30 dark:text-indigo-300"
      >
        Private Beta v0.3.0
      </div>
      <h1 class="text-4xl md:text-6xl font-black tracking-tight mb-6 text-gray-900 dark:text-white">
        掌握數據，<span
          class="text-transparent bg-clip-text bg-gradient-to-r from-indigo-600 to-blue-500"
          >掌控生活</span
        >
      </h1>
      <p class="text-lg text-gray-500 max-w-2xl mx-auto dark:text-gray-400 leading-relaxed mb-10">
        Kai-Studio 是專為個人打造的數位化管理中樞。<br class="hidden md:block" />
        從飲食控制到體態追蹤，用數據驅動你的每一次進步。
      </p>

      <div class="flex justify-center gap-4">
        <template v-if="authStore.user">
          <RouterLink
            to="/food-items"
            class="px-8 py-3 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold shadow-lg shadow-indigo-500/30 transition-all hover:-translate-y-1"
          >
            食物庫
          </RouterLink>
          <RouterLink
            to="/exercises"
            class="px-8 py-3 bg-white hover:bg-gray-50 text-gray-700 border border-gray-200 rounded-xl font-bold shadow-sm transition-all hover:-translate-y-1 dark:bg-zinc-800 dark:text-gray-200 dark:border-zinc-700 dark:hover:bg-zinc-700"
          >
            動作庫
          </RouterLink>
        </template>

        <template v-else>
          <RouterLink
            to="/login"
            class="px-8 py-3 bg-gray-900 hover:bg-black text-white rounded-xl font-bold shadow-lg transition-all hover:-translate-y-1 dark:bg-white dark:text-gray-900 dark:hover:bg-gray-100"
          >
            登入系統
          </RouterLink>
        </template>
      </div>
    </section>

    <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      <BaseCard
        v-for="(item, index) in features"
        :key="index"
        hoverable
        class="h-full flex flex-col"
      >
        <div class="flex items-start gap-4">
          <div :class="`p-3 rounded-2xl ${item.bgClass} text-2xl`">
            {{ item.icon }}
          </div>
          <div>
            <h3 class="text-lg font-bold text-gray-900 dark:text-white mb-2">
              {{ item.title }}
            </h3>
            <p class="text-sm text-gray-500 dark:text-gray-400 leading-relaxed">
              {{ item.desc }}
            </p>
          </div>
        </div>

        <div class="mt-auto pt-6 flex justify-end">
          <RouterLink
            :to="item.link"
            :class="`text-sm font-bold flex items-center gap-1 hover:underline ${item.textClass}`"
          >
            前往功能 <span>&rarr;</span>
          </RouterLink>
        </div>
      </BaseCard>
    </div>
  </div>
</template>
