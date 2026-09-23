<script setup lang="ts">
import GuideMediaFigure from '../../components/GuideMediaFigure.vue'
</script>

<template>
  <div class="space-y-8 sm:space-y-10 pb-12">
    <BasePageHeader
      title="身體數據導覽"
      subtitle="紀錄體重與身體組成，檢視趨勢並連動 TDEE／BMR 估算"
      icon="/images/body-metric/obesity.png"
      theme="indigo"
      layout="center"
    />

    <section id="body-metric-main" class="space-y-4 sm:space-y-5 scroll-mt-28">
      <h2 class="text-xl sm:text-2xl font-black text-gray-900 dark:text-white text-center">
        主畫面：日期、數據摘要、趨勢圖與新增
      </h2>
      <BaseCard class="p-5 sm:p-7!">
        <p class="text-sm sm:text-base text-gray-600 dark:text-gray-300 leading-relaxed mb-4">
          身體數據頁以<strong>所選日期</strong>為中心，顯示<strong>當日或區間摘要</strong>、<strong>趨勢圖表</strong>，並由此進入<strong>新增紀錄</strong>。以下編號與主畫面區塊對應；實際版面以站上為準。
        </p>
        <GuideMediaFigure
          image-src="/images/guide/GuideBodyMetric/BodyMetric.webp"
          alt="身體數據主畫面：日期、摘要、圖表與新增示意"
        >
          <template #caption>
            <p class="mb-2 text-xs text-gray-500 dark:text-gray-400">第一部份：主畫面（1～4）。</p>
            <div class="space-y-2">
              <p class="mb-0">
                <strong>1. 日期選擇</strong
                >：切換要檢視或對應的<strong>日期</strong>（含前後日與曆選等，依實際元件為準），載入該日的身體數據與圖表。
              </p>
              <p class="mb-0">
                <strong>2. 基本數據與計算</strong
                >：顯示與身體數據相關的<strong>摘要數值</strong>（例如體重、體脂與衍生之 TDEE／BMR
                等，依當時資料與帳戶設定是否齊備而定）。
              </p>
              <p class="mb-0">
                <strong>3. 圖表</strong
                >：<strong>趨勢圖表</strong>區，用於觀察長期變化（例如體重或指標曲線）；時間區間或指標可切換者，以站上為準。
              </p>
              <p class="mb-0">
                <strong>4. 新增紀錄</strong>：由此進入<strong>新增一筆身體數據</strong>的表單流程。
              </p>
            </div>
          </template>
        </GuideMediaFigure>
      </BaseCard>
    </section>

    <section id="body-metric-add-form" class="space-y-4 sm:space-y-5 scroll-mt-28">
      <h2 class="text-xl sm:text-2xl font-black text-gray-900 dark:text-white text-center">
        新增數據表單與 TDEE／BMR
      </h2>
      <BaseCard class="p-5 sm:p-7!">
        <p class="text-sm sm:text-base text-gray-600 dark:text-gray-300 leading-relaxed mb-4">
          表單可選擇<strong>日期</strong>、填寫<strong>體重</strong>、<strong>身高</strong>、<strong>體脂率</strong>，以及<strong>活動量</strong>等欄位（實際欄位與選項以站上為準）。本模組功能仍在持續完善中，建議<strong>尚無歷史資料時先完整填寫一筆</strong>建立基線；之後多數情況<strong>只需更新體重</strong>，其餘欄位可<strong>沿用上一筆或系統帶入</strong>，減少重複輸入。
        </p>
        <p class="text-sm sm:text-base text-gray-600 dark:text-gray-300 leading-relaxed mb-4">
          填寫後系統會依公式<strong>自動估算 BMR、TDEE</strong>
          等，但需<strong>帳戶基本資料齊備</strong>（例如<strong>生日</strong>、<strong>性別</strong>等用於計算之欄位）。若基本資料未填完整，可能<strong>無法顯示或無法計算</strong>上述數值；請至個人資料或「新手上路」相關說明補齊後再試。
        </p>
        <GuideMediaFigure
          image-src="/images/guide/GuideBodyMetric/BodyMetric-1.webp"
          alt="身體數據：新增紀錄表單示意"
        >
          <template #caption>
            <p class="mb-2 text-xs text-gray-500 dark:text-gray-400">
              第二部份：新增表單欄位與填寫建議。
            </p>
            <div class="space-y-2">
              <p class="mb-0"><strong>日期</strong>：指定本次紀錄所屬日期。</p>
              <p class="mb-0">
                <strong>體重、身高、體脂率</strong
                >：依實際量測填寫；首次或資料重置時建議盡量填寫，以利後續趨勢與計算。
              </p>
              <p class="mb-0">
                <strong>活動量</strong>：以選擇框（或類似控件）選取日常活動等級，供 TDEE
                等估算使用（選項與標示以站上為準）。
              </p>
              <p class="mb-0">
                <strong>TDEE／BMR</strong
                >：送出或欄位變更後可能自動計算並顯示；<strong>帳戶缺少生日、性別等必要資訊時</strong>，可能無法顯示計算結果，請先完善個人基本資料。
              </p>
            </div>
          </template>
        </GuideMediaFigure>
      </BaseCard>
    </section>
  </div>
</template>
