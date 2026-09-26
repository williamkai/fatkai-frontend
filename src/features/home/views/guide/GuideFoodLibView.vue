<script setup lang="ts">
import GuideMediaFigure from '../../components/GuideMediaFigure.vue'
</script>

<template>
  <div class="space-y-8 sm:space-y-10 pb-12">
    <BasePageHeader
      title="食物庫導覽"
      subtitle="搜尋與擴充公開資料；私人項目由「使用過公開」自動產生"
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
          食物庫以<strong>公開</strong>為主：<strong>手動新增食物只會建立公開資料</strong>（不提供一般流程下「直接新增一筆私人」），方便大家一起擴充共用庫、減少人人複製的重複條目。
          當你在紀錄／使用流程中<strong>使用過某筆公開來源</strong>，系統才會為你建立對應的<strong>私人分支</strong>，之後篩選模式才能幫你<strong>去重</strong>（用過就只顯示你的私人版）。三種模式另外決定公開來源要顯示到什麼範圍。
        </p>
        <ul
          class="list-disc list-inside text-sm sm:text-base text-gray-600 dark:text-gray-300 space-y-2 mb-4"
        >
          <li><strong>智慧</strong>：用過的公開會收斂成只顯示你的私人版；沒用過的公開仍會列出。</li>
          <li><strong>我的</strong>：在智慧邏輯之上，公開只保留「自己建立的」，其餘公開不列出。</li>
          <li><strong>全部</strong>：所有公開與你的私人並陳，不做「用過就只留私人」的去重。</li>
          <li>
            可依<strong>排序</strong>與<strong>卡片／列表</strong>調整瀏覽；找不到時可<strong>新增公開食物</strong>補上資料。
          </li>
        </ul>
        <GuideMediaFigure
          image-src="/images/guide/GuideFoodLib/FoodLib.webp"
          alt="食物庫列表與搜尋介面示意"
        >
          <template #caption>
            <p class="mb-2 text-xs text-gray-500 dark:text-gray-400">
              以下編號與示意圖標註對應；實際文案或版面以站上版本為準。
            </p>
            <div class="space-y-2">
              <p class="mb-0">
                <strong>1. 搜尋區</strong
                >：輸入關鍵字即會觸發查詢（輸入時略作延遲，避免每打一字就打一次伺服器）。按 Enter
                或工具列上的搜尋也可立即重新整理結果。
              </p>
              <p class="mb-0">
                <strong>2. 篩選模式（智慧／我的／全部）</strong
                >：點搜尋框旁按鈕循環切換。背景概念：庫裡以<strong>公開</strong>為主；<strong>手動「新增食物」只會寫入公開</strong>，不提供一般路徑讓你憑空建立一筆私人。
                <strong>私人</strong
                >是在你<strong>使用過</strong>某筆公開來源（例如從飲食紀錄帶入並使用）之後，由系統為你建立的個人分支，用來保留你調整過的內容並與共用庫<strong>去重</strong>。這樣設計是為了<strong>擴充公開資料庫</strong>、同時<strong>避免大量重複的公開複本</strong>。
              </p>
              <p class="mb-0">
                <strong>智慧</strong
                >：查詢結果會<strong>整理重複</strong>——若同一食物已因「使用過」而有了你的私人版，列表<strong>不再並列出那筆公開</strong>，只保留你的私人分支；尚未使用過的公開則仍會顯示。也就是「用過的只顯示私人、沒用過的才看見公開」。
              </p>
              <p class="mb-0">
                <strong>我的</strong
                >：沿用與智慧相同的「用過→只顯示私人分支」邏輯，但會<strong>拿掉非你建立的公開</strong>；因此畫面上的公開只會是你自己建立的公開，其餘系統公開不列入。
              </p>
              <p class="mb-0">
                <strong>全部</strong
                >：不做上述去重與公開範圍縮限，<strong>符合關鍵字的所有公開</strong>與<strong>你的全部私人</strong>都會列出（兩者並陳、不因已使用而隱藏公開筆）。切換模式時，搜尋框提示文字會一併更新。
              </p>
              <p class="mb-0">
                <strong>3. 排序</strong
                >：下拉選單可選「最近更新」「熱量」「蛋白質」；右側箭頭按鈕切換遞增／遞減，變更後會重新載入列表。
              </p>
              <p class="mb-0">
                <strong>4. 呈現方式</strong
                >：切換<strong>卡片</strong>或<strong>列表</strong>，僅改版面不影響搜尋條件。
              </p>
              <p class="mb-0">
                <strong>5. 食物資料列／卡片</strong
                >：顯示名稱、主要營養數值、標籤，以及依權限顯示的操作按鈕。
              </p>
              <p class="mb-0">
                <strong>6. 私人食物</strong
                >：鎖頭圖示表示為<strong>私人分支</strong>（多數情況下由「曾使用公開」產生，而非手動新增私人）；僅帳號本人可見與編輯。
              </p>
              <p class="mb-0">
                <strong>7. 編輯、刪除</strong
                >：桌機寬度常見為游標移上卡片才顯示；窄螢幕為方便觸控，按鈕改為常駐顯示（實際樣式依裝置寬度而定）。
              </p>
              <p class="mb-0">
                <strong>8. 新增食物</strong
                >：開啟表單<strong>只會建立公開食物</strong>；儲存後依篩選條件出現在列表（例如「我的」可看到自己建立的公開）。私人須透過實際<strong>使用公開</strong>由系統建立，無法在此表單直接勾選新增。
              </p>
            </div>
          </template>
        </GuideMediaFigure>
      </BaseCard>
    </section>

    <section id="food-lib-add" class="space-y-4 sm:space-y-5 scroll-mt-28">
      <h2 class="text-xl sm:text-2xl font-black text-gray-900 dark:text-white text-center">
        新增食物資料
      </h2>
      <BaseCard class="p-5 sm:p-7!">
        <p class="text-sm sm:text-base text-gray-600 dark:text-gray-300 leading-relaxed mb-2">
          表單<strong>僅能新增公開食物</strong>；儲存後進入共用庫。<strong>私人</strong>須在紀錄中使用公開來源後才由系統建立，無法在此直接新增私人。
        </p>
        <p class="text-sm sm:text-base text-gray-600 dark:text-gray-300 leading-relaxed mb-2">
          為減少重複公開資料，建立時會以<strong>名稱＋品牌</strong>做比對：若與既有公開筆重疊，代表庫裡可能已有相同條目，應改為<strong>維護既有資料</strong>或依團隊規範處理（實際提示文案、阻擋或引導流程以後端／後續規範為準）。
        </p>
        <p class="text-sm sm:text-base text-gray-600 dark:text-gray-300 leading-relaxed mb-4">
          同一品牌、同名但<strong>包裝容量不同</strong>時，請勿只靠「純名稱」硬區分；建議在<strong>名稱</strong>加上可讀區隔，例如「品名（容量）」或包裝／規格說明，讓搜尋與去重規則能對應到<strong>真正不同</strong>的一筆食物。
        </p>
        <GuideMediaFigure
          image-src="/images/guide/GuideFoodLib/food-add.webp"
          alt="新增食物表單示意"
        >
          <template #caption>
            <p class="mb-2 text-xs text-gray-500 dark:text-gray-400">
              以下四區對應表單區塊；欄位旁有
              <strong>*</strong> 表示目前表單驗證為必填（以實際畫面為準）。
            </p>
            <div class="space-y-2">
              <p class="mb-0">
                <strong>1. 食物名稱、品牌、描述</strong
                >：<strong>名稱</strong>為必填，請填寫可與他筆區分的品項名稱。<strong>品牌</strong>與<strong>描述</strong>為選填；描述可補充口味、部位、料理方式等，方便自己與他人日後辨識。
              </p>
              <p class="mb-0">
                <strong>2. 份量（Serving Size）</strong
                >：<strong>數量</strong>與<strong>單位</strong>為必填，兩者合起來代表<strong>「一份」</strong>的定義（例如
                100、g）。<strong>包裝含份數</strong>表示這份食物資料對應的<strong>整包／整份商品共有幾個「一份」</strong>，請盡量依包裝標示填寫，不同廠牌規格差異大，以<strong>好理解、可對照包裝</strong>為原則。
              </p>
              <p class="mb-0">
                <strong>3. 基本營養素（Macros，每一份）</strong
                >：<strong>熱量</strong>為必填；<strong>蛋白質、脂肪、碳水</strong>建議依營養標示或可信來源填寫（可為
                0），單位與表單標籤一致（每一份的數值）。
              </p>
              <p class="mb-0">
                <strong>4. 詳細資訊（可展開）</strong
                >：點「展開詳細資訊」後可填<strong>糖、膳食纖維、鈉、飽和脂肪、反式脂肪</strong>等；未展開時可依基本營養先儲存，有需要再補齊。
              </p>
              <p class="mb-0 text-xs text-gray-500 dark:text-gray-400">
                編輯模式會帶入既有資料；若曾填過詳細欄位，再次開啟時可能自動展開該區。建立／去重與錯誤提示之完整規則將依產品後續規範更新。
              </p>
            </div>
          </template>
        </GuideMediaFigure>
      </BaseCard>
    </section>
  </div>
</template>
