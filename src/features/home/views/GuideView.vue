<script setup lang="ts">
import { MODULE_NAME_MAP } from '@/core/constants'
import { useSiteGuideModuleCta } from '../composables/useSiteGuide'
import {
  GUIDE_MODULES,
  GUIDE_MODULE_CATEGORY_LABEL,
  type GuideModuleCategory,
  type GuideModuleEntry,
} from '../data/guideModules'

const authStore = useAuthStore()
const { getModuleCta, profileModulesHref } = useSiteGuideModuleCta()

const CATEGORY_ORDER: GuideModuleCategory[] = ['records', 'libraries', 'other']

const modulesByCategory = computed(() => {
  const map: Record<GuideModuleCategory, GuideModuleEntry[]> = {
    records: [],
    libraries: [],
    other: [],
  }
  for (const m of GUIDE_MODULES) {
    map[m.category] = [...map[m.category], m]
  }
  return map
})

function statusTagFor(
  item: GuideModuleEntry,
): { label: string; type: 'success' | 'info' | 'warning' } | null {
  if (!item.routePath) return { label: '規劃中', type: 'warning' }
  if (!authStore.user) return null
  if (authStore.isAdmin || authStore.hasModule(item.code)) {
    return { label: '已開通', type: 'success' }
  }
  return { label: '尚未開通', type: 'info' }
}

function ctaFor(item: GuideModuleEntry) {
  return getModuleCta(item.code, item.routePath)
}

/** 依登入／權限預先組好每張卡片的標籤與 CTA，避免 template 重複呼叫 */
const guideSections = computed(() => {
  return CATEGORY_ORDER.map((cat) => ({
    category: cat,
    title: GUIDE_MODULE_CATEGORY_LABEL[cat],
    rows: modulesByCategory.value[cat].map((item) => ({
      item,
      statusTag: statusTagFor(item),
      cta: ctaFor(item),
    })),
  }))
})
</script>

<template>
  <div class="max-w-4xl xl:max-w-5xl mx-auto space-y-8 sm:space-y-10 pb-20 px-3 sm:px-4 xl:px-6">
    <PageHeader
      title="功能指南"
      subtitle="註冊、開模組、各功能怎麼用——還有站規（建議真的看一眼）"
      icon="📘"
      theme="indigo"
      layout="center"
    />

    <el-alert type="warning" show-icon :closable="false">
      <template #title>
        <span class="text-base sm:text-lg font-bold">先講好，大家才好相處</span>
      </template>
      <p class="text-sm sm:text-base leading-relaxed text-gray-700 dark:text-gray-200">
        這裡是<strong>模組制</strong>：請別對 API
        當沙包打（爬蟲、暴力嘗試、自動化轟炸之類）。內容也請合法、別侵權、別惡搞。若影響系統或其他人，站方得<strong>暫停或收回</strong>模組權限；嚴重時不另行通知，這不是恐嚇，是伺服器真的會累。
      </p>
    </el-alert>
    <br />

    <BaseCard class="p-5 sm:p-7!">
      <h2
        id="quick"
        class="text-base sm:text-lg md:text-xl font-bold text-gray-900 dark:text-white mb-3 sm:mb-4"
      >
        本頁導覽
      </h2>
      <ul
        class="text-sm sm:text-base text-gray-600 dark:text-gray-300 space-y-2 list-disc list-inside leading-relaxed"
      >
        <li>
          <a
            href="#registration"
            class="text-indigo-600 dark:text-indigo-400 font-bold hover:underline"
            >註冊與信箱驗證</a
          >
        </li>
        <li>
          <a href="#account" class="text-indigo-600 dark:text-indigo-400 font-bold hover:underline"
            >申請模組（模組廣場）</a
          >
        </li>
        <li>
          <a href="#modules" class="text-indigo-600 dark:text-indigo-400 font-bold hover:underline"
            >各模組說明</a
          >
        </li>
        <li>
          <a
            href="#footer-links"
            class="text-indigo-600 dark:text-indigo-400 font-bold hover:underline"
            >相關連結</a
          >
        </li>
      </ul>
    </BaseCard>

    <section id="registration" class="space-y-4 sm:space-y-5 scroll-mt-28">
      <h2
        class="text-xl sm:text-2xl md:text-3xl font-black text-gray-900 dark:text-white text-center px-2"
      >
        註冊與信箱驗證
      </h2>
      <BaseCard class="p-5 sm:p-7!">
        <p
          class="text-sm sm:text-base md:text-lg text-gray-600 dark:text-gray-300 leading-relaxed mb-4"
        >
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
            >
            ，填寫資料並送出。
          </li>
          <li>到您填寫的<strong>信箱</strong>收取系統寄出之驗證信。</li>
          <li>
            點擊信內連結，瀏覽器會開啟本站驗證頁面（網址為
            <code class="text-xs bg-gray-100 dark:bg-zinc-800 px-1 rounded">/verify</code>
            並帶入驗證參數）；畫面顯示<strong>驗證成功</strong>即完成。
          </li>
          <li>
            驗證完成後，請至
            <RouterLink
              to="/login"
              class="text-indigo-600 dark:text-indigo-400 font-bold hover:underline"
              >登入頁面</RouterLink
            >
            使用帳號密碼登入。
          </li>
        </ol>
        <el-alert class="mt-4!" type="info" :closable="false" show-icon title="信不見了？">
          <p class="text-sm sm:text-base">
            可至
            <RouterLink
              to="/resend-verification"
              class="text-indigo-600 dark:text-indigo-400 font-bold hover:underline"
              >重發驗證信</RouterLink
            >
            依指示重送；若信箱填錯，請重新註冊正確信箱。
          </p>
        </el-alert>
      </BaseCard>
    </section>

    <section id="account" class="space-y-4 sm:space-y-5 scroll-mt-28">
      <h2
        class="text-xl sm:text-2xl md:text-3xl font-black text-gray-900 dark:text-white text-center px-2"
      >
        申請模組（模組廣場）
      </h2>
      <BaseCard class="p-5 sm:p-7!">
        <p
          class="text-sm sm:text-base md:text-lg text-gray-600 dark:text-gray-300 leading-relaxed mb-6"
        >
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
          <li>請先完成<strong>註冊與信箱驗證</strong>並成功登入。</li>
          <li>
            前往
            <RouterLink
              :to="authStore.user ? profileModulesHref : '/login'"
              class="text-indigo-600 dark:text-indigo-400 font-bold hover:underline"
              >帳戶設定</RouterLink
            >
            ，切換至<strong>「模組廣場」</strong>。
          </li>
          <li>
            建議依需求<strong>打包申請</strong>：
            <ul
              class="list-disc list-inside ml-6 sm:ml-7 mt-3 space-y-2 text-sm text-gray-500 dark:text-gray-400"
            >
              <li><strong>飲食套餐：</strong>食物資料庫 ＋ 飲食紀錄（高度連動）</li>
              <li><strong>健身套餐：</strong>動作資料庫 ＋ 健身紀錄（高度連動）</li>
              <li><strong>身體數據：</strong>記錄體重、體脂與計算 TDEE</li>
              <li class="text-gray-400 dark:text-gray-500">
                <strong>筆記模組：</strong>施工中，敬請期待
              </li>
            </ul>
          </li>
        </ol>

        <div class="mt-8 pt-5 border-t border-gray-100 dark:border-zinc-800">
          <h4 class="text-sm font-bold text-gray-900 dark:text-white mb-3">⚠️ 申請與使用須知</h4>
          <ul
            class="space-y-3 text-sm text-gray-500 dark:text-gray-400 leading-relaxed list-disc list-inside"
          >
            <li>
              <strong class="text-gray-700 dark:text-gray-300">共用資源規範：</strong
              >食物與動作資料庫為全站共用，請維持資料整潔。若有惡意破壞或亂建資料之行為，站方將收回模組權限。
            </li>
            <li>
              <strong class="text-gray-700 dark:text-gray-300">硬體限制：</strong
              >本站運行於個人自建之老舊伺服器，資源有限。若遇申請被拒，通常是為保護伺服器效能，詳情請見
              <RouterLink to="/about" class="text-indigo-600 dark:text-indigo-400 hover:underline"
                >關於本站</RouterLink
              >。
            </li>
          </ul>
        </div>
      </BaseCard>
    </section>

    <section id="modules" class="space-y-6 sm:space-y-8 scroll-mt-28">
      <h2
        class="text-xl sm:text-2xl md:text-3xl font-black text-gray-900 dark:text-white text-center px-2"
      >
        各模組說明
      </h2>
      <p
        class="text-center text-sm sm:text-base md:text-lg text-gray-500 dark:text-gray-400 max-w-2xl xl:max-w-3xl mx-auto leading-relaxed px-2"
      >
        下面用文字快速掃過；真要操作請進功能頁。日後若加截圖教學，會塞在這一段附近，不影響你現在開始用。
      </p>

      <div v-for="section in guideSections" :key="section.category" class="space-y-4 sm:space-y-5">
        <h3
          class="text-base sm:text-lg md:text-xl font-bold text-gray-800 dark:text-gray-200 border-b border-gray-200 dark:border-zinc-700 pb-2 text-center"
        >
          {{ section.title }}
        </h3>
        <div class="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-5">
          <BaseCard
            v-for="{ item, statusTag, cta } in section.rows"
            :id="`module-${item.code}`"
            :key="item.code"
            hoverable
            class="h-full flex flex-col p-5 sm:p-6! gap-3 scroll-mt-28"
          >
            <div class="flex items-start justify-between gap-2">
              <h4 class="text-sm sm:text-base font-bold text-gray-900 dark:text-white leading-snug">
                {{ MODULE_NAME_MAP[item.code] }}
              </h4>
              <el-tag v-if="statusTag" size="small" :type="statusTag.type">
                {{ statusTag.label }}
              </el-tag>
            </div>
            <p class="text-sm sm:text-base text-gray-600 dark:text-gray-400 leading-relaxed">
              {{ item.summary }}
            </p>
            <ul
              class="text-xs sm:text-sm text-gray-500 dark:text-gray-500 space-y-1 list-disc list-inside flex-1 leading-relaxed"
            >
              <li v-for="(line, idx) in item.bullets" :key="idx">{{ line }}</li>
            </ul>
            <div class="pt-2 border-t border-gray-100 dark:border-zinc-700 flex justify-end">
              <template v-if="cta.kind === 'planned'">
                <span class="text-sm sm:text-base font-bold text-gray-400">{{ cta.label }}</span>
              </template>
              <RouterLink
                v-else
                :to="cta.href"
                class="text-sm sm:text-base font-bold text-indigo-600 dark:text-indigo-400 hover:underline"
              >
                {{ cta.label }} →
              </RouterLink>
            </div>
          </BaseCard>
        </div>
      </div>
    </section>

    <BaseCard id="footer-links" class="p-5 sm:p-7! scroll-mt-28">
      <h2 class="text-base sm:text-lg md:text-xl font-bold text-gray-900 dark:text-white mb-4">
        相關連結
      </h2>
      <div class="flex flex-wrap gap-4 text-sm sm:text-base">
        <RouterLink to="/" class="text-indigo-600 dark:text-indigo-400 font-bold hover:underline"
          >返回首頁</RouterLink
        >
        <RouterLink
          to="/about"
          class="text-indigo-600 dark:text-indigo-400 font-bold hover:underline"
          >關於專案</RouterLink
        >
        <RouterLink
          :to="authStore.user ? profileModulesHref : '/login'"
          class="text-indigo-600 dark:text-indigo-400 font-bold hover:underline"
        >
          {{ authStore.user ? '帳戶設定（模組廣場）' : '登入' }}
        </RouterLink>
      </div>
    </BaseCard>
  </div>
</template>
