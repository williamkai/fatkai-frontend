<script setup lang="ts"></script>

<template>
  <div class="space-y-8 sm:space-y-10 pb-12">
    <BasePageHeader
      title="檔案保存導覽"
      subtitle="說明檔案模組與筆記、內嵌圖片之關係（獨立檔案管理尚未開放）"
      icon="/images/file/file.png"
      theme="indigo"
      layout="center"
    />

    <section id="file-start" class="space-y-4 sm:space-y-5 scroll-mt-28">
      <h2 class="text-xl sm:text-2xl font-black text-gray-900 dark:text-white text-center">
        模組定位與筆記連動
      </h2>
      <BaseCard class="p-5 sm:p-7!">
        <p class="text-sm sm:text-base text-gray-600 dark:text-gray-300 leading-relaxed mb-4">
          站上可能顯示<strong>檔案</strong>或<strong>儲存空間</strong>相關模組，主要目的是<strong>支援筆記等功能的上傳與保存</strong>：例如在筆記內文<strong>貼上圖片</strong>時，後端需有地方存放該圖檔並與筆記內容關聯。因此「檔案」模組與<strong>筆記模組</strong>在產品上常為<strong>綁定關係</strong>，而非先提供完整的獨立檔案總管或任意上傳入口。
        </p>
        <p class="text-sm sm:text-base text-gray-600 dark:text-gray-300 leading-relaxed mb-4">
          目前<strong>獨立的檔案管理／瀏覽介面並未全面開放</strong>，或仍在規劃中；一般使用者<strong>無需單獨進入檔案頁</strong>即可完成筆記撰寫與貼圖。若你主要需求是寫筆記與插入圖片，請優先參考
          <RouterLink
            to="/guide/note"
            class="text-indigo-600 dark:text-indigo-400 underline underline-offset-2"
            >筆記功能導覽</RouterLink
          >（內文貼圖、自動上傳與刪除連動說明）。
        </p>
        <el-alert type="warning" show-icon :closable="false">
          <template #title>導覽頁面性質</template>
          <p class="text-sm leading-relaxed m-0">
            本頁為<strong>預先撰寫之說明</strong>，協助理解模組為何存在；實際是否顯示檔案列表、配額或管理按鈕，以<strong>站上開放範圍與權限</strong>為準。截圖與逐步教學將於功能正式開放並補齊素材後再更新。
          </p>
        </el-alert>
      </BaseCard>
    </section>
  </div>
</template>
