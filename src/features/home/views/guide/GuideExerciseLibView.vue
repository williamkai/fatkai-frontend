<script setup lang="ts">
import GuideMediaFigure from '../../components/GuideMediaFigure.vue'
</script>

<template>
  <div class="space-y-8 sm:space-y-10 pb-12">
    <BasePageHeader
      title="動作庫導覽"
      subtitle="搜尋與擴充公開資料；私人項目由「使用過公開」自動產生"
      icon="/images/library/ExerciseLib.png"
      theme="orange"
      layout="center"
    />

    <section id="exercise-lib-start" class="space-y-4 sm:space-y-5 scroll-mt-28">
      <h2 class="text-xl sm:text-2xl font-black text-gray-900 dark:text-white text-center">
        開始導覽
      </h2>
      <BaseCard class="p-5 sm:p-7!">
        <p class="text-sm sm:text-base text-gray-600 dark:text-gray-300 leading-relaxed mb-2">
          動作庫以<strong>公開</strong>為主：<strong>手動新增動作只會建立公開資料</strong>（不提供一般流程下「直接新增一筆私人」），方便擴充共用動作庫、減少重複條目。
          當你在<strong>健身紀錄</strong>等流程中<strong>使用過某筆公開動作</strong>，系統才會為你建立對應的<strong>私人分支</strong>，之後篩選模式才能幫你<strong>去重</strong>（用過就只顯示你的私人版）。三種模式另外決定公開來源要顯示到什麼範圍。
        </p>
        <ul
          class="list-disc list-inside text-sm sm:text-base text-gray-600 dark:text-gray-300 space-y-2 mb-4"
        >
          <li><strong>智慧</strong>：用過的公開會收斂成只顯示你的私人版；沒用過的公開仍會列出。</li>
          <li><strong>我的</strong>：在智慧邏輯之上，公開只保留「自己建立的」，其餘公開不列出。</li>
          <li><strong>全部</strong>：所有公開與你的私人並陳，不做「用過就只留私人」的去重。</li>
          <li>
            可依<strong>排序</strong>、<strong>部位快捷列</strong>與<strong>卡片／列表</strong>瀏覽；找不到時可<strong>新增公開動作</strong>補上資料。
          </li>
        </ul>
        <GuideMediaFigure
          image-src="/images/guide/GuideExerciseLib/ExerciseLib.webp"
          alt="動作庫列表與搜尋介面示意"
        >
          <template #caption>
            <p class="mb-2 text-xs text-gray-500 dark:text-gray-400">
              以下編號與示意圖標註對應；實際文案或版面以站上版本為準。
            </p>
            <div class="space-y-2">
              <p class="mb-0">
                <strong>1. 搜尋區</strong
                >：輸入關鍵字觸發查詢（行為與站上一致，含適度延遲避免過度請求）。按 Enter
                或放大鏡可立即重新整理。工具列<strong>下方</strong>另有<strong>部位快捷鈕</strong>（全部、胸、背、腿…），點擊會將關鍵字設為該部位並搜尋，方便快速縮小範圍。
              </p>
              <p class="mb-0">
                <strong>2. 篩選模式（智慧／我的／全部）</strong
                >：點搜尋框旁按鈕循環切換（可將游標暫留按鈕上查看簡短說明）。背景概念與食物庫相同：庫裡以<strong>公開</strong>為主；<strong>手動「新增動作」只會寫入公開</strong>。
                <strong>私人</strong
                >是在你<strong>使用過</strong>某筆公開動作（例如從健身紀錄帶入並使用）之後，由系統建立的個人分支，用於去重與保留你的調整；目的為<strong>擴充共用庫</strong>並<strong>避免重複公開複本</strong>。
              </p>
              <p class="mb-0">
                <strong>智慧</strong
                >：若同一動作已因「使用過」而有了你的私人版，列表<strong>不再並列該筆公開</strong>，只保留私人分支；尚未使用過的公開仍會顯示。
              </p>
              <p class="mb-0">
                <strong>我的</strong
                >：沿用上述邏輯，且<strong>非你建立的公開</strong>不列出；畫面上的公開僅為你建立的公開。
              </p>
              <p class="mb-0">
                <strong>全部</strong
                >：不做去重與公開範圍縮限，符合關鍵字之<strong>所有公開</strong>與<strong>你的全部私人</strong>並陳。切換模式時，搜尋框提示會一併更新。
              </p>
              <p class="mb-0">
                <strong>3. 排序</strong
                >：可選「最近更新」「名稱」「部位」；旁邊箭頭切換遞增／遞減，變更後重新載入列表。
              </p>
              <p class="mb-0">
                <strong>4. 呈現方式</strong
                >：<strong>卡片</strong>或<strong>列表</strong>僅改版面，不影響搜尋條件。
              </p>
              <p class="mb-0">
                <strong>5.分類快捷鈕</strong>：全部、胸、背、腿、肩、手、核心、有氧。
              </p>
              <p class="mb-0"><strong>6. 動作卡片／列</strong>：顯示部位、名稱、器材類型等摘要。</p>
              <p class="mb-0">
                <strong>7. 編輯、刪除</strong
                >：桌機常見為游標移上才顯示；窄螢幕為利於觸控可改為常駐（依實際版面為準）。
              </p>
              <p class="mb-0">
                <strong>8. 私人動作</strong
                >：非公開項目會以明顯標示區隔（多數由「曾使用公開」產生）；僅本人可編輯。
              </p>

              <p class="mb-0">
                <strong>9. 新增動作</strong
                >：右下角按鈕開啟表單，<strong>只建立公開動作</strong>；私人須透過<strong>使用公開</strong>由系統建立。
              </p>
            </div>
          </template>
        </GuideMediaFigure>
      </BaseCard>
    </section>

    <section id="exercise-lib-add" class="space-y-4 sm:space-y-5 scroll-mt-28">
      <h2 class="text-xl sm:text-2xl font-black text-gray-900 dark:text-white text-center">
        新增動作資料
      </h2>
      <BaseCard class="p-5 sm:p-7!">
        <p class="text-sm sm:text-base text-gray-600 dark:text-gray-300 leading-relaxed mb-2">
          表單<strong>僅能新增公開動作</strong>；儲存後進入共用庫。<strong>私人</strong>須在紀錄中使用公開動作後才由系統建立，無法在此直接新增私人。
        </p>
        <p class="text-sm sm:text-base text-gray-600 dark:text-gray-300 leading-relaxed mb-2">
          為減少重複，建立時可能依<strong>名稱、訓練部位</strong>等欄位與既有公開動作比對（實際規則、錯誤提示以後端／後續規範為準）。若與既有筆過於相似，應改為<strong>維護既有資料</strong>或在名稱／描述加上<strong>可讀區隔</strong>（例如同動作不同握距、不同器械版本）。
        </p>
        <p class="text-sm sm:text-base text-gray-600 dark:text-gray-300 leading-relaxed mb-4">
          <strong>器材類型</strong
          >為選填，可從預設選項挑選或自行輸入關鍵字建立；<strong>筆記與描述</strong>建議補上動作要點，方便日後自己與他人理解。
        </p>
        <GuideMediaFigure
          image-src="/images/guide/GuideExerciseLib/ExerciseLib-add.webp"
          alt="新增動作表單示意"
        >
          <template #caption>
            <p class="mb-2 text-xs text-gray-500 dark:text-gray-400">
              以下對應表單區塊；欄位旁有
              <strong>*</strong> 表示目前表單驗證為必填（以實際畫面為準）。
            </p>
            <div class="space-y-2">
              <p class="mb-0">
                <strong>1. 動作名稱</strong
                >：必填。請填寫能與他筆區分的名稱；若僅差在細節，建議寫進名稱或描述以免與共用庫既有項目混淆。
              </p>
              <p class="mb-0">
                <strong>2. 訓練部位、器材類型</strong
                >：同一列兩欄。<strong>訓練部位</strong>為必填，請從下拉選單選擇。<strong>器材類型</strong>選填，請從下拉選單選擇。
              </p>
              <p class="mb-0">
                <strong>3. 筆記與描述</strong
                >：選填多行文字；可寫姿勢、幅度、安全提醒等，利於之後編輯與健身紀錄引用時回顧。
              </p>
              <p class="mb-0 text-xs text-gray-500 dark:text-gray-400">
                編輯模式會帶入既有資料。建立／去重與錯誤提示之完整規則將依產品後續規範更新。
              </p>
            </div>
          </template>
        </GuideMediaFigure>
      </BaseCard>
    </section>
  </div>
</template>
