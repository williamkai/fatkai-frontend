<script setup lang="ts">
import { useSiteGuideModuleCta } from '../../composables/useSiteGuide'

const authStore = useAuthStore()
const { profileModulesHref } = useSiteGuideModuleCta()
</script>

<template>
  <div class="space-y-8 sm:space-y-10 pb-12">
    <PageHeader
      title="新手上路與規範"
      subtitle="註冊、開通模組，以及你該知道的基礎權限聲明"
      icon="/images/guide/guide.png"
      theme="indigo"
      layout="center"
    />
    <section id="rules" class="space-y-4 sm:space-y-5 scroll-mt-28">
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
          登入後至模組廣場點選需要的功能；審核通過後，頂部選單才會長出對應入口。
        </p>

        <div
          class="mb-6 p-4 sm:p-5 rounded-xl bg-indigo-50/80 dark:bg-indigo-900/20 border border-indigo-100 dark:border-indigo-800/50 text-center"
        >
          <h4
            class="text-sm sm:text-base font-bold text-indigo-800 dark:text-indigo-300 mb-2 flex items-center gap-2 justify-center"
          >
            💡 申請前強烈建議：先補全基本資料
          </h4>
          <p class="text-sm text-indigo-700 dark:text-indigo-400/90 leading-relaxed">
            請先至「帳戶設定 > 基本資料」
          </p>
          <p class="text-sm text-indigo-700 dark:text-indigo-400/90 leading-relaxed">
            填妥<strong>性別、生日與營養素比例</strong>。
          </p>
          <p class="text-sm text-indigo-700 dark:text-indigo-400/90 leading-relaxed">
            「身體數據模組」依賴這些數值計算 TDEE，若空白將無法正常產出數據。
          </p>
        </div>

        <ol
          class="list-decimal list-inside space-y-4 text-sm sm:text-base text-gray-600 dark:text-gray-300 leading-relaxed"
        >
          <li>請先完成註冊驗證並登入。</li>
          <li>
            前往
            <RouterLink
              :to="authStore.user ? profileModulesHref : '/login'"
              class="text-indigo-600 dark:text-indigo-400 font-bold hover:underline"
              >帳戶設定</RouterLink
            >，切換至<strong>「模組廣場」</strong>。
          </li>
          <li>點擊「申請開通」等待系統審核。</li>
        </ol>
      </BaseCard>
    </section>
  </div>
</template>
