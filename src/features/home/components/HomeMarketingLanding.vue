<script setup lang="ts">
/**
 * 行銷／品牌介紹版面：訪客首頁與登入後點 Logo 進入的 /welcome 共用同一份內容。
 */
import HomeDomainMigrationNotice from './HomeDomainMigrationNotice.vue'
import HomeHero from './HomeHero.vue'
import HomeJoinSteps from './HomeJoinSteps.vue'
import HomeModuleOverview from './HomeModuleOverview.vue'
import HomeBottomActions from './HomeBottomActions.vue'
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
    <HomeJoinSteps />
    <HomeModuleOverview />
    <HomeBottomActions />
  </div>
</template>
