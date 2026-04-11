<script setup lang="ts">
import GuideMediaFigure from '../../components/GuideMediaFigure.vue'
</script>

<template>
  <div class="space-y-8 sm:space-y-10 pb-12">
    <PageHeader
      title="動作庫教學"
      subtitle="管理訓練動作與參考標準示範"
      icon="/images/library/ExerciseLib.png"
      theme="indigo"
      layout="center"
    />

    <section id="exercise-lib-start" class="space-y-4 sm:space-y-5 scroll-mt-28">
      <h2 class="text-xl sm:text-2xl font-black text-gray-900 dark:text-white text-center">
        開始導覽
      </h2>
      <BaseCard class="p-5 sm:p-7!">
        <p class="text-sm sm:text-base text-gray-600 dark:text-gray-300 leading-relaxed mb-4">
          動作庫與健身紀錄連動：先在此建立或搜尋動作，訓練時即可快速帶入。目前資料夾僅一張總覽截圖，建立／分類教學可等補圖後再加一節。
        </p>
        <GuideMediaFigure
          image-src="/images/guide/GuideExerciseLib/ExerciseLib.png"
          alt="動作庫列表與搜尋介面示意"
        >
          <template #caption>
            <p class="mb-0">
              <strong>列表與搜尋</strong>：說明分類、篩選與編輯入口。（雛稿，待您依實際畫面撰寫）
            </p>
          </template>
        </GuideMediaFigure>
      </BaseCard>
    </section>
  </div>
</template>
