<script setup lang="ts">
import GuideLink from '../components/GuideLink.vue'
import { GITHUB_MARK_IMAGE_SRC, SITE_CONTACT } from '@/config/site'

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
      { name: 'FastAPI', color: 'bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300' },
      { name: 'SQLAlchemy', color: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300' },
      {
        name: 'PostgreSQL',
        color: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/30 dark:text-indigo-300',
      },
      { name: 'Redis', color: 'bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300' },
    ],
  },
  {
    category: 'DevOps & Infra 部署與基礎設施',
    items: [
      {
        name: 'Ubuntu Server (Home Lab)',
        color: 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-300',
      },
      { name: 'Docker', color: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300' },
      {
        name: 'GitHub Actions',
        color: 'bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300',
      },
      {
        name: 'Nginx',
        color: 'bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300',
      },
    ],
  },
  {
    category: 'Security & Services 安全與服務',
    items: [
      {
        name: 'Sliding Window Rate Limit',
        color: 'bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300',
      },
      {
        name: 'Cloudflare Turnstile',
        color: 'bg-orange-100 text-orange-700 dark:bg-orange-900/30 dark:text-orange-300',
      },
      {
        name: 'Cloudflared Tunnel',
        color: 'bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300',
      },
      { name: 'Resend', color: 'bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300' },
    ],
  },
]

const roadmap = [
  {
    phase: 'Phase 1',
    title: '飲食與食物庫',
    status: '已上線',
    color: 'text-emerald-600',
    desc: '食物庫 Wiki 協作、飲食日誌與 Basket 批次紀錄。',
  },
  {
    phase: 'Phase 2',
    title: '健身與動作庫',
    status: '已上線',
    color: 'text-emerald-600',
    desc: '動作庫、訓練課表與組數／重量紀錄，支援週／月歷史。',
  },
  {
    phase: 'Phase 3',
    title: '體態與分析',
    status: '已上線',
    color: 'text-emerald-600',
    desc: '體態紀錄（體重／體脂等）與分析儀表板交叉檢視。',
  },
  {
    phase: 'Phase 4',
    title: '筆記、檔案與財務',
    status: '已上線',
    color: 'text-emerald-600',
    desc: 'Markdown 筆記（貼圖需檔案模組）、記帳理財與預算。',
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
        全端技術實踐場，整合「飲食量化」與「訓練追蹤」。<br class="hidden sm:block" />
        專注於前後端分離架構、乾淨的模組設計，以及自動化部署流程。
      </p>
    </section>

    <BaseCard class="p-6 sm:p-8!">
      <h2
        class="text-lg sm:text-xl md:text-2xl font-bold mb-4 sm:mb-5 text-gray-900 dark:text-white"
      >
        專案初衷
      </h2>
      <div
        class="space-y-4 text-sm sm:text-base md:text-lg text-gray-600 dark:text-gray-300 leading-relaxed"
      >
        <p>
          目前此專案處於 <strong>MVP (最小可行性產品)</strong> 開發階段。
          核心目標是解決當下的實際需求：<strong>「量化飲食與訓練資料」</strong>，透過數據而非記憶來管理個人健康。
        </p>
        <p>
          這同時也是我的全端實驗室，後端採用 <strong>FastAPI</strong>，前端使用
          <strong>Vue 3</strong>。 實踐業界常見的 <strong>Repository Pattern</strong> 與
          <strong>Service Layer</strong> 架構，確保程式碼的可維護性與可測試性。
        </p>
      </div>
    </BaseCard>

    <section class="space-y-6 sm:space-y-8">
      <h2
        class="text-lg sm:text-xl md:text-2xl xl:text-3xl font-black text-center text-gray-900 dark:text-white"
      >
        技術棧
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

    <section class="space-y-6 sm:space-y-8">
      <h2
        class="text-lg sm:text-xl md:text-2xl xl:text-3xl font-black text-center text-gray-900 dark:text-white"
      >
        架構設計與安全防護
      </h2>
      <BaseCard class="p-6 sm:p-8!">
        <div
          class="space-y-8 text-sm sm:text-base md:text-lg text-gray-600 dark:text-gray-300 leading-relaxed"
        >
          <div class="flex flex-col gap-3">
            <h3 class="font-bold text-gray-900 dark:text-white flex items-center gap-2">
              🛡️ 安全防護與請求限流
            </h3>
            <p>
              系統整合 <strong>Cloudflare Turnstile</strong> 進行伺服器端人機驗證。針對 API
              存取，實作了基於 <strong>Redis Sorted Set</strong> 的
              <strong>Sliding Window (滑動窗口) 限流演算法</strong>：
            </p>
            <ul class="list-disc list-inside space-y-1 ml-2 text-gray-500 dark:text-gray-400">
              <li>動態追蹤時間窗口內的請求頻次，避免惡意爆破。</li>
              <li>
                採用 <strong>Fail-closed</strong> 機制：若 Redis
                服務異常，系統將優先拒絕請求以確保服務安全。
              </li>
            </ul>
          </div>

          <div class="flex flex-col gap-3">
            <h3 class="font-bold text-gray-900 dark:text-white flex items-center gap-2">
              ⚡ 自動化部署 (CI/CD Pipeline)
            </h3>
            <p>
              使用 <strong>GitHub Actions</strong> 達成自動化交付，當程式碼推送至
              <code>main</code> 時觸發流程：
            </p>
            <ol class="list-decimal list-inside space-y-1 ml-2 text-gray-500 dark:text-gray-400">
              <li>建置 Docker 映像檔並託管於 <strong>GHCR</strong>。</li>
              <li>
                透過 <strong>Cloudflared Tunnel</strong> 建立加密通道，以 SSH 安全連接
                <strong>Ubuntu Server端</strong>。
              </li>
              <li>執行遠端部署腳本，自動完成映像檔拉取、容器滾動更新與 Nginx 日誌切割。</li>
            </ol>
          </div>

          <div class="flex flex-col gap-3">
            <h3 class="font-bold text-gray-900 dark:text-white flex items-center gap-2">
              🏗️ 基礎設施管理
            </h3>
            <p>
              Server端採用 <strong>Docker Compose</strong> 進行服務編排，由
              <strong>Nginx</strong> 處理反向代理與存取控管。整合
              <strong>Redis</strong> 作為快取與限流儲存層，並串接
              <strong>Resend</strong> 處理自動化郵件通知。
            </p>
          </div>
        </div>
      </BaseCard>
    </section>

    <section class="space-y-6 sm:space-y-8">
      <h2
        class="text-lg sm:text-xl md:text-2xl xl:text-3xl font-black text-center text-gray-900 dark:text-white"
      >
        開發路線圖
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

    <section class="space-y-4 sm:space-y-5">
      <h2
        class="text-lg sm:text-xl md:text-2xl xl:text-3xl font-black text-center text-gray-900 dark:text-white"
      >
        聯絡方式
      </h2>
      <BaseCard class="p-6 sm:p-8!">
        <p
          class="mx-auto mb-8 max-w-md text-center text-sm leading-relaxed text-gray-600 sm:text-base dark:text-gray-300"
        >
          專案相關問題、合作或回報，歡迎透過下列方式聯繫。GitHub
          點圖示即可前往；寄信請複製信箱地址。
        </p>
        <div class="mx-auto grid max-w-xl grid-cols-1 gap-5 sm:grid-cols-2 sm:gap-6 sm:gap-y-8">
          <a
            :href="SITE_CONTACT.githubUrl"
            target="_blank"
            rel="noopener noreferrer"
            class="group flex flex-col items-center rounded-2xl border border-gray-200/90 bg-gradient-to-b from-white to-gray-50/90 px-6 py-8 text-center shadow-sm ring-1 ring-black/[0.03] transition-transform hover:-translate-y-0.5 hover:shadow-md dark:border-zinc-700 dark:from-zinc-900/80 dark:to-zinc-900/40 dark:ring-white/[0.06]"
            aria-label="前往 GitHub（williamkai）"
          >
            <span
              class="mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-white p-2 ring-1 ring-black/[0.08] transition-transform group-hover:scale-[1.03] dark:bg-zinc-100 dark:ring-white/12"
            >
              <img
                :src="GITHUB_MARK_IMAGE_SRC"
                alt=""
                class="h-full w-full object-contain"
                width="64"
                height="64"
                decoding="async"
              />
            </span>
            <span class="text-base font-bold text-gray-900 dark:text-white"> GitHub </span>
            <span class="mt-1 text-xs text-gray-500 dark:text-gray-400">
              點擊圖示前往個人頁面
            </span>
          </a>
          <div
            class="flex flex-col justify-center rounded-2xl border border-gray-200/90 bg-gradient-to-b from-white to-gray-50/90 px-6 py-8 shadow-sm ring-1 ring-black/[0.03] dark:border-zinc-700 dark:from-zinc-900/80 dark:to-zinc-900/40 dark:ring-white/[0.06]"
          >
            <div class="mb-3 flex items-center gap-2">
              <span
                class="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm dark:bg-indigo-500"
                aria-hidden="true"
              >
                <el-icon class="text-xl"><i-ep-message /></el-icon>
              </span>
              <span class="text-sm font-bold text-gray-900 dark:text-white"> 電子郵件 </span>
            </div>
            <p class="mb-2 text-xs leading-relaxed text-gray-500 dark:text-gray-400">
              不開啟郵件程式，請自行複製後寄信。
            </p>
            <p
              class="break-all rounded-lg bg-gray-100/90 px-3 py-2.5 text-center text-sm font-medium tracking-wide text-gray-900 select-all dark:bg-zinc-800/80 dark:text-gray-100"
            >
              {{ SITE_CONTACT.email }}
            </p>
          </div>
        </div>
      </BaseCard>
    </section>

    <p
      class="text-center text-sm sm:text-base md:text-lg text-gray-500 dark:text-gray-400 max-w-2xl mx-auto leading-relaxed"
    >
      詳細操作說明與系統規範，請參閱
      <GuideLink
        type="OVERVIEW"
        :fallback="{ name: 'Guide' }"
        class="text-indigo-600 dark:text-indigo-400 font-bold hover:underline"
      >
        功能指南 </GuideLink
      >。
    </p>
  </div>
</template>
