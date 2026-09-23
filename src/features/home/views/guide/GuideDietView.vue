<script setup lang="ts">
import GuideMediaFigure from '../../components/GuideMediaFigure.vue'
</script>

<template>
  <div class="space-y-8 sm:space-y-10 pb-12">
    <BasePageHeader
      title="飲食紀錄導覽"
      subtitle="檢視每日營養、依餐別紀錄，並以購物車式介面批次加入食物"
      icon="/images/diet/bento.png"
      theme="indigo"
      layout="center"
    />

    <section id="diet-start" class="space-y-4 sm:space-y-5 scroll-mt-28">
      <h2 class="text-xl sm:text-2xl font-black text-gray-900 dark:text-white text-center">
        主畫面：日期與營養總覽、餐別
      </h2>
      <BaseCard class="p-5 sm:p-7!">
        <p class="text-sm sm:text-base text-gray-600 dark:text-gray-300 leading-relaxed mb-4">
          飲食紀錄頁最上方為<strong>所選日期</strong>與<strong>當日營養摘要</strong>；下方依<strong>早餐、午餐、晚餐、點心</strong>分組列出已紀錄項目，或提供空白區讓你新增。
        </p>
        <GuideMediaFigure
          image-src="/images/guide/GuideDiet/diet.webp"
          alt="飲食紀錄主畫面：日期與餐別示意"
        >
          <template #caption>
            <p class="mb-2 text-xs text-gray-500 dark:text-gray-400">
              以下編號與主畫面上方區塊對應；實際版面以站上為準。
            </p>
            <div class="space-y-2">
              <p class="mb-0">
                <strong>1. 選擇日期</strong
                >：以左右箭頭切換前後日，或點中央日期開啟日曆選擇；載入該日的飲食儀表板與各餐內容。
              </p>
              <p class="mb-0">
                <strong>2. 基本營養資訊</strong>：顯示當日<strong>熱量</strong>總攝取（若有設定 TDEE
                會一併顯示目標與進度條），以及<strong>蛋白質、脂肪、碳水、鈉</strong>等摘要數值（有目標的營養素會顯示是否接近或超標提示）。
              </p>
              <p class="mb-0">
                <strong>3. 餐別分類</strong
                >：頁面依早餐、午餐、晚餐、點心分區；每區有標題與小圖示，方便對照實際進食時段。
              </p>
              <p class="mb-0">
                <strong>4. 餐別內容區</strong
                >：該餐<strong>已有紀錄</strong>時會列出食物名稱、份量與熱量等；<strong>尚無紀錄</strong>時會出現虛線區塊，可<strong>點擊整塊</strong>開啟新增流程（與下方「紀錄」按鈕相同目的）。
              </p>
              <p class="mb-0">
                <strong>5. 新增紀錄按鈕</strong
                >：各餐標題列右側的<strong>「紀錄」</strong>（含加號圖示）按鈕，點擊後會開啟<strong>選擇食物</strong>抽屜，並預設帶入該餐別，供你搜尋食物並加入當日紀錄。
              </p>
            </div>
          </template>
        </GuideMediaFigure>
      </BaseCard>
    </section>

    <section id="diet-analysis" class="space-y-4 sm:space-y-5 scroll-mt-28">
      <h2 class="text-xl sm:text-2xl font-black text-gray-900 dark:text-white text-center">
        營養分析圖表與單筆紀錄調整
      </h2>
      <BaseCard class="p-5 sm:p-7!">
        <p class="text-sm sm:text-base text-gray-600 dark:text-gray-300 leading-relaxed mb-4">
          當日<strong>有任一餐出現熱量</strong>時，會顯示<strong>營養分析</strong>區（可收合）；內含多個<strong>圓餅圖</strong>，並以橫向滑動或箭頭切換。各餐列表可點擊列上的份量進入編輯，或使用編輯／刪除圖示。
        </p>
        <GuideMediaFigure
          image-src="/images/guide/GuideDiet/diet-1.webp"
          alt="飲食紀錄：營養分析圓餅與餐別列表示意"
        >
          <template #caption>
            <p class="mb-2 text-xs text-gray-500 dark:text-gray-400">
              圖表組合依是否設定 TDEE 略有不同；以下說明三種圓餅圖角色與列表操作。
            </p>
            <div class="space-y-2">
              <p class="mb-0">
                <strong>1. 營養分析圓餅圖</strong
                >：通常包含（依資料是否齊備）<strong>熱量與目標對比</strong>（有 TDEE
                時：已攝取／剩餘可吃等）、<strong>各餐熱量分布</strong>（早午晚點佔比）、<strong>三大營養素熱量比例</strong>（蛋白／脂肪／碳水貢獻之熱量占比）。未設定
                TDEE 時可能僅顯示後兩類圖表。
              </p>
              <p class="mb-0">
                <strong>2. 餐別飲食紀錄與份量</strong
                >：對應主畫面各餐列表。點擊列上的<strong>份量區塊</strong>（品牌／份數顯示處）可進入編輯，調整<strong>份數</strong>；按<strong>綠色打勾</strong>確認後即寫回伺服器並更新營養加總。
              </p>
              <p class="mb-0">
                <strong>3. 編輯與刪除</strong
                >：列尾為<strong>編輯、刪除</strong>圖示，邏輯與食物庫列表類似——<strong>桌機寬度</strong>下常為<strong>游標移上該列</strong>才顯示；<strong>窄螢幕</strong>為方便觸控可維持常顯。點<strong>編輯</strong>與點份量區塊相同，皆可調整份數後打勾儲存；<strong>刪除</strong>會移除該筆紀錄。
              </p>
            </div>
          </template>
        </GuideMediaFigure>
      </BaseCard>
    </section>

    <section id="diet-add-drawer" class="space-y-4 sm:space-y-5 scroll-mt-28">
      <h2 class="text-xl sm:text-2xl font-black text-gray-900 dark:text-white text-center">
        新增飲食紀錄（選擇食物抽屜）
      </h2>
      <BaseCard class="p-5 sm:p-7!">
        <p class="text-sm sm:text-base text-gray-600 dark:text-gray-300 leading-relaxed mb-4">
          從任一餐點選<strong>紀錄</strong>或空白區後，會由側邊滑出<strong>類似購物車</strong>的全幅／寬面板：上方搜尋與建立食物，中間為搜尋結果（點擊加入），底部為<strong>已選清單</strong>，確認後一次寫入該餐。
        </p>
        <GuideMediaFigure
          image-src="/images/guide/GuideDiet/diet-shopping-car.webp"
          alt="飲食紀錄：選擇食物與已選清單示意"
        >
          <template #caption>
            <p class="mb-2 text-xs text-gray-500 dark:text-gray-400">
              以下編號對應抽屜內由上而下的操作流程。
            </p>
            <div class="space-y-2">
              <p class="mb-0">
                <strong>1. 搜尋食物</strong
                >：與食物庫類似的<strong>關鍵字搜尋</strong>；開啟抽屜時預設為<strong>智慧</strong>篩選範圍，輸入時略作延遲後自動查詢，減少重複請求。
              </p>
              <p class="mb-0">
                <strong>2. 自定義</strong
                >：右上角按鈕。若在紀錄當下<strong>找不到食物</strong>，可點此開啟與食物庫相同的<strong>新增食物表單</strong>（建立公開食物）；建立成功後會刷新抽屜內列表，再從結果加入紀錄。
              </p>
              <p class="mb-0">
                <strong>3. 搜尋結果列</strong
                >：每一列為一筆食物摘要（名稱、品牌、每份熱量等）。<strong>點擊整列</strong>即加入下方<strong>已選清單</strong>；若該食物已在清單中，再次點擊同一列會<strong
                  >份數 +1</strong
                >（系統會短提示）。
              </p>
              <p class="mb-0">
                <strong>4. 已選清單（購物車）</strong
                >：顯示已選食物與合計熱量；可展開／收合。每列左側<strong>刪除</strong>圖示可將該項從清單移除。
              </p>
              <p class="mb-0">
                <strong>5. 份數</strong
                >：清單內每項可透過<strong>數字調整器</strong>修改份數；亦可如上在搜尋結果<strong>重複點擊同一食物</strong>累加份數。
              </p>
              <p class="mb-0">
                <strong>6. 確認紀錄</strong
                >：檢查餐別與已選內容無誤後，點底部<strong>「確認紀錄」</strong>送出；成功後抽屜關閉並刷新當日主畫面與圖表。
              </p>
            </div>
          </template>
        </GuideMediaFigure>
      </BaseCard>
    </section>
  </div>
</template>
