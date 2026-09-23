<script setup lang="ts">
import GuideMediaFigure from '../../components/GuideMediaFigure.vue'
</script>

<template>
  <div class="space-y-8 sm:space-y-10 pb-12">
    <BasePageHeader
      title="筆記功能導覽"
      subtitle="以 Markdown 撰寫長文、貼圖自動上傳，並搭配標題目錄瀏覽"
      icon="/images/note/note.png"
      theme="indigo"
      layout="center"
    />

    <section id="note-start" class="space-y-4 sm:space-y-5 scroll-mt-28">
      <h2 class="text-xl sm:text-2xl font-black text-gray-900 dark:text-white text-center">
        筆記清單與入口
      </h2>
      <BaseCard class="p-5 sm:p-7!">
        <p class="text-sm sm:text-base text-gray-600 dark:text-gray-300 leading-relaxed mb-4">
          筆記模組提供<strong>清單瀏覽</strong>與<strong>Markdown 編輯</strong
          >（編輯器實作以站上為準）。需開通筆記模組後，可自首頁或導覽進入；實際版面與欄位可能隨版本調整。
        </p>
        <GuideMediaFigure image-src="/images/guide/GuideNote/note.webp" alt="筆記清單畫面示意">
          <template #caption>
            <p class="mb-2 text-xs text-gray-500 dark:text-gray-400">
              清單頁常見元素（依截圖與實際站臺為準）。
            </p>
            <div class="space-y-2">
              <p class="mb-0">
                可在此檢視既有筆記、建立新筆記，並依介面提供的<strong>搜尋、標籤或排序</strong>等方式整理長列表。
              </p>
            </div>
          </template>
        </GuideMediaFigure>
      </BaseCard>
    </section>

    <section id="note-edit" class="space-y-4 sm:space-y-5 scroll-mt-28">
      <h2 class="text-xl sm:text-2xl font-black text-gray-900 dark:text-white text-center">
        新增與編輯
      </h2>
      <BaseCard class="p-5 sm:p-7!">
        <p class="text-sm sm:text-base text-gray-600 dark:text-gray-300 leading-relaxed mb-4">
          編輯區支援 Markdown
          語法與工具列操作（快捷鍵與按鈕以站上為準）。撰寫時若需插入圖片，除手動選檔外，亦可於<strong>內文直接貼上圖片</strong>：系統會<strong>自動上傳並保存</strong>為筆記所用之附件，無須另開檔案管理頁。
        </p>
        <GuideMediaFigure
          image-src="/images/guide/GuideNote/note-add.webp"
          alt="筆記新增或編輯畫面示意"
        >
          <template #caption>
            <p class="mb-2 text-xs text-gray-500 dark:text-gray-400">
              編輯器與工具列（示意；實際以站上為準）。
            </p>
            <div class="space-y-2">
              <p class="mb-0">
                使用標題、清單、連結等格式整理內容；插入圖片後，圖檔會與該篇筆記<strong>綁定儲存</strong>。若之後從內文<strong>刪除圖片</strong>，後端會一併<strong>處理不再使用之資源</strong>（實際清理策略以系統實作為準）。
              </p>
            </div>
          </template>
        </GuideMediaFigure>
      </BaseCard>
    </section>

    <section id="note-images" class="space-y-4 sm:space-y-5 scroll-mt-28">
      <h2 class="text-xl sm:text-2xl font-black text-gray-900 dark:text-white text-center">
        內文貼圖與檔案資源
      </h2>
      <BaseCard class="p-5 sm:p-7!">
        <p class="text-sm sm:text-base text-gray-600 dark:text-gray-300 leading-relaxed mb-4">
          筆記內文<strong>複製圖片後貼上</strong>（例如從截圖工具、瀏覽器或其他文件複製），編輯器會觸發<strong>上傳流程</strong>，將圖檔保存至你的帳戶並在文中插入引用。之後同一張圖會由該篇內容引用，無需重複上傳。
        </p>
        <p class="text-sm sm:text-base text-gray-600 dark:text-gray-300 leading-relaxed mb-4">
          若你<strong>刪除內文中的圖片</strong>或整段內容，系統會<strong>自動連動處理</strong>對應檔案資源，避免孤兒檔累積（細節依後端與版本為準）。寫筆記需<strong>筆記模組</strong>；<strong>內文貼圖／上傳圖片</strong>另需開通<strong>檔案模組（FILES）</strong>，詳見
          <RouterLink
            to="/guide/file"
            class="text-indigo-600 dark:text-indigo-400 underline underline-offset-2"
            >檔案保存導覽</RouterLink
          >。
        </p>
        <el-alert type="info" show-icon :closable="false">
          <template #title>功能開放狀態</template>
          <p class="text-sm leading-relaxed m-0">
            純文字筆記依<strong>筆記模組</strong>開通；貼圖上傳依<strong>檔案模組</strong>開通。若上傳按鈕未出現或貼圖被拒，請先至模組廣場申請檔案模組。
          </p>
        </el-alert>
      </BaseCard>
    </section>

    <section id="note-toc" class="space-y-4 sm:space-y-5 scroll-mt-28">
      <h2 class="text-xl sm:text-2xl font-black text-gray-900 dark:text-white text-center">
        目錄與長文瀏覽
      </h2>
      <BaseCard class="p-5 sm:p-7!">
        <p class="text-sm sm:text-base text-gray-600 dark:text-gray-300 leading-relaxed mb-4">
          長文若使用多級標題，閱讀或編輯時可搭配<strong>目錄（TOC）</strong>，快速跳轉各段落，減少捲動查找。
        </p>
        <GuideMediaFigure
          image-src="/images/guide/GuideNote/note-toc.webp"
          alt="筆記目錄側欄或錨點示意"
        >
          <template #caption>
            <p class="mb-2 text-xs text-gray-500 dark:text-gray-400">
              目錄一種呈現方式（依截圖與實際站臺為準）。
            </p>
            <div class="space-y-2">
              <p class="mb-0">
                點擊目錄項目可<strong>捲動至對應標題</strong>；是否固定側欄、收合方式等依介面設計而定。
              </p>
            </div>
          </template>
        </GuideMediaFigure>
        <GuideMediaFigure
          image-src="/images/guide/GuideNote/note-toc-1.webp"
          alt="筆記目錄另一狀態示意"
        >
          <template #caption>
            <p class="mb-0">
              閱讀模式或預覽下，目錄與內文對照方式可能不同；請以實際截圖與站上行為為準。
            </p>
          </template>
        </GuideMediaFigure>
      </BaseCard>
    </section>
  </div>
</template>
