<script setup lang="ts">
/**
 * 首頁「公開文章」入口：依 PUBLIC_ARTICLE_TAGS 產生標籤按鈕，點擊帶 tag 查詢字串轉跳
 * PublicNoteList（見 note feature 的 usePublicNoteList options.tag，該頁只在進頁當下讀取
 * route.query.tag 作為初始篩選）。標籤清單維護見 publicArticleTags.ts 檔頭註解。
 */
import { PUBLIC_ARTICLE_TAGS } from '@/features/note/constants/publicArticleTags'
</script>

<template>
  <section
    class="mt-20 sm:mt-24 xl:mt-28 space-y-8 max-w-5xl mx-auto px-2"
    aria-label="公開文章分類"
  >
    <div class="text-center space-y-3">
      <h2
        class="text-2xl sm:text-3xl xl:text-4xl font-black tracking-tight text-gray-950 dark:text-white"
      >
        公開文章
      </h2>
      <p
        class="text-sm sm:text-base md:text-lg text-gray-600 dark:text-gray-400 max-w-2xl mx-auto leading-relaxed"
      >
        分享飲食、健身與自我管理相關的紀錄與心得，依主題分類快速找到想看的內容。
      </p>
    </div>

    <div class="grid grid-cols-2 sm:grid-cols-4 gap-4">
      <RouterLink
        v-for="item in PUBLIC_ARTICLE_TAGS"
        :key="item.tag"
        :to="{ name: 'PublicNoteList', query: { tag: item.tag } }"
        class="flex flex-col gap-2 rounded-2xl border border-gray-100 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-5 shadow-sm transition-all hover:-translate-y-0.5 hover:shadow-lg"
      >
        <p class="text-base font-extrabold text-gray-950 dark:text-white">#{{ item.label }}</p>
        <p class="text-xs text-gray-500 dark:text-gray-400 leading-relaxed">
          {{ item.description }}
        </p>
      </RouterLink>
    </div>

    <div class="text-center">
      <RouterLink
        :to="{ name: 'PublicNoteList' }"
        class="inline-flex items-center gap-1 text-sm font-bold text-indigo-600 dark:text-indigo-400 hover:underline"
      >
        看全部文章 →
      </RouterLink>
    </div>
  </section>
</template>
