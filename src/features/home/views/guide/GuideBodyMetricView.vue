<script setup lang="ts">
import GuideMediaFigure from '../../components/GuideMediaFigure.vue'
</script>

<template>
  <div class="space-y-8 sm:space-y-10 pb-12">
    <PageHeader
      title="身體數據教學"
      subtitle="追蹤體重、體脂與 TDEE 變化趨勢"
      icon="/images/body-metric/obesity.png"
      theme="indigo"
      layout="center"
    />

    <section id="body-metric-start" class="space-y-4 sm:space-y-5 scroll-mt-28">
      <h2 class="text-xl sm:text-2xl font-black text-gray-900 dark:text-white text-center">
        開始導覽
      </h2>
      <BaseCard class="p-5 sm:p-7!">
        <p class="text-sm sm:text-base text-gray-600 dark:text-gray-300 leading-relaxed mb-4">
          身體數據模組依賴帳戶基本資料中的性別、生日與營養素比例等設定；請一併在「新手上路」中提醒使用者先填寫。
        </p>
        <GuideMediaFigure image-src="/images/guide/GuideBodyMetric/BodyMetric.png" alt="身體數據主畫面示意">
          <template #caption>
            <p class="mb-0">總覽或列表：說明如何新增一筆紀錄。（雛稿）</p>
          </template>
        </GuideMediaFigure>
      </BaseCard>
    </section>

    <section id="body-metric-chart" class="space-y-4 sm:space-y-5 scroll-mt-28">
      <h2 class="text-xl sm:text-2xl font-black text-gray-900 dark:text-white text-center">
        圖表與趨勢
      </h2>
      <BaseCard class="p-5 sm:p-7!">
        <p class="text-sm sm:text-base text-gray-600 dark:text-gray-300 leading-relaxed mb-4">
          說明如何解讀曲線、切換時間區間，以及與 TDEE 的關係。（待補寫）
        </p>
        <GuideMediaFigure
          image-src="/images/guide/GuideBodyMetric/BodyMetric-1.png"
          alt="身體數據圖表或趨勢畫面示意"
        >
          <template #caption>
            <p class="mb-0">圖表區：請依截圖標註座標軸與主要指標。（雛稿）</p>
          </template>
        </GuideMediaFigure>
      </BaseCard>
    </section>
  </div>
</template>
