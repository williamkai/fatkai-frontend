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
      icon="📘"
      theme="indigo"
      layout="left"
    />

    <el-alert type="warning" show-icon :closable="false">
      <template #title>
        <span class="text-base sm:text-lg font-bold">系統使用規範與權限聲明</span>
      </template>
      <div class="text-sm sm:text-base leading-relaxed text-gray-700 dark:text-gray-200 mt-2">
        <p class="mb-2">
          本專案採<strong>模組化權限管理</strong>。為確保伺服器資源分配公平與系統穩定性，請遵守以下原則：
        </p>
        <ul class="list-disc list-inside space-y-1 ml-1">
          <li>嚴禁對 API 進行惡意請求（如暴力破解、未授權爬蟲或自動化攻擊）。</li>
          <li>儲存內容須符合法律法規，禁止任何形式的版權侵犯或惡意破壞行為。</li>
          <li>
            若偵測到異常請求影響系統運行，站方將保留<strong>限制、暫停或收回</strong>模組權限之權利，以維護基礎設施穩定。
          </li>
        </ul>
      </div>
    </el-alert>

    <section id="registration" class="space-y-4 sm:space-y-5 scroll-mt-28">
      <h2 class="text-xl sm:text-2xl font-black text-gray-900 dark:text-white">註冊與信箱驗證</h2>
      <BaseCard class="p-5 sm:p-7!">
        <p class="text-sm sm:text-base text-gray-600 dark:text-gray-300 leading-relaxed mb-4">
          要登入前，信箱得先<strong>驗證</strong>——請用收得到信的地址，垃圾郵件匣也掃一下，它們有時很愛躲。
        </p>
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
      <h2 class="text-xl sm:text-2xl font-black text-gray-900 dark:text-white">
        申請模組（模組廣場）
      </h2>
      <BaseCard class="p-5 sm:p-7!">
        <p class="text-sm sm:text-base text-gray-600 dark:text-gray-300 leading-relaxed mb-6">
          登入後至模組廣場點選需要的功能；審核通過後，頂部選單才會長出對應入口。
        </p>

        <div
          class="mb-6 p-4 sm:p-5 rounded-xl bg-indigo-50/80 dark:bg-indigo-900/20 border border-indigo-100 dark:border-indigo-800/50"
        >
          <h4
            class="text-sm sm:text-base font-bold text-indigo-800 dark:text-indigo-300 mb-2 flex items-center gap-2"
          >
            💡 申請前強烈建議：先補全基本資料
          </h4>
          <p class="text-sm text-indigo-700 dark:text-indigo-400/90 leading-relaxed">
            請先至「帳戶設定 >
            基本資料」填妥<strong>性別、生日與營養素比例</strong>。「身體數據模組」依賴這些數值計算
            TDEE，若空白將無法正常產出數據。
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
