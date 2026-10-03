<script setup lang="ts">
import GuideMediaFigure from '../../components/GuideMediaFigure.vue'
import { useSiteGuideModuleCta } from '../../composables/useSiteGuide'

const authStore = useAuthStore()
const { profileModulesHref } = useSiteGuideModuleCta()
</script>

<template>
  <div class="space-y-8 sm:space-y-10 pb-12">
    <BasePageHeader
      title="新手上路與規範"
      subtitle="註冊、開通模組，以及你該知道的基礎權限聲明"
      icon="/images/guide/guide.png"
      theme="indigo"
      layout="center"
    />
    <section id="rules" class="space-y-4 sm:space-y-5 scroll-mt-28">
      <!-- 與導覽目錄捲動偵測對齊：須為可被 main h2 選取到的標題 -->
      <h2 class="text-xl sm:text-2xl font-black text-gray-900 dark:text-white text-center">
        系統使用規範
      </h2>
      <el-alert type="warning" show-icon :closable="false">
        <template #title>
          <span class="text-base sm:text-lg font-bold w-full text-center block">
            使用規範與聲明
          </span>
        </template>
        <div class="text-sm sm:text-base leading-relaxed text-gray-700 dark:text-gray-200 mt-2">
          <p class="mb-2 font-bold text-indigo-700 dark:text-indigo-400">
            為確保資源分配公平與系統穩定，請使用者共同遵守以下原則：
          </p>
          <ul class="list-disc list-inside space-y-2 ml-1">
            <li>
              <strong>惡意請求限制</strong>：嚴禁對 API
              進行暴力破解、未授權爬蟲或任何形式的自動化攻擊。
            </li>
            <li>
              <strong>內容合法合規</strong
              >：儲存資料須符合法律規範，禁止版權侵犯或惡意破壞系統資料。
            </li>
            <li><strong>模組專屬規範</strong>：使用各項功能時，請同步遵循該模組之特定使用說明。</li>
            <li>
              <strong>權限動態調整</strong
              >：若偵測到異常行為影響基礎設施，站方保留<strong>限制或收回</strong>權限之權利。
            </li>
          </ul>
        </div>
      </el-alert>
    </section>

    <!-- 各模組遵守事項（操作教學見各篇指南） -->
    <section id="guide-module-database" class="space-y-4 sm:space-y-5 scroll-mt-28">
      <h2 class="text-xl sm:text-2xl font-black text-gray-900 dark:text-white text-center">
        資料庫類：食物／動作資料庫
      </h2>
      <BaseCard
        class="border border-indigo-100/90 bg-gradient-to-b from-indigo-50/90 to-white p-5 sm:p-6! dark:border-indigo-900/45 dark:from-indigo-950/30 dark:to-zinc-900/85"
      >
        <div
          class="space-y-4 text-sm leading-relaxed text-gray-700 sm:text-base dark:text-gray-200"
        >
          <p>
            <strong>食物資料庫</strong
            >與<strong>動作資料庫</strong>為<strong>站方與使用者共同維護的公開參考資料</strong>，供查詢、補完營養或訓練資訊。
          </p>
          <p>
            站方會持續統一並公告<strong>資料庫類模組的使用規範</strong>，請務必配合，以維持品質與公平。
          </p>
          <ul
            class="list-inside list-disc space-y-2 pl-0.5 marker:text-indigo-500 dark:marker:text-indigo-400"
          >
            <li>
              公開資料可能由他人<strong>依規定更新或修正</strong>，並非建立後即永久僅屬單一使用者之私人資產。
            </li>
            <li>
              若有<strong>惡意竄改、洗版、破壞資料或其他重大違規</strong>，站方得依情節<strong>限制或中止相關功能</strong>。
            </li>
            <li>
              與<strong>飲食紀錄、健身紀錄</strong>連動時，寫入紀錄的內容為<strong>您帳戶下的分支／副本</strong>，不等於直接等同公開庫上之同一筆實體。
            </li>
            <li>
              需<strong>客製化名稱、份量、營養或備註</strong>者，請於<strong>私人食物／私人動作</strong>維護，勿在公開條目堆疊個人化內容而影響他人。
            </li>
          </ul>
        </div>
      </BaseCard>
    </section>

    <section id="guide-module-records" class="space-y-4 sm:space-y-5 scroll-mt-28">
      <h2 class="text-xl sm:text-2xl font-black text-gray-900 dark:text-white text-center">
        紀錄類：飲食／健身／體態紀錄
      </h2>
      <BaseCard
        class="border border-indigo-100/90 bg-gradient-to-b from-indigo-50/90 to-white p-5 sm:p-6! dark:border-indigo-900/45 dark:from-indigo-950/30 dark:to-zinc-900/85"
      >
        <div
          class="space-y-4 text-sm leading-relaxed text-gray-700 sm:text-base dark:text-gray-200"
        >
          <p>
            與食物／動作資料庫連動時，寫入您日記或紀錄檔之資料，原則為<strong>與公開庫關聯之分支／副本</strong>，利於個人調整並維持公開庫可共用、可維護。
          </p>
          <ul
            class="list-inside list-disc space-y-2 pl-0.5 marker:text-indigo-500 dark:marker:text-indigo-400"
          >
            <li>
              紀錄內項目通常<strong>非</strong>「即等於公開庫該筆」；長期個人化請在<strong>私人食物／私人動作</strong>處理。
            </li>
            <li>
              請遵守站方對模組與 API 之公告；惡意或濫用行為可能導致<strong>功能受限</strong>。
            </li>
            <li>資料庫類規範更新時，與紀錄功能一併適用者，以<strong>最新說明</strong>為準。</li>
          </ul>
        </div>
      </BaseCard>
    </section>

    <section id="guide-module-other" class="space-y-4 sm:space-y-5 scroll-mt-28">
      <h2 class="text-xl sm:text-2xl font-black text-gray-900 dark:text-white text-center">
        其他工具
      </h2>
      <BaseCard
        class="border border-indigo-200/90 bg-gradient-to-b from-indigo-50/90 to-white p-5 sm:p-6! dark:border-indigo-900/45 dark:from-indigo-950/25 dark:to-zinc-900/85"
      >
        <div
          class="space-y-3 text-sm leading-relaxed text-gray-700 sm:text-base dark:text-gray-200"
        >
          <p class="m-0">
            <strong>筆記</strong
            >與<strong>檔案</strong>模組已開放申請：於模組廣場開通後即可使用。撰寫筆記需開通<strong>筆記（NOTE）</strong>；若要在內文<strong>貼圖／上傳圖片</strong>，另需開通<strong>檔案（FILES）</strong>。
          </p>
          <p class="m-0 text-gray-600 dark:text-gray-400">
            詳細操作見側欄「筆記功能導覽」「檔案模組說明」；獨立檔案管理介面可能仍以筆記貼圖為主使用情境，以站上實際入口為準。
          </p>
          <ul class="m-0 list-disc space-y-2 pl-5">
            <li>
              <strong>財務</strong
              >：管理帳戶、收支、轉帳與儲蓄目標；一般瀏覽器需開通財務模組，也可在已安裝的 PWA
              使用本機模式。
            </li>
            <li>
              <strong>聊天室</strong>：登入後可參與聊天室、傳送訊息；建立聊天室另需開通聊天室模組。
            </li>
            <li>
              <strong>約會邀請</strong
              >：開通模組後建立邀請、安排日期與地點；受邀者可透過分享連結填寫回覆。
            </li>
            <li>
              <strong>圖片轉換</strong
              >：開通模組後上傳圖片、選擇風格並查看轉換結果；此功能需要網路連線。
            </li>
          </ul>
          <p class="m-0 text-gray-600 dark:text-gray-400">
            各工具的最新說明優先顯示站方導覽文章；沒有文章時可先參考本段，實際可用功能以模組廣場與站上入口為準。
          </p>
        </div>
      </BaseCard>
    </section>

    <div
      class="rounded-xl border border-indigo-200/80 bg-indigo-50/60 p-4 text-center text-sm text-indigo-900 dark:border-indigo-800/60 dark:bg-indigo-950/35 dark:text-indigo-100 sm:p-5 sm:text-base"
    >
      <p class="m-0 font-bold text-indigo-800 dark:text-indigo-200">操作教學在哪裡？</p>
      <p class="mt-2 mb-0 leading-relaxed">
        食物庫、動作庫、飲食紀錄等<strong>畫面與使用指南</strong>，請從側欄或右下目錄按鈕->「指南總攬」進入<strong
          >各篇指南</strong
        >
      </p>
    </div>

    <section id="registration" class="space-y-4 sm:space-y-5 scroll-mt-28">
      <h2 class="text-xl sm:text-2xl font-black text-gray-900 dark:text-white text-center">
        註冊與信箱驗證
      </h2>
      <BaseCard class="p-5 sm:p-7!">
        <ol
          class="list-decimal list-inside space-y-3 text-sm sm:text-base text-gray-600 dark:text-gray-300 leading-relaxed"
        >
          <li>
            前往
            <RouterLink
              to="/register"
              class="text-indigo-600 dark:text-indigo-400 font-bold hover:underline"
              >註冊頁面</RouterLink
            >，填寫資料並送出。
          </li>
          <li>到您填寫的<strong>信箱</strong>收取系統寄出之驗證信。</li>
          <li>點擊信內連結，瀏覽器會開啟本站驗證頁面；畫面顯示<strong>驗證成功</strong>即完成。</li>
          <li>
            驗證完成後，請至
            <RouterLink
              to="/login"
              class="text-indigo-600 dark:text-indigo-400 font-bold hover:underline"
              >登入頁面</RouterLink
            >
            登入。
          </li>
        </ol>
      </BaseCard>
    </section>

    <section id="account" class="space-y-4 sm:space-y-5 scroll-mt-28">
      <h2 class="text-xl sm:text-2xl font-black text-gray-900 dark:text-white text-center">
        申請模組
      </h2>
      <BaseCard class="p-5 sm:p-7!">
        <p class="text-sm sm:text-base text-gray-600 dark:text-gray-300 leading-relaxed mb-6">
          登入後請先完善<strong>帳戶基本資料</strong>，再到<strong>模組廣場</strong>申請需要的功能；審核通過後，頂部選單才會出現對應入口。以下截圖與編號協助對照畫面。
        </p>

        <div
          class="mb-6 p-4 sm:p-5 rounded-xl bg-indigo-50/80 dark:bg-indigo-900/20 border border-indigo-100 dark:border-indigo-800/50 text-center"
        >
          <h4
            class="text-sm sm:text-base font-bold text-indigo-800 dark:text-indigo-300 mb-2 flex items-center gap-2 justify-center"
          >
            💡 申請前強烈建議：先補全基本資料
          </h4>
          <p class="text-sm text-indigo-700 dark:text-indigo-400/90 leading-relaxed m-0">
            性別、生日等欄位會影響體態紀錄與 TDEE 計算；若空白，相關功能可能無法正常顯示數值。
          </p>
        </div>

        <h3
          id="account-profile"
          class="text-base sm:text-lg font-bold text-gray-900 dark:text-white text-center mb-3 scroll-mt-28"
        >
          帳戶設定：基本資料
        </h3>
        <p class="text-sm sm:text-base text-gray-600 dark:text-gray-300 leading-relaxed mb-4">
          建議<strong>優先填寫基本資料區塊</strong>，之後使用<strong>體態紀錄</strong>、營養與熱量相關推算時才有依據。以下編號與截圖對應；實際欄位以站上為準。
        </p>
        <GuideMediaFigure
          image-src="/images/guide/profile.webp"
          alt="帳戶設定：基本資料與模組廣場切換示意"
        >
          <template #caption>
            <p class="mb-2 text-xs text-gray-500 dark:text-gray-400">帳戶設定畫面（1～3）。</p>
            <div class="space-y-2">
              <p class="mb-0">
                <strong>1.</strong
                ><strong>基本資料</strong
                >（或同義按鈕）：點擊後顯示<strong>個人資料填寫區</strong>，與下方區塊連動。
              </p>
              <p class="mb-0">
                <strong>2.</strong
                ><strong>模組廣場</strong
                >（或同義按鈕）：點擊後<strong>切換顯示</strong>為可申請模組之列表（見下方第二張圖），與基本資料為同一頁內的檢視切換。
              </p>
              <p class="mb-0">
                <strong>3.</strong
                ><strong>基本資料填寫區</strong
                >：請盡量填妥<strong>性別、生日、身高</strong>等計算所需欄位；若有<strong>營養素比例</strong>或<strong>飲食策略</strong>相關設定，可一併確認。
              </p>
            </div>
          </template>
        </GuideMediaFigure>

        <div
          class="mt-6 space-y-3 text-sm sm:text-base text-gray-600 dark:text-gray-300 leading-relaxed"
        >
          <p class="m-0">
            <strong>使用目的</strong
            >類欄位若出現，現階段可視為<strong>選填</strong>：產品尚未完整設計對應流程，不影響先完成基本資料。
          </p>
          <p class="m-0">
            當系統已能依您的資料<strong>計算 TDEE</strong>
            後，介面可能會再引導<strong>更細的目標</strong>（例如減重、增肌或維持），並據此建議<strong>額外熱量與營養素調整</strong>；實際步驟以站上為準。
          </p>
          <p class="m-0">
            若頁面提供<strong>飲食策略</strong>，通常可<strong>自行設定營養素比例</strong>（蛋白／脂肪／碳水等），與飲食紀錄、目標熱量搭配使用。
          </p>
        </div>

        <h3
          id="account-modules"
          class="text-base sm:text-lg font-bold text-gray-900 dark:text-white text-center mb-3 mt-10 scroll-mt-28"
        >
          模組廣場：申請開通
        </h3>
        <p class="text-sm sm:text-base text-gray-600 dark:text-gray-300 leading-relaxed mb-4">
          於帳戶設定中切換至<strong>模組廣場</strong>後，會列出可申請的模組；請對需要的項目點<strong>申請</strong>（或同義按鈕），<strong>審核通過</strong>後即可使用該功能。
        </p>
        <GuideMediaFigure image-src="/images/guide/profile-1.webp" alt="模組廣場：申請模組示意">
          <template #caption>
            <p class="mb-2 text-xs text-gray-500 dark:text-gray-400">
              模組列表：請對欲使用之模組點擊申請，通過後即可使用。
            </p>
            <p class="mb-0">
              各模組卡片上會有<strong>申請／開通</strong>等操作；狀態顯示（待審核、已開通等）以站上為準。通過後，主選單或首頁會出現對應入口。
            </p>
          </template>
        </GuideMediaFigure>

        <ol
          class="list-decimal list-inside space-y-4 text-sm sm:text-base text-gray-600 dark:text-gray-300 leading-relaxed mt-8 pt-6 border-t border-gray-200 dark:border-zinc-700"
        >
          <li>請先完成註冊驗證並登入。</li>
          <li>
            前往
            <RouterLink
              :to="authStore.user ? profileModulesHref : '/login'"
              class="text-indigo-600 dark:text-indigo-400 font-bold hover:underline"
              >帳戶設定</RouterLink
            >：建議先於<strong>基本資料</strong>填妥必要欄位，再切換至<strong>「模組廣場」</strong>。
          </li>
          <li>對欲使用之模組點擊<strong>申請開通</strong>，等待系統審核通過。</li>
        </ol>
      </BaseCard>
    </section>
  </div>
</template>
