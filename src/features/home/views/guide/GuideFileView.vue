<script setup lang="ts"></script>

<template>
  <div class="space-y-8 sm:space-y-10 pb-12">
    <BasePageHeader
      title="檔案模組導覽"
      subtitle="說明檔案模組：上傳與保存（筆記貼圖依賴此模組）"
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
          <strong>檔案模組（FILES）</strong
          >負責圖片上傳與保存。撰寫筆記需<strong>筆記模組</strong>；若要在筆記內文<strong>貼上或上傳圖片</strong>，還須另開通本模組，否則編輯器會隱藏上傳按鈕並拒絕貼圖上傳。
        </p>
        <p class="text-sm sm:text-base text-gray-600 dark:text-gray-300 leading-relaxed mb-4">
          目前<strong>獨立的檔案管理／瀏覽介面並未全面開放</strong>，或仍在規劃中；一般使用者多半在筆記編輯時使用上傳能力，無需單獨進入檔案頁。貼圖與刪除連動說明見
          <RouterLink
            to="/guide/note"
            class="text-indigo-600 dark:text-indigo-400 underline underline-offset-2"
            >筆記功能導覽</RouterLink
          >。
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
