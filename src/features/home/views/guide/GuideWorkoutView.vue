<script setup lang="ts">
import GuideMediaFigure from '../../components/GuideMediaFigure.vue'
</script>

<template>
  <div class="space-y-8 sm:space-y-10 pb-12">
    <PageHeader
      title="健身紀錄教學"
      subtitle="如何編排課表與紀錄訓練容量"
      icon="/images/workout-log/WorkoutLog.png"
      theme="indigo"
      layout="center"
    />

    <section id="workout-start" class="space-y-4 sm:space-y-5 scroll-mt-28">
      <h2 class="text-xl sm:text-2xl font-black text-gray-900 dark:text-white text-center">
        開始導覽
      </h2>
      <BaseCard class="p-5 sm:p-7!">
        <p class="text-sm sm:text-base text-gray-600 dark:text-gray-300 leading-relaxed mb-4">
          健身紀錄可搭配動作庫，記錄每次課表的組數、重量等。以下依截圖順序放雛稿，您可再依實際流程刪減或調整標題。
        </p>
        <GuideMediaFigure image-src="/images/guide/GuideWorkout/workout.png" alt="健身紀錄主畫面示意">
          <template #caption>
            <p class="mb-0">主畫面：日曆／列表與當次訓練入口。（雛稿）</p>
          </template>
        </GuideMediaFigure>
        <GuideMediaFigure image-src="/images/guide/GuideWorkout/workout-1.png" alt="健身紀錄次要畫面或週檢視示意">
          <template #caption>
            <p class="mb-0">次要畫面：請說明與上一張的差異（例如週檢視、篩選）。（待補）</p>
          </template>
        </GuideMediaFigure>
      </BaseCard>
    </section>

    <section id="workout-add-flow" class="space-y-4 sm:space-y-5 scroll-mt-28">
      <h2 class="text-xl sm:text-2xl font-black text-gray-900 dark:text-white text-center">
        建立訓練流程（連環截圖）
      </h2>
      <BaseCard class="p-5 sm:p-7!">
        <p class="text-sm sm:text-base text-gray-600 dark:text-gray-300 leading-relaxed mb-4">
          將下列圖片對應到「新增課表／新增動作／填寫組數」等步驟；目前僅標示順序占位。
        </p>
        <GuideMediaFigure image-src="/images/guide/GuideWorkout/workout-add.png" alt="新增訓練步驟一示意">
          <template #caption>
            <p class="mb-0">步驟一（待命名）</p>
          </template>
        </GuideMediaFigure>
        <GuideMediaFigure image-src="/images/guide/GuideWorkout/workout-add-1.png" alt="新增訓練步驟二示意">
          <template #caption>
            <p class="mb-0">步驟二（待命名）</p>
          </template>
        </GuideMediaFigure>
        <GuideMediaFigure image-src="/images/guide/GuideWorkout/workout-add-2.png" alt="新增訓練步驟三示意">
          <template #caption>
            <p class="mb-0">步驟三（待命名）</p>
          </template>
        </GuideMediaFigure>
        <GuideMediaFigure image-src="/images/guide/GuideWorkout/workout-add-3.png" alt="新增訓練步驟四示意">
          <template #caption>
            <p class="mb-0">步驟四（待命名）</p>
          </template>
        </GuideMediaFigure>
      </BaseCard>
    </section>

    <section id="workout-update" class="space-y-4 sm:space-y-5 scroll-mt-28">
      <h2 class="text-xl sm:text-2xl font-black text-gray-900 dark:text-white text-center">
        檢視與更新紀錄
      </h2>
      <BaseCard class="p-5 sm:p-7!">
        <GuideMediaFigure
          image-src="/images/guide/GuideWorkout/workout-updata.png"
          alt="更新或編輯既有訓練紀錄示意"
        >
          <template #caption>
            <p class="mb-0">
              說明如何修改已完成組數、複製課表或刪除紀錄。（雛稿；檔名為專案內既有
              <code class="text-xs bg-gray-100 dark:bg-zinc-800 px-1 rounded">workout-updata.png</code>
              ）
            </p>
          </template>
        </GuideMediaFigure>
      </BaseCard>
    </section>
  </div>
</template>
