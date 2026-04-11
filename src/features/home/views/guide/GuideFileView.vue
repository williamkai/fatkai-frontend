<script setup lang="ts"></script>

<template>
  <div class="space-y-8 sm:space-y-10 pb-12">
    <PageHeader
      title="檔案保存教學"
      subtitle="上傳並管理專案相關的附件檔案"
      icon="/images/file/file.png"
      theme="indigo"
      layout="center"
    />

    <section id="file-start" class="space-y-4 sm:space-y-5 scroll-mt-28">
      <h2 class="text-xl sm:text-2xl font-black text-gray-900 dark:text-white text-center">
        開始導覽（待補圖）
      </h2>
      <BaseCard class="p-5 sm:p-7!">
        <el-alert type="info" show-icon :closable="false" class="mb-4">
          <template #title>圖片尚未放入 public 目錄</template>
          <p class="text-sm leading-relaxed m-0">
            請將截圖放到
            <code class="text-xs bg-gray-100 dark:bg-zinc-800 px-1 rounded">public/images/guide/GuideFile/</code>
            ，再依食物庫教學頁的寫法引用
            <code class="text-xs bg-gray-100 dark:bg-zinc-800 px-1 rounded">GuideMediaFigure</code>
            元件即可。
          </p>
        </el-alert>
        <p class="text-sm sm:text-base text-gray-600 dark:text-gray-300 leading-relaxed">
          <strong>雛稿提綱</strong>：上傳流程（選檔 → 等待上傳 → 成功列表）、檔案大小或格式限制、刪除與權限說明。您可依後端實際規則改寫。
        </p>
      </BaseCard>
    </section>
  </div>
</template>
