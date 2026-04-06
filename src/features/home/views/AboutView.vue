<script setup lang="ts">
const techStack = [
  {
    category: 'Frontend 前端',
    items: [
      {
        name: 'Vue 3',
        color: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300',
      },
      {
        name: 'TypeScript',
        color: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300',
      },
      {
        name: 'Tailwind CSS',
        color: 'bg-cyan-100 text-cyan-700 dark:bg-cyan-900/30 dark:text-cyan-300',
      },
      {
        name: 'Pinia',
        color: 'bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-300',
      },
    ],
  },
  {
    category: 'Backend 後端',
    items: [
      { name: 'Python', color: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300' },
      { name: 'Fastapi', color: 'bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300' },
      { name: 'SQLAlchemy', color: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300' },
      {
        name: 'PostgreSQL',
        color: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-300',
      },
    ],
  },
]

const roadmap = [
  {
    phase: 'Phase 1',
    title: '飲食資料庫',
    status: '進行中',
    color: 'text-blue-600',
    desc: '把食物資料塞進資料庫，順便練習 CRUD 手感。',
  },
  {
    phase: 'Phase 2',
    title: '健身紀錄',
    status: '進行中',
    color: 'text-blue-600',
    desc: '組數重量寫下去，之後才能跟過去的自己吵架。',
  },
  {
    phase: 'Phase 3',
    title: '體態追蹤',
    status: '進行中',
    color: 'text-blue-600',
    desc: '體重體脂一併收斂，看看圖表會不會說實話。',
  },
  {
    phase: 'Future',
    title: '報表與筆記',
    status: '排隊中',
    color: 'text-gray-400',
    desc: '儀表板畫漂亮一點，筆記順便寫。',
  },
]
</script>

<template>
  <div
    class="max-w-4xl xl:max-w-5xl mx-auto py-8 sm:py-12 space-y-10 sm:space-y-14 pb-20 px-3 sm:px-4 xl:px-6"
  >
    <section class="text-center space-y-4 sm:space-y-5">
      <h1
        class="text-3xl sm:text-4xl md:text-5xl xl:text-6xl font-black text-gray-900 dark:text-white tracking-tight leading-tight"
      >
        關於 <span class="text-indigo-600 dark:text-indigo-400"> Kai Studio </span>
      </h1>
      <p
        class="text-base sm:text-lg md:text-xl xl:text-2xl text-gray-600 dark:text-gray-300 max-w-2xl xl:max-w-3xl mx-auto leading-relaxed"
      >
        全端練功場，順便把自己吃練的資料整理一下。<br class="hidden sm:block" />
        目標很單純：前後端分開、架構乾淨，然後真的用得下去。
      </p>
    </section>

    <BaseCard class="p-6 sm:p-8!">
      <h2
        class="text-lg sm:text-xl md:text-2xl font-bold mb-4 sm:mb-5 text-gray-900 dark:text-white"
      >
        為什麼要挖這個坑？
      </h2>
      <div
        class="space-y-4 text-sm sm:text-base md:text-lg text-gray-600 dark:text-gray-300 leading-relaxed"
      >
        <p>
          現在是 <strong>MVP</strong> 階段：先能跑、能記、能查，再談「像不像商業產品」。
          核心需求只有一句：<strong>把飲食跟訓練量化</strong>，不要只靠記憶力（它通常不可靠）。
        </p>
        <p>
          後端用 <strong>FastAPI</strong>，前端用 <strong>Vue 3</strong>，順便把 Repository、Service
          那套搬來練手——公司學的，回家也要寫得出來才算真的會。
        </p>
      </div>
    </BaseCard>

    <section class="space-y-6 sm:space-y-8">
      <h2
        class="text-lg sm:text-xl md:text-2xl xl:text-3xl font-black text-center text-gray-900 dark:text-white"
      >
        開發路線圖（活著會改）
      </h2>
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
        <BaseCard
          v-for="item in roadmap"
          :key="item.title"
          class="bg-gray-50 dark:bg-zinc-800/50 border-transparent! p-5 sm:p-6!"
        >
          <div class="flex justify-between items-center mb-2">
            <span class="text-xs sm:text-sm font-bold uppercase tracking-wider text-gray-400">
              {{ item.phase }}
            </span>
            <span
              class="text-xs sm:text-sm font-bold px-2 py-1 rounded-full bg-white dark:bg-zinc-700 shadow-sm"
              :class="item.color"
            >
              {{ item.status }}
            </span>
          </div>
          <h3 class="font-bold text-base sm:text-lg text-gray-900 dark:text-white mb-1">
            {{ item.title }}
          </h3>
          <p class="text-sm sm:text-base text-gray-500 dark:text-gray-400 leading-relaxed">
            {{ item.desc }}
          </p>
        </BaseCard>
      </div>
    </section>

    <section class="space-y-6 sm:space-y-8">
      <h2
        class="text-lg sm:text-xl md:text-2xl xl:text-3xl font-black text-center text-gray-900 dark:text-white"
      >
        技術堆疊（面試講得出口版）
      </h2>
      <div class="grid grid-cols-1 md:grid-cols-2 gap-6 sm:gap-8">
        <BaseCard v-for="category in techStack" :key="category.category" class="p-5 sm:p-6!">
          <h3
            class="font-bold text-base sm:text-lg text-gray-900 dark:text-white mb-4 border-b border-gray-100 dark:border-zinc-700 pb-2"
          >
            {{ category.category }}
          </h3>
          <div class="flex flex-wrap gap-2">
            <span
              v-for="item in category.items"
              :key="item.name"
              :class="`px-3 py-1.5 rounded-full text-xs sm:text-sm font-bold ${item.color}`"
            >
              {{ item.name }}
            </span>
          </div>
        </BaseCard>
      </div>
    </section>

    <p
      class="text-center text-sm sm:text-base md:text-lg text-gray-500 dark:text-gray-400 max-w-2xl mx-auto leading-relaxed"
    >
      怎麼註冊、怎麼開模組、站規寫在哪——請移步
      <RouterLink to="/guide" class="text-indigo-600 dark:text-indigo-400 font-bold hover:underline"
        >功能指南</RouterLink
      >，那邊比較嚴肅一點。
    </p>
  </div>
</template>
