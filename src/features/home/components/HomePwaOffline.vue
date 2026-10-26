<script setup lang="ts">
import GuideLink from './GuideLink.vue'
</script>

<template>
  <section
    class="mt-20 sm:mt-24 xl:mt-28 rounded-3xl border border-gray-100 dark:border-zinc-800 bg-white dark:bg-zinc-900/50 shadow-inner px-6 sm:px-10 xl:px-12 py-10 sm:py-12 max-w-6xl xl:max-w-7xl mx-auto space-y-6"
  >
    <div class="text-center space-y-3 px-2">
      <h2
        class="text-2xl sm:text-3xl xl:text-4xl font-black tracking-tight text-gray-950 dark:text-white"
      >
        安裝成 App<br />離線也能記
      </h2>
    </div>

    <div class="max-w-3xl mx-auto space-y-4 text-center">
      <p class="text-sm sm:text-base md:text-lg text-gray-600 dark:text-gray-400 leading-relaxed">
        飲食、健身、體態這幾個，都可以自己選擇要不要同步到雲端；不同步的話資料就留在這台裝置上，斷線也能照常記錄，等連上網路再自動補傳，資料不會不見。
      </p>
      <p class="text-sm sm:text-base md:text-lg text-gray-600 dark:text-gray-400 leading-relaxed">
        記帳理財這塊我有特別處理<br />畢竟是錢的紀錄，一般人不太想放上雲端讓別人知道。<br />所以做成只要把
        Kai Studio 安裝成
        App，就算沒開通記帳模組，也能完全在本機、不連網、不上傳伺服器地記帳，資料只留在你自己的裝置上。
      </p>
      <p class="text-sm sm:text-base md:text-lg text-gray-600 dark:text-gray-400 leading-relaxed">
        不知道怎麼安裝？請看
        <GuideLink
          type="APP_INSTALL"
          :fallback="null"
          class="text-indigo-600 dark:text-indigo-400 font-bold hover:underline"
          >安裝說明</GuideLink
        >。
      </p>
    </div>
  </section>
</template>
