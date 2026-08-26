<script setup lang="ts">
/**
 * 首頁（/）：品牌歡迎內容，不論登入與否都顯示（HomeHero 內部依登入狀態切換文案/CTA）。
 * 登入後的功能入口見 /hub（HubView.vue）。
 */
import HomeDomainMigrationNotice from '../components/HomeDomainMigrationNotice.vue'
import HomeHero from '../components/HomeHero.vue'
import HomePainPoint from '../components/HomePainPoint.vue'
import HomeDataInsights from '../components/HomeDataInsights.vue'
import HomeFeatureHighlights from '../components/HomeFeatureHighlights.vue'
import HomePublicArticles from '../components/HomePublicArticles.vue'
import HomePwaOffline from '../components/HomePwaOffline.vue'
import HomeModuleOverview from '../components/HomeModuleOverview.vue'
</script>

<template>
  <div class="fixed inset-0 -z-50 opacity-80 dark:opacity-50" aria-hidden="true">
    <div
      class="absolute -top-40 -left-40 h-96 w-96 rounded-full bg-indigo-50 blur-3xl dark:bg-indigo-950/30"
    ></div>
    <div
      class="absolute top-1/2 left-1/2 h-96 w-96 -translate-x-1/2 -translate-y-1/2 rounded-full bg-blue-50/50 blur-3xl dark:bg-blue-950/20"
    ></div>
  </div>

  <div class="pb-24 px-4 sm:px-6 xl:px-8">
    <HomeDomainMigrationNotice />
    <HomeHero />
    <HomePainPoint />
    <HomeDataInsights />
    <HomeFeatureHighlights />
    <HomePublicArticles />
    <HomePwaOffline />
    <HomeModuleOverview />
  </div>
</template>
