<script setup lang="ts">
import { MODULE_NAME_MAP } from '@/core/constants'
import { SystemModuleCode } from '@/core/types'
import {
  GUIDE_MODULES,
  GUIDE_MODULE_CATEGORY_LABEL,
  GUIDE_MODULE_ICONS,
  type GuideModuleCategory,
} from '../data/guideModules'

const authStore = useAuthStore()

const CATEGORY_ORDER: GuideModuleCategory[] = ['records', 'libraries', 'other']

/** 首頁模組分區（與功能指南分類一致） */
const moduleSections = computed(() =>
  CATEGORY_ORDER.map((cat) => ({
    category: cat,
    title: GUIDE_MODULE_CATEGORY_LABEL[cat],
    items: GUIDE_MODULES.filter((m) => m.category === cat).map((m) => ({
      code: m.code,
      icon: GUIDE_MODULE_ICONS[m.code],
      title: MODULE_NAME_MAP[m.code],
      summary: m.summary,
      guideHash: `module-${m.code}`,
    })),
  })),
)

const hasFoodLib = computed(() => authStore.hasModule(SystemModuleCode.FOOD_LIB))
const hasExerciseLib = computed(() => authStore.hasModule(SystemModuleCode.EXERCISE_LIB))

const showApplyModuleCta = computed(
  () => !!authStore.user && !authStore.isAdmin && !hasFoodLib.value && !hasExerciseLib.value,
)

/** 已登入但可再申請其他模組時，底部加強提示 */
const showMemberExploreHint = computed(
  () => !!authStore.user && !showApplyModuleCta.value && !authStore.isAdmin,
)
</script>

<template>
  <div class="pb-24 px-3 sm:px-4 xl:px-6">
    <!-- Hero：第一印象與主要行動 -->
    <section
      class="text-center py-12 sm:py-16 md:py-20 xl:py-24 relative max-w-5xl 2xl:max-w-6xl mx-auto"
    >
      <div
        class="absolute inset-0 -z-10 rounded-3xl bg-linear-to-b from-indigo-50/80 via-transparent to-transparent dark:from-indigo-950/40 dark:via-transparent"
        aria-hidden="true"
      />
      <div
        class="inline-block px-4 py-1.5 mb-6 sm:mb-8 text-xs sm:text-sm font-bold tracking-wide text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-900/35 rounded-full border border-indigo-100/80 dark:border-indigo-800/50"
      >
        Beta v0.3.0 · 手工打磨中（有 bug 請溫柔通報）
      </div>
      <h1
        class="text-4xl sm:text-5xl md:text-6xl xl:text-7xl font-black tracking-tight mb-5 sm:mb-6 text-gray-900 dark:text-white leading-[1.1]"
      >
        簡單紀錄日常<br class="hidden sm:block" /><span
          class="text-transparent bg-clip-text bg-linear-to-r from-indigo-600 to-blue-500"
          >用數據看見改變</span
        >
      </h1>
      <p
        class="text-base sm:text-lg md:text-xl xl:text-2xl text-gray-600 dark:text-gray-300 max-w-2xl xl:max-w-3xl mx-auto leading-relaxed mb-4 sm:mb-5 px-1"
      >
        <strong class="font-bold text-gray-800 dark:text-gray-100">Kai Studio</strong>
        <br />是為你量身打造的輕量小工具：<br />飲食、健身、體態...
      </p>
      <p
        class="text-sm sm:text-base md:text-lg text-gray-500 dark:text-gray-400 max-w-2xl xl:max-w-3xl mx-auto mb-9 sm:mb-10 md:mb-12 leading-relaxed px-1"
      >
        功能採<strong class="text-gray-700 dark:text-gray-200">模組化隨選：</strong><br />
        註冊登入後，至
        <strong class="text-gray-700 dark:text-gray-200">模組廣場</strong>
        申請所需功能。<br />由站長阿凱「手工」審核開通<br />（主要是怕伺服器炸掉，請見諒）
      </p>

      <div class="flex flex-wrap justify-center gap-3 sm:gap-4">
        <template v-if="authStore.user">
          <RouterLink
            v-if="hasFoodLib"
            to="/food-library"
            class="px-7 sm:px-9 py-3 sm:py-3.5 text-sm sm:text-base xl:text-lg bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold shadow-lg shadow-indigo-500/30 transition-all hover:-translate-y-0.5"
          >
            食物庫
          </RouterLink>
          <RouterLink
            v-if="hasExerciseLib"
            to="/exercise-library"
            class="px-7 sm:px-9 py-3 sm:py-3.5 text-sm sm:text-base xl:text-lg bg-white hover:bg-gray-50 text-gray-700 border border-gray-200 rounded-xl font-bold shadow-sm transition-all hover:-translate-y-0.5 dark:bg-zinc-800 dark:text-gray-200 dark:border-zinc-700 dark:hover:bg-zinc-700"
          >
            動作庫
          </RouterLink>
          <RouterLink
            v-if="showApplyModuleCta"
            to="/user/profile?tab=modules"
            class="px-7 sm:px-9 py-3 sm:py-3.5 text-sm sm:text-base xl:text-lg bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold shadow-lg shadow-indigo-500/30 transition-all hover:-translate-y-0.5"
          >
            去模組廣場點菜
          </RouterLink>
        </template>

        <template v-else>
          <RouterLink
            to="/register"
            class="flex justify-center items-center w-full sm:w-52 py-3 sm:py-3.5 text-sm sm:text-base xl:text-lg bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold shadow-lg shadow-indigo-500/30 transition-all hover:-translate-y-0.5"
          >
            辦個帳號
          </RouterLink>
          <RouterLink
            to="/login"
            class="flex justify-center items-center w-full sm:w-52 py-3 sm:py-3.5 text-sm sm:text-base xl:text-lg bg-gray-900 hover:bg-black text-white rounded-xl font-bold shadow-lg transition-all hover:-translate-y-0.5 dark:bg-white dark:text-gray-900 dark:hover:bg-gray-100"
          >
            我回來了（登入）
          </RouterLink>
        </template>

        <RouterLink
          :to="{ name: 'Guide' }"
          class="flex justify-center items-center w-full sm:w-52 py-3 sm:py-3.5 text-sm sm:text-base xl:text-lg border border-gray-300 dark:border-zinc-600 text-gray-800 dark:text-gray-100 rounded-xl font-bold hover:bg-gray-50 dark:hover:bg-zinc-800 transition-all hover:-translate-y-0.5"
        >
          使用說明（認真版）
        </RouterLink>
      </div>

      <a
        href="#join-steps"
        class="mt-12 sm:mt-16 xl:mt-20 inline-flex flex-col items-center gap-1 text-sm sm:text-base xl:text-lg font-bold text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300 transition-colors"
      >
        <span>往下看三步驟</span>
        <span class="text-xl sm:text-2xl motion-safe:animate-bounce" aria-hidden="true">↓</span>
      </a>
    </section>

    <!-- 三步驟加入（與指南註冊／模組流程對齊） -->
    <section
      id="join-steps"
      class="scroll-mt-28 space-y-6 sm:space-y-8 max-w-5xl xl:max-w-6xl mx-auto"
    >
      <div class="text-center space-y-2 sm:space-y-3">
        <h2
          class="text-xl sm:text-2xl md:text-3xl xl:text-4xl font-black text-gray-900 dark:text-white px-2"
        >
          新手三件事
        </h2>
      </div>
      <div class="grid grid-cols-1 md:grid-cols-3 gap-4 md:gap-5">
        <BaseCard
          class="p-6 sm:p-7! flex flex-col h-full border border-indigo-100/80 dark:border-indigo-900/30 bg-white/80 dark:bg-zinc-900/40"
        >
          <span
            class="inline-flex h-8 w-8 items-center justify-center rounded-full bg-indigo-100 text-sm font-black text-indigo-700 dark:bg-indigo-900/50 dark:text-indigo-300 mb-3"
            >1</span
          >
          <h3 class="text-base sm:text-lg font-bold text-gray-900 dark:text-white mb-2">
            註冊＋收信
          </h3>
          <p class="text-sm sm:text-base text-gray-600 dark:text-gray-400 flex-1 leading-relaxed">
            填完資料去信箱點一下，證明你不是機器人（或至少是很會收信的機器人）。
          </p>
          <div class="mt-4 flex flex-wrap gap-2">
            <RouterLink
              v-if="!authStore.user"
              to="/register"
              class="text-sm sm:text-base font-bold text-indigo-600 dark:text-indigo-400 hover:underline"
              >去註冊 →</RouterLink
            >
            <span v-else class="text-sm font-medium text-emerald-600 dark:text-emerald-400"
              >已完成註冊</span
            >
            <RouterLink
              :to="{ name: 'Guide', hash: '#registration' }"
              class="text-sm sm:text-base font-bold text-gray-500 hover:text-indigo-600 dark:hover:text-indigo-400"
              >收不到信？看這 →</RouterLink
            >
          </div>
        </BaseCard>

        <BaseCard
          class="p-6 sm:p-7! flex flex-col h-full border border-indigo-100/80 dark:border-indigo-900/30 bg-white/80 dark:bg-zinc-900/40"
        >
          <span
            class="inline-flex h-8 w-8 items-center justify-center rounded-full bg-indigo-100 text-sm font-black text-indigo-700 dark:bg-indigo-900/50 dark:text-indigo-300 mb-3"
            >2</span
          >
          <h3 class="text-base sm:text-lg font-bold text-gray-900 dark:text-white mb-2">登入</h3>
          <p class="text-sm sm:text-base text-gray-600 dark:text-gray-400 flex-1 leading-relaxed">
            驗證過的帳號才能進來；這是基本禮貌，也是防呆。
          </p>
          <div class="mt-4">
            <RouterLink
              v-if="!authStore.user"
              to="/login"
              class="text-sm sm:text-base font-bold text-indigo-600 dark:text-indigo-400 hover:underline"
              >登入 →</RouterLink
            >
            <RouterLink
              v-else
              to="/user/profile"
              class="text-sm sm:text-base font-bold text-indigo-600 dark:text-indigo-400 hover:underline"
              >帳戶設定 →</RouterLink
            >
          </div>
        </BaseCard>

        <BaseCard
          class="p-6 sm:p-7! flex flex-col h-full border border-indigo-100/80 dark:border-indigo-900/30 bg-white/80 dark:bg-zinc-900/40"
        >
          <span
            class="inline-flex h-8 w-8 items-center justify-center rounded-full bg-indigo-100 text-sm font-black text-indigo-700 dark:bg-indigo-900/50 dark:text-indigo-300 mb-3"
            >3</span
          >
          <h3 class="text-base sm:text-lg font-bold text-gray-900 dark:text-white mb-2">
            模組廣場點菜
          </h3>
          <p class="text-sm sm:text-base text-gray-600 dark:text-gray-400 flex-1 leading-relaxed">
            想開哪些功能自己勾；站方審核通過後，上面選單才會長出來。
          </p>
          <div class="mt-4 flex flex-wrap gap-2">
            <RouterLink
              :to="authStore.user ? '/user/profile?tab=modules' : '/login'"
              class="text-sm sm:text-base font-bold text-indigo-600 dark:text-indigo-400 hover:underline"
              >{{ authStore.user ? '開模組廣場 →' : '先登入 →' }}</RouterLink
            >
            <RouterLink
              :to="{ name: 'Guide', hash: '#account' }"
              class="text-sm sm:text-base font-bold text-gray-500 hover:text-indigo-600 dark:hover:text-indigo-400"
              >規則說明 →</RouterLink
            >
          </div>
        </BaseCard>
      </div>
    </section>

    <!-- 模組分區展示 -->
    <section
      id="module-overview"
      class="scroll-mt-28 mt-16 sm:mt-20 xl:mt-24 space-y-8 sm:space-y-10 max-w-6xl xl:max-w-7xl mx-auto"
    >
      <div class="text-center space-y-2 sm:space-y-3 px-2">
        <h2
          class="text-xl sm:text-2xl md:text-3xl xl:text-4xl font-black text-gray-900 dark:text-white"
        >
          功能長什麼樣（懶人索引）
        </h2>
        <p
          class="text-sm sm:text-base md:text-lg text-gray-500 dark:text-gray-400 max-w-2xl xl:max-w-3xl mx-auto leading-relaxed"
        >
          先分類瞄一眼；細節與權限請交給
          <RouterLink
            :to="{ name: 'Guide' }"
            class="text-indigo-600 dark:text-indigo-400 font-bold hover:underline"
            >功能指南</RouterLink
          >，它比較有耐心。
        </p>
      </div>

      <div
        class="rounded-3xl border border-gray-200/80 dark:border-zinc-700/80 bg-gray-50/90 dark:bg-zinc-800/50 px-4 sm:px-6 py-8 sm:py-10 md:px-10 md:py-12 xl:px-12 space-y-10 sm:space-y-12"
      >
        <div v-for="block in moduleSections" :key="block.category" class="space-y-5">
          <div
            class="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2 border-b border-gray-200 dark:border-zinc-700 pb-3"
          >
            <h3 class="text-base sm:text-lg md:text-xl font-black text-gray-900 dark:text-white">
              {{ block.title }}
            </h3>
            <RouterLink
              :to="{ name: 'Guide', hash: '#modules' }"
              class="text-xs sm:text-sm font-bold text-indigo-600 dark:text-indigo-400 hover:underline shrink-0"
              >指南裡的同段說明 →</RouterLink
            >
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
            <BaseCard
              v-for="row in block.items"
              :key="row.code"
              hoverable
              class="h-full flex flex-col p-5 sm:p-6! gap-3 bg-white dark:bg-zinc-900/80"
            >
              <div class="flex items-start gap-3">
                <span class="text-2xl sm:text-3xl shrink-0" aria-hidden="true">{{ row.icon }}</span>
                <div class="min-w-0">
                  <h4
                    class="text-sm sm:text-base font-bold text-gray-900 dark:text-white leading-snug"
                  >
                    {{ row.title }}
                  </h4>
                  <p
                    class="text-xs sm:text-sm text-gray-600 dark:text-gray-400 mt-1.5 leading-relaxed line-clamp-3"
                  >
                    {{ row.summary }}
                  </p>
                </div>
              </div>
              <div class="mt-auto pt-2 flex justify-end">
                <RouterLink
                  :to="{ name: 'Guide', hash: `#${row.guideHash}` }"
                  class="text-xs sm:text-sm font-bold text-indigo-600 dark:text-indigo-400 hover:underline"
                >
                  看指南怎麼講 →
                </RouterLink>
              </div>
            </BaseCard>
          </div>
        </div>
      </div>
    </section>

    <!-- 訪客：底部加入號召 -->
    <section
      v-if="!authStore.user"
      class="mt-16 sm:mt-20 xl:mt-24 max-w-3xl xl:max-w-4xl mx-auto px-1"
    >
      <div
        class="rounded-2xl p-8 sm:p-10 md:p-12 text-center bg-linear-to-br from-indigo-600 to-blue-700 dark:from-indigo-800 dark:to-blue-900 text-white shadow-xl shadow-indigo-900/20"
      >
        <h3 class="text-xl sm:text-2xl md:text-3xl font-black mb-3 sm:mb-4">
          還在滑？帳號不會自己註冊好
        </h3>
        <p
          class="text-sm sm:text-base md:text-lg text-indigo-100 mb-6 sm:mb-8 max-w-lg mx-auto leading-relaxed"
        >
          三分鐘辦一下，收個信、登入，<br />再去模組廣場勾你要的。<br />心裡有問號就先戳功能指南。
        </p>
        <div class="flex flex-wrap justify-center gap-3 sm:gap-4">
          <RouterLink
            to="/register"
            class="px-8 sm:px-10 py-3 sm:py-3.5 text-sm sm:text-base bg-white text-indigo-700 rounded-xl font-bold shadow-md hover:bg-indigo-50 transition-all hover:-translate-y-0.5"
          >
            好，我辦
          </RouterLink>
          <RouterLink
            to="/login"
            class="px-8 sm:px-10 py-3 sm:py-3.5 text-sm sm:text-base border-2 border-white/90 text-white rounded-xl font-bold hover:bg-white/10 transition-all"
          >
            老用戶登入
          </RouterLink>
        </div>
        <RouterLink
          :to="{ name: 'Guide' }"
          class="mt-6 sm:mt-8 inline-block text-sm sm:text-base font-bold text-indigo-100 hover:text-white underline underline-offset-4"
        >
          我先讀完再決定（功能指南）
        </RouterLink>
      </div>
    </section>

    <!-- 已登入：鼓勵探索指南或模組 -->
    <section
      v-else-if="showMemberExploreHint"
      class="mt-14 sm:mt-16 max-w-3xl xl:max-w-4xl mx-auto px-1"
    >
      <el-alert type="info" :closable="false" show-icon>
        <template #title>
          <span class="text-base sm:text-lg font-bold">還想多開幾個功能？</span>
        </template>
        <p class="text-sm sm:text-base text-gray-600 dark:text-gray-300 leading-relaxed">
          到
          <RouterLink
            to="/user/profile?tab=modules"
            class="font-bold text-indigo-600 dark:text-indigo-400 hover:underline"
            >模組廣場</RouterLink
          >
          加點，或看
          <RouterLink
            :to="{ name: 'Guide' }"
            class="font-bold text-indigo-600 dark:text-indigo-400 hover:underline"
            >功能指南</RouterLink
          >
          確認一下規矩，大家都輕鬆。
        </p>
      </el-alert>
    </section>
  </div>
</template>
