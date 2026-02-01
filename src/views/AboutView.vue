<script setup lang="ts">
// 1. 技術棧資料 (這邊維持不變，因為這是你的工具)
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
      { name: 'APIFlask', color: 'bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300' },
      { name: 'SQLAlchemy', color: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300' },
      {
        name: 'MariaDB',
        color: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-300',
      },
    ],
  },
]

// 2. ★ 開發路線圖 (這是這次新增的，以後改這裡就好)
const roadmap = [
  {
    phase: 'Phase 1',
    title: '飲食資料庫',
    status: '進行中',
    color: 'text-blue-600',
    desc: '建立基礎食物數據，連接後端 API 進行 CRUD 操作。',
  },
  {
    phase: 'Phase 2',
    title: '健身紀錄',
    status: '規劃中',
    color: 'text-gray-400',
    desc: '設計訓練課表與紀錄邏輯，追蹤組數與重量。',
  },
  {
    phase: 'Phase 3',
    title: '體態追蹤',
    status: '規劃中',
    color: 'text-gray-400',
    desc: '紀錄體重、體脂數據，並整合飲食與訓練數據。',
  },
  {
    phase: 'Future',
    title: '報表與筆記',
    status: '未來展望',
    color: 'text-gray-400',
    desc: '數據視覺化儀表板，以及 Markdown 筆記功能。',
  },
]
</script>

<template>
  <div class="max-w-4xl mx-auto py-10 space-y-12">
    <section class="text-center space-y-4">
      <h1 class="text-3xl md:text-4xl font-black text-gray-900 dark:text-white tracking-tight">
        Kai Studio <span class="text-blue-600 dark:text-blue-400">Project</span>
      </h1>
      <p class="text-lg text-gray-500 dark:text-gray-400 max-w-2xl mx-auto leading-relaxed">
        這是一個全端技術的實戰修煉場。<br />
        目標是透過實作「個人飲食健紀錄系統」，熟悉前後端分離架構與業界開發規範。
      </p>
    </section>

    <section
      class="bg-white dark:bg-zinc-800 rounded-3xl p-8 shadow-sm border border-gray-100 dark:border-zinc-700"
    >
      <h2 class="text-xl font-bold mb-4 flex items-center gap-2 text-gray-900 dark:text-white">
        🎯 專案初衷
      </h2>
      <div class="space-y-4 text-gray-600 dark:text-gray-300 leading-relaxed">
        <p>
          目前此專案處於
          <strong>MVP (最小可行性產品)</strong>
          開發階段。我不急著把它做成完美的筆記軟體，而是專注於解決我當下的需求：<strong>「量化飲食與訓練」</strong>。
        </p>
        <p>
          同時，這也是我練習 <strong>APIFlask</strong> 與
          <strong>Vue 3</strong> 的實驗室。我希望在這裡將公司學到的 Repository Pattern、Service
          Layer 等架構邏輯融會貫通，寫出乾淨且好維護的代碼。
        </p>
      </div>
    </section>

    <section class="space-y-6">
      <h2 class="text-xl font-bold text-center text-gray-900 dark:text-white">
        🚀 開發路線圖 (Roadmap)
      </h2>
      <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div
          v-for="item in roadmap"
          :key="item.title"
          class="p-5 rounded-2xl border border-gray-100 dark:border-zinc-700 bg-gray-50 dark:bg-zinc-800/50"
        >
          <div class="flex justify-between items-center mb-2">
            <span class="text-xs font-bold uppercase tracking-wider text-gray-400">{{
              item.phase
            }}</span>
            <span
              :class="`text-xs font-bold px-2 py-1 rounded-full bg-white dark:bg-zinc-700 ${item.color}`"
            >
              {{ item.status }}
            </span>
          </div>
          <h3 class="font-bold text-lg text-gray-900 dark:text-white mb-1">{{ item.title }}</h3>
          <p class="text-sm text-gray-500 dark:text-gray-400">{{ item.desc }}</p>
        </div>
      </div>
    </section>

    <section class="space-y-6">
      <h2 class="text-xl font-bold text-center text-gray-900 dark:text-white">🛠️ 目前技術架構</h2>
      <div class="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div
          v-for="category in techStack"
          :key="category.category"
          class="bg-white dark:bg-zinc-800 p-6 rounded-2xl shadow-sm border border-gray-100 dark:border-zinc-700"
        >
          <h3
            class="font-bold text-gray-900 dark:text-white mb-4 border-b border-gray-100 dark:border-zinc-700 pb-2"
          >
            {{ category.category }}
          </h3>
          <div class="flex flex-wrap gap-2">
            <span
              v-for="item in category.items"
              :key="item.name"
              :class="`px-3 py-1 rounded-full text-xs font-bold ${item.color}`"
            >
              {{ item.name }}
            </span>
          </div>
        </div>
      </div>
    </section>
  </div>
</template>
