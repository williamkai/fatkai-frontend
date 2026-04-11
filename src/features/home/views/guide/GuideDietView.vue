<script setup lang="ts">
import GuideMediaFigure from '../../components/GuideMediaFigure.vue'
</script>

<template>
  <div class="space-y-8 sm:space-y-10 pb-12">
    <PageHeader
      title="飲食紀錄教學"
      subtitle="如何建立食物、配製套餐與紀錄日常飲食"
      icon="/images/diet/bento.png"
      theme="indigo"
      layout="center"
    />

    <section id="diet-start" class="space-y-4 sm:space-y-5 scroll-mt-28">
      <h2 class="text-xl sm:text-2xl font-black text-gray-900 dark:text-white text-center">
        開始導覽
      </h2>
      <BaseCard class="p-5 sm:p-7!">
        <p class="text-sm sm:text-base text-gray-600 dark:text-gray-300 leading-relaxed mb-4">
          飲食紀錄頁面可檢視每日攝取與營養摘要。以下截圖為雛稿，請依實際 UI 補上操作步驟。
        </p>
        <GuideMediaFigure image-src="/images/guide/GuideDiet/diet.png" alt="飲食紀錄主畫面示意">
          <template #caption>
            <p class="mb-0">主畫面：說明日期切換、餐別與營養總覽區塊。（待補）</p>
          </template>
        </GuideMediaFigure>
        <GuideMediaFigure image-src="/images/guide/GuideDiet/diet-1.png" alt="飲食紀錄細節或編輯區示意">
          <template #caption>
            <p class="mb-0">細節區：例如單餐項目列表或編輯抽屜。（待補）</p>
          </template>
        </GuideMediaFigure>
      </BaseCard>
    </section>

    <section id="diet-shopping" class="space-y-4 sm:space-y-5 scroll-mt-28">
      <h2 class="text-xl sm:text-2xl font-black text-gray-900 dark:text-white text-center">
        採買／套餐（雛稿標題）
      </h2>
      <BaseCard class="p-5 sm:p-7!">
        <p class="text-sm sm:text-base text-gray-600 dark:text-gray-300 leading-relaxed mb-4">
          若截圖對應「採買清單」或「套餐」功能，請將本節標題與段落改成實際功能名稱與步驟。
        </p>
        <GuideMediaFigure
          image-src="/images/guide/GuideDiet/diet-shopping-car.png"
          alt="飲食紀錄與採買或套餐相關畫面示意"
        >
          <template #caption>
            <p class="mb-0">與採買車／套餐相關的畫面說明。（待您對照截圖撰寫）</p>
          </template>
        </GuideMediaFigure>
      </BaseCard>
    </section>
  </div>
</template>
