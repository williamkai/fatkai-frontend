<script setup lang="ts">
import { RouterLink } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
// 引入剛剛拆出去的元件
import HomeFeatureCard from '@/components/Home/HomeFeatureCard.vue'

const authStore = useAuthStore()

// 資料定義 (保持不變)
const features = [
  {
    icon: '🥗',
    title: '飲食資料庫',
    desc: '建立專屬的食物營養圖鑑，精準計算每日熱量與蛋白質攝取，告別模糊估算。',
    color: 'bg-green-500/10',
  },
  {
    icon: '💪',
    title: '健身歷程 (開發中)',
    desc: '紀錄每一次的訓練量、組數與感受度，透過數據視覺化見證力量的成長軌跡。',
    color: 'bg-orange-500/10',
  },
  {
    icon: '🛠️',
    title: '技術實驗室',
    desc: '基於 APIFlask (Python) 與 Vue 3 建構的高效能全端架構，持續迭代的最佳實踐場域。',
    color: 'bg-blue-500/10',
  },
]
</script>

<template>
  <div class="space-y-12">
    <section class="text-center py-16">
      <div
        class="inline-block px-3 py-1 mb-4 text-xs font-bold tracking-wider text-blue-600 uppercase bg-blue-50 rounded-full dark:bg-blue-900/30 dark:text-blue-300"
      >
        Private Beta v0.1.0
      </div>
      <h1
        class="text-4xl md:text-6xl font-extrabold tracking-tight mb-6 text-gray-900 dark:text-white"
      >
        掌握數據，<span class="text-blue-600 dark:text-blue-400">掌控生活</span>
      </h1>
      <p class="text-lg text-gray-500 max-w-2xl mx-auto dark:text-gray-400 leading-relaxed">
        Kai-Studio 是專為個人打造的數位化管理中樞。<br class="hidden md:block" />
        從飲食控制到體態追蹤，用數據驅動你的每一次進步。
      </p>

      <div class="mt-8 flex justify-center gap-4">
        <template v-if="authStore.user">
          <RouterLink
            to="/food-items"
            class="px-8 py-3 bg-blue-600 hover:bg-blue-700 text-white rounded-full font-bold shadow-lg shadow-blue-500/30 transition-all hover:-translate-y-1"
          >
            管理食物資料庫
          </RouterLink>
        </template>

        <template v-else>
          <RouterLink
            to="/login"
            class="px-8 py-3 bg-gray-900 hover:bg-black text-white rounded-full font-bold shadow-lg transition-all hover:-translate-y-1 dark:bg-white dark:text-gray-900 dark:hover:bg-gray-100"
          >
            登入系統
          </RouterLink>
        </template>
      </div>
    </section>

    <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
      <HomeFeatureCard
        v-for="(item, index) in features"
        :key="index"
        :icon="item.icon"
        :title="item.title"
        :desc="item.desc"
        :color="item.color"
      />
    </div>

    <section
      class="mt-20 p-10 rounded-3xl bg-gradient-to-br from-blue-600 to-indigo-700 text-white text-center shadow-2xl relative overflow-hidden"
    >
      <div
        class="absolute top-0 left-0 w-64 h-64 bg-white/10 rounded-full -translate-x-1/2 -translate-y-1/2 blur-3xl"
      ></div>
      <div
        class="absolute bottom-0 right-0 w-64 h-64 bg-blue-400/20 rounded-full translate-x-1/2 translate-y-1/2 blur-3xl"
      ></div>
      <div class="relative z-10">
        <h2 class="text-2xl md:text-3xl font-bold mb-4 text-white">自律，即是自由</h2>
        <p class="mb-8 opacity-90 text-blue-100 max-w-xl mx-auto">
          這個系統不僅僅是代碼的堆疊，更是你對理想生活的一種實踐。
        </p>
      </div>
    </section>
  </div>
</template>
