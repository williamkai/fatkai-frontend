<script setup lang="ts">
import GuideMediaFigure from '../../components/GuideMediaFigure.vue'
</script>

<template>
  <div class="space-y-8 sm:space-y-10 pb-12">
    <PageHeader
      title="食物庫教學"
      subtitle="搜尋系統資料與建立個人私有食物庫"
      icon="/images/library/FoodLib.png"
      theme="indigo"
      layout="center"
    />

    <section id="food-lib-start" class="space-y-4 sm:space-y-5 scroll-mt-28">
      <h2 class="text-xl sm:text-2xl font-black text-gray-900 dark:text-white text-center">
        開始導覽
      </h2>
      <BaseCard class="p-5 sm:p-7!">
        <p class="text-sm sm:text-base text-gray-600 dark:text-gray-300 leading-relaxed mb-2">
          食物庫用來查<strong>系統內建</strong>與<strong>您自己建立</strong>的食物項目；飲食紀錄會從這裡帶入營養數值。以下為介面雛稿說明，您可依實際產品流程替換文案。
        </p>
        <ul
          class="list-disc list-inside text-sm sm:text-base text-gray-600 dark:text-gray-300 space-y-2 mb-4"
        >
          <li>用關鍵字或篩選找到想用的食物。</li>
          <li>找不到時可新增「私有食物」，之後在飲食紀錄中重複使用。</li>
        </ul>
        <GuideMediaFigure
          image-src="/images/guide/GuideFoodLib/FoodLib.png"
          alt="食物庫列表與搜尋介面示意"
        >
          <template #caption>
            <p class="mb-0">
              <strong>列表區</strong>：示意搜尋、卡片／列表切換與編輯入口。（請依截圖內容微調此段文字。）
            </p>
          </template>
        </GuideMediaFigure>
      </BaseCard>
    </section>

    <section id="food-lib-add" class="space-y-4 sm:space-y-5 scroll-mt-28">
      <h2 class="text-xl sm:text-2xl font-black text-gray-900 dark:text-white text-center">
        新增私有食物
      </h2>
      <BaseCard class="p-5 sm:p-7!">
        <p class="text-sm sm:text-base text-gray-600 dark:text-gray-300 leading-relaxed mb-4">
          透過表單填寫名稱、份量與營養標示（或自行估算）。建議補<strong>標籤</strong>方便日後搜尋。
        </p>
        <GuideMediaFigure
          image-src="/images/guide/GuideFoodLib/food-add.png"
          alt="新增食物表單示意"
        >
          <template #caption>
            <p class="mb-0">
              <strong>新增／編輯</strong>：說明各欄位用途與儲存後如何出現在列表。（雛稿，待您補完欄位說明。）
            </p>
          </template>
        </GuideMediaFigure>
      </BaseCard>
    </section>
  </div>
</template>
