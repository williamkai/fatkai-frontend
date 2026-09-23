<script setup lang="ts">
import GuideMediaFigure from '../../components/GuideMediaFigure.vue'
</script>

<template>
  <div class="space-y-8 sm:space-y-10 pb-12">
    <BasePageHeader
      title="健身紀錄導覽"
      subtitle="搜尋與檢視訓練紀錄、新增動作與組數、碼表組休與匯入歷史課表"
      icon="/images/workout-log/WorkoutLog.png"
      theme="indigo"
      layout="center"
    />

    <section id="workout-basics" class="space-y-4 sm:space-y-5 scroll-mt-28">
      <h2 class="text-xl sm:text-2xl font-black text-gray-900 dark:text-white text-center">
        基礎頁面：搜尋、呈現方式與新增入口
      </h2>
      <BaseCard class="p-5 sm:p-7!">
        <p class="text-sm sm:text-base text-gray-600 dark:text-gray-300 leading-relaxed mb-4">
          健身紀錄列表頁可依<strong>標題關鍵字</strong>篩選、切換<strong>週／月／自訂</strong>呈現，並透過<strong>日期列</strong>選定訓練日後再新增。以下編號與截圖區塊對應；實際版面以站上為準。
        </p>
        <GuideMediaFigure
          image-src="/images/guide/GuideWorkout/workout.webp"
          alt="健身紀錄：搜尋、呈現方式、日期與新增示意"
        >
          <template #caption>
            <p class="mb-2 text-xs text-gray-500 dark:text-gray-400">
              第一部份：主列表與週相關操作（1～5）。
            </p>
            <div class="space-y-2">
              <p class="mb-0">
                <strong>1. 搜尋框</strong
                >：輸入關鍵字（例如「胸」）後，列表會依<strong>健身紀錄標題</strong>篩選，僅顯示標題相符的紀錄。
              </p>
              <p class="mb-0">
                <strong>2. 呈現方式</strong
                >：可選<strong>週、月、自訂</strong>等檢視。此區與<strong>圖表／統整呈現</strong>仍在持續開發中，介面或圖表內容日後可能調整，本指南將隨功能上線補充。
              </p>
              <p class="mb-0">
                <strong>3. 日期選擇</strong
                >：搭配所選呈現方式（週、月等）使用的<strong>選擇器</strong>，用來對齊要瀏覽的時間範圍。
              </p>
              <p class="mb-0">
                <strong>4. 週列（日期與星期）</strong
                >：顯示一週內各日與星期，可<strong>點選某日</strong>作為目前聚焦的訓練日；通常需<strong>先選定日期再按「新增」</strong>，新紀錄才會落在該日（若與實際流程略有差異，以站上操作為準）。
              </p>
              <p class="mb-0">
                <strong>5. 新增紀錄</strong
                >：<strong>電腦版</strong>可見明確的新增入口。<strong>手機版</strong>以符合小螢幕的排版呈現，常見為<strong>單一主要區塊</strong>：點進後可選<strong>訓練類型／範本</strong>以帶入標題，減少手動輸入。
              </p>
            </div>
          </template>
        </GuideMediaFigure>
      </BaseCard>
    </section>

    <section id="workout-month" class="space-y-4 sm:space-y-5 scroll-mt-28">
      <h2 class="text-xl sm:text-2xl font-black text-gray-900 dark:text-white text-center">
        月視圖與當日紀錄
      </h2>
      <BaseCard class="p-5 sm:p-7!">
        <p class="text-sm sm:text-base text-gray-600 dark:text-gray-300 leading-relaxed mb-4">
          切換至<strong>月</strong>呈現時，可在一覽中看出哪些日子有訓練紀錄，並點選某日檢視當日明細。
        </p>
        <GuideMediaFigure
          image-src="/images/guide/GuideWorkout/workout-1.webp"
          alt="健身紀錄：月曆與當日紀錄列表示意"
        >
          <template #caption>
            <p class="mb-2 text-xs text-gray-500 dark:text-gray-400">第二部份：月視圖（1～2）。</p>
            <div class="space-y-2">
              <p class="mb-0">
                <strong>1. 整月曆圖</strong
                >：<strong>有紀錄的日期</strong>會以標示（例如藍點）呈現。點選某日後，系統載入該日相關內容。
              </p>
              <p class="mb-0">
                <strong>2. 紀錄資料區</strong
                >：在月曆下方（或關聯區域）顯示<strong>該日</strong>的健身紀錄列表或摘要，供檢視或再進入編輯。
              </p>
            </div>
          </template>
        </GuideMediaFigure>
      </BaseCard>
    </section>

    <section id="workout-add-summary" class="space-y-4 sm:space-y-5 scroll-mt-28">
      <h2 class="text-xl sm:text-2xl font-black text-gray-900 dark:text-white text-center">
        新增紀錄後：運動時間、完成與補登
      </h2>
      <BaseCard class="p-5 sm:p-7!">
        <p class="text-sm sm:text-base text-gray-600 dark:text-gray-300 leading-relaxed mb-4">
          開始一筆新訓練後，畫面上會顯示<strong>進行中時間</strong>與<strong>完成</strong>操作；若當下未完整紀錄，可透過<strong>補登或調整</strong>改以類編輯方式填寫日期與時間。
        </p>
        <GuideMediaFigure
          image-src="/images/guide/GuideWorkout/workout-add.webp"
          alt="健身紀錄：進行中時間、完成與補登示意"
        >
          <template #caption>
            <p class="mb-2 text-xs text-gray-500 dark:text-gray-400">
              第三部份：新增流程頂部（1～3）。
            </p>
            <div class="space-y-2">
              <p class="mb-0">
                <strong>1. 運動時間</strong
                >：顯示本次訓練已進行之時間（或計時相關資訊），方便掌握訓練長度。
              </p>
              <p class="mb-0">
                <strong>2. 完成按鈕</strong
                >：訓練結束並確認內容後，使用此按鈕完成本次紀錄流程（實際文案以站上為準）。
              </p>
              <p class="mb-0">
                <strong>3. 補登或調整</strong
                >：若先前未即時紀錄，可由此進入<strong>類編輯介面</strong>，但以<strong>新增一筆紀錄</strong>的情境填寫，以便設定<strong>日期、時間</strong>等欄位，完成補登。
              </p>
            </div>
          </template>
        </GuideMediaFigure>
      </BaseCard>
    </section>

    <section id="workout-exercise-picker" class="space-y-4 sm:space-y-5 scroll-mt-28">
      <h2 class="text-xl sm:text-2xl font-black text-gray-900 dark:text-white text-center">
        新增訓練動作（選單）
      </h2>
      <BaseCard class="p-5 sm:p-7!">
        <p class="text-sm sm:text-base text-gray-600 dark:text-gray-300 leading-relaxed mb-4">
          在紀錄中<strong>新增動作</strong>時，介面概念接近飲食紀錄的<strong>選擇食物</strong>：可搜尋、依分類篩選，或自行建立庫內尚無的動作。
        </p>
        <GuideMediaFigure
          image-src="/images/guide/GuideWorkout/workout-add-1.webp"
          alt="健身紀錄：新增訓練動作選單示意"
        >
          <template #caption>
            <p class="mb-2 text-xs text-gray-500 dark:text-gray-400">
              第四部份：選動作選單（1～4）。
            </p>
            <div class="space-y-2">
              <p class="mb-0">
                <strong>1. 自定義</strong
                >：訓練當下若<strong>找不到</strong>對應動作，可由此新增自訂動作（與動作庫建立流程連動，實際以站上為準）。
              </p>
              <p class="mb-0"><strong>2. 搜尋訓練動作</strong>：以關鍵字搜尋動作庫中的項目。</p>
              <p class="mb-0">
                <strong>3. 分類捷徑</strong
                >：點選<strong>類別</strong>可快速縮小列表，方便挑選該類動作。
              </p>
              <p class="mb-0">
                <strong>4. 動作清單</strong
                >：列出符合條件的動作；<strong>點擊一列</strong>即將該動作加入本次訓練紀錄。
              </p>
            </div>
          </template>
        </GuideMediaFigure>
      </BaseCard>
    </section>

    <section id="workout-set-timer" class="space-y-4 sm:space-y-5 scroll-mt-28">
      <h2 class="text-xl sm:text-2xl font-black text-gray-900 dark:text-white text-center">
        動作內碼表與組休計時
      </h2>
      <BaseCard class="p-5 sm:p-7!">
        <p class="text-sm sm:text-base text-gray-600 dark:text-gray-300 leading-relaxed mb-4">
          承接上一節<strong>新增動作</strong>後，畫面上會列出該動作，並可為每一組設定<strong>重量、次數、RPE（自覺用力程度）</strong>與組休等；以下編號<strong>1～5</strong>專指<strong>碼表／組休計時</strong>區塊。計時結束後，手機在支援環境下可能以<strong>震動</strong>提醒。
        </p>
        <GuideMediaFigure
          image-src="/images/guide/GuideWorkout/workout-add-2.webp"
          alt="健身紀錄：碼表與組休計時示意"
        >
          <template #caption>
            <p class="mb-2 text-xs text-gray-500 dark:text-gray-400">
              第五部份：單一動作內操作（1～5）。
            </p>
            <div class="space-y-2">
              <p class="mb-0">
                <strong>1. 碼表</strong
                >：點擊後可<strong>展開</strong>下方計時區塊，開始組休倒數或計時。
              </p>
              <p class="mb-0">
                <strong>2. 下方計時區</strong>：展開後顯示的計時介面，用於組與組之間休息。
              </p>
              <p class="mb-0"><strong>3. 碼表／剩餘時間</strong>：顯示目前計時讀數或倒數時間。</p>
              <p class="mb-0">
                <strong>4. 調整時間</strong>：可<strong>延長 30 秒</strong>或<strong
                  >減少 10 秒</strong
                >（依按鈕標示），依個人恢復速度微調。
              </p>
              <p class="mb-0">
                <strong>5. 關閉</strong
                >：關閉計時面板。時間到時，<strong>手機</strong>在支援的裝置與瀏覽器上可能以<strong>震動</strong>提示，再請手動關閉或確認。
              </p>
              <p class="mb-0"><strong>補充</strong>：上方可以調整預設組休時間</p>
            </div>
          </template>
        </GuideMediaFigure>
      </BaseCard>
    </section>

    <section id="workout-import" class="space-y-4 sm:space-y-5 scroll-mt-28">
      <h2 class="text-xl sm:text-2xl font-black text-gray-900 dark:text-white text-center">
        匯入過去健身紀錄
      </h2>
      <BaseCard class="p-5 sm:p-7!">
        <p class="text-sm sm:text-base text-gray-600 dark:text-gray-300 leading-relaxed mb-4">
          若常重複相似課表，不必每次都從「新增動作」逐一加入。可使用<strong>匯入紀錄</strong>從歷史訓練帶入動作與組數等資訊。
        </p>
        <GuideMediaFigure
          image-src="/images/guide/GuideWorkout/workout-add-3.webp"
          alt="健身紀錄：匯入過去訓練示意"
        >
          <template #caption>
            <p class="mb-2 text-xs text-gray-500 dark:text-gray-400">
              第六部份：匯入過去紀錄（1～3）。
            </p>
            <div class="space-y-2">
              <p class="mb-0">
                <strong>1. 匯入紀錄入口</strong
                >：在<strong>新增動作</strong>旁可找到<strong>匯入紀錄</strong>（或類似文案），點擊後<strong>展開</strong>列表或面板。
              </p>
              <p class="mb-0">
                <strong>2. 搜尋</strong>：在展開區內以關鍵字搜尋過去的健身紀錄，縮小列表。
              </p>
              <p class="mb-0">
                <strong>3. 選擇歷史紀錄</strong
                >：<strong>點選某一筆</strong>後，系統會將該次訓練的動作與組數等資訊<strong>自動載入</strong>到目前正在編輯的紀錄，省去重複一個一個新增動作。
              </p>
            </div>
          </template>
        </GuideMediaFigure>
      </BaseCard>
    </section>

    <section id="workout-edit-mode" class="space-y-4 sm:space-y-5 scroll-mt-28">
      <h2 class="text-xl sm:text-2xl font-black text-gray-900 dark:text-white text-center">
        編輯模式：完整表單與單組調整
      </h2>
      <BaseCard class="p-5 sm:p-7!">
        <p class="text-sm sm:text-base text-gray-600 dark:text-gray-300 leading-relaxed mb-4">
          <strong>編輯</strong
          >既有紀錄時，畫面與新增時大致相同，但可修正標題、日期時間、各組數值，或刪除動作／單組。<strong>新增模式</strong>下，開始時間常與當下操作同步紀錄；若需事後調整日期與時段，請使用<strong>補登</strong>或進入編輯。
        </p>
        <GuideMediaFigure
          image-src="/images/guide/GuideWorkout/workout-updata.webp"
          alt="健身紀錄：編輯整筆訓練與各組示意"
        >
          <template #caption>
            <p class="mb-2 text-xs text-gray-500 dark:text-gray-400">
              第七部份：編輯／詳情頁（1～12）。檔名為專案既有
              <code class="text-xs bg-gray-100 dark:bg-zinc-800 px-1 rounded"
                >workout-updata.png</code
              >
              。
            </p>
            <div class="space-y-2">
              <p class="mb-0">
                <strong>1. 完成／更新</strong
                >：新增時為<strong>完成</strong>；編輯既有紀錄時為<strong>更新</strong>（文案以站上為準），用於儲存整筆變更。
              </p>
              <p class="mb-0">
                <strong>2. 標題</strong
                >：可自行輸入；亦可點選下方<strong>預設標題</strong>或範本，快速帶入常用名稱。
              </p>
              <p class="mb-0">
                <strong>3. 預設組休時間</strong
                >：設定每次組間休息的預設長度（每人恢復節奏不同，可在此統一調整）。
              </p>
              <p class="mb-0">
                <strong>4. 日期</strong
                >：<strong>編輯／補登</strong>時可透過選擇器調整訓練所屬日期（純新增且當下開始時，通常以當日為主）。
              </p>
              <p class="mb-0"><strong>5. 開始時間</strong>：編輯時可選擇或調整訓練開始時間。</p>
              <p class="mb-0"><strong>6. 結束時間</strong>：編輯時可選擇或調整訓練結束時間。</p>
              <p class="mb-0">
                <strong>7. 註記／筆記</strong>：自由文字，記錄心得、提醒或課表備註。
              </p>
              <p class="mb-0">
                <strong>8. 刪除整個動作</strong
                >：某動作本次不執行時，可刪除<strong>整個動作區塊</strong>（含其下各組）。
              </p>
              <p class="mb-0">
                <strong>9. 單組資訊</strong
                >：每一組可填<strong>重量、次數、RPE、組休</strong>等；列尾可<strong>刪除該組</strong>。
              </p>
              <p class="mb-0"><strong>10. 新增一組</strong>：在同一動作下再增加一組。</p>
              <p class="mb-0"><strong>11. 匯入紀錄</strong>：與前述相同，可從歷史紀錄帶入內容。</p>
              <p class="mb-0"><strong>12. 新增動作</strong>：再從動作庫或搜尋加入一個訓練動作。</p>
            </div>
          </template>
        </GuideMediaFigure>
      </BaseCard>
    </section>
  </div>
</template>
