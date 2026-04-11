<script setup lang="ts">
import GuideMediaFigure from '../../components/GuideMediaFigure.vue'
</script>

<template>
  <div class="space-y-8 sm:space-y-10 pb-12">
    <PageHeader
      title="筆記功能教學"
      subtitle="使用 Markdown 記錄想法與專案筆記"
      icon="/images/note/note.png"
      theme="indigo"
      layout="center"
    />

    <section id="note-start" class="space-y-4 sm:space-y-5 scroll-mt-28">
      <h2 class="text-xl sm:text-2xl font-black text-gray-900 dark:text-white text-center">
        開始導覽
      </h2>
      <BaseCard class="p-5 sm:p-7!">
        <p class="text-sm sm:text-base text-gray-600 dark:text-gray-300 leading-relaxed mb-4">
          筆記模組支援清單瀏覽與 Markdown 編輯（Vditor）。以下依截圖拆成雛稿章節，您可再合併或改名。
        </p>
        <GuideMediaFigure image-src="/images/guide/GuideNote/note.png" alt="筆記清單畫面示意">
          <template #caption>
            <p class="mb-0">清單：標籤、搜尋或排序說明。（待補）</p>
          </template>
        </GuideMediaFigure>
      </BaseCard>
    </section>

    <section id="note-edit" class="space-y-4 sm:space-y-5 scroll-mt-28">
      <h2 class="text-xl sm:text-2xl font-black text-gray-900 dark:text-white text-center">
        新增與編輯
      </h2>
      <BaseCard class="p-5 sm:p-7!">
        <GuideMediaFigure image-src="/images/guide/GuideNote/note-add.png" alt="筆記新增或編輯畫面示意">
          <template #caption>
            <p class="mb-0">編輯器：簡述工具列、快捷鍵或上傳圖片方式。（雛稿）</p>
          </template>
        </GuideMediaFigure>
      </BaseCard>
    </section>

    <section id="note-toc" class="space-y-4 sm:space-y-5 scroll-mt-28">
      <h2 class="text-xl sm:text-2xl font-black text-gray-900 dark:text-white text-center">
        目錄與長文瀏覽
      </h2>
      <BaseCard class="p-5 sm:p-7!">
        <p class="text-sm sm:text-base text-gray-600 dark:text-gray-300 leading-relaxed mb-4">
          長文可搭配標題產生目錄（TOC），方便跳段閱讀。
        </p>
        <GuideMediaFigure image-src="/images/guide/GuideNote/note-toc.png" alt="筆記目錄側欄或錨點示意">
          <template #caption>
            <p class="mb-0">目錄：說明如何展開／點擊跳轉。（待補）</p>
          </template>
        </GuideMediaFigure>
        <GuideMediaFigure image-src="/images/guide/GuideNote/note-toc-1.png" alt="筆記目錄另一狀態示意">
          <template #caption>
            <p class="mb-0">目錄其他狀態或預覽畫面。（待您對照截圖撰寫）</p>
          </template>
        </GuideMediaFigure>
      </BaseCard>
    </section>
  </div>
</template>
