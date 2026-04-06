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
  <div class="fixed inset-0 -z-50 opacity-80 dark:opacity-50" aria-hidden="true">
    <div
      class="absolute -top-40 -left-40 h-96 w-96 rounded-full bg-indigo-50 blur-3xl dark:bg-indigo-950/30"
    ></div>
    <div
      class="absolute top-1/2 left-1/2 h-96 w-96 -translate-x-1/2 -translate-y-1/2 rounded-full bg-blue-50/50 blur-3xl dark:bg-blue-950/20"
    ></div>
  </div>

  <div class="pb-24 px-4 sm:px-6 xl:px-8">
    <section
      class="text-center py-16 sm:py-20 md:py-24 xl:py-28 relative max-w-5xl 2xl:max-w-6xl mx-auto"
    >
      <div
        class="absolute inset-0 -z-10 rounded-3xl bg-linear-to-b from-indigo-50/50 via-transparent to-transparent dark:from-indigo-950/20 dark:via-transparent"
        aria-hidden="true"
      />
      <div
        class="inline-block px-4 py-1.5 mb-8 text-xs sm:text-sm font-semibold tracking-wide text-indigo-700 dark:text-indigo-300 bg-indigo-100/50 dark:bg-indigo-900/35 rounded-full border border-indigo-100 dark:border-indigo-800/50 shadow-inner"
      >
        Beta v0.3.0 · 手工打磨中
      </div>
      <h1
        class="text-4xl sm:text-5xl md:text-6xl xl:text-7xl font-black tracking-tighter mb-6 text-gray-950 dark:text-white leading-[1.05]"
      >
        簡單紀錄日常<br /><span
          class="text-transparent bg-clip-text bg-linear-to-r from-indigo-600 via-indigo-500 to-blue-500 dark:from-indigo-400 dark:via-indigo-300 dark:to-blue-400"
          >用數據看見改變</span
        >
      </h1>
      <p
        class="text-base sm:text-lg md:text-xl xl:text-2xl text-gray-700 dark:text-gray-300 max-w-2xl xl:max-w-3xl mx-auto leading-relaxed mb-12 px-2"
      >
        <strong class="font-bold text-gray-900 dark:text-gray-100">Kai Studio</strong><br />
        是為你量身打造的輕量小工具：<br />飲食、健身、體態...<br />
        一個安靜的數位空間。
      </p>

      <div class="flex flex-wrap justify-center gap-4 sm:gap-5 items-center">
        <template v-if="authStore.user">
          <RouterLink
            v-if="hasFoodLib"
            to="/food-library"
            class="flex justify-center items-center w-full sm:w-52 py-3.5 text-base bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold shadow-lg shadow-indigo-500/30 transition-all hover:-translate-y-0.5"
          >
            進入食物庫
          </RouterLink>
          <RouterLink
            v-if="hasExerciseLib"
            to="/exercise-library"
            class="flex justify-center items-center w-full sm:w-52 py-3.5 text-base bg-white hover:bg-gray-50 text-gray-800 border border-gray-200 rounded-xl font-bold shadow-sm transition-all hover:-translate-y-0.5 dark:bg-zinc-800 dark:text-gray-200 dark:border-zinc-700 dark:hover:bg-zinc-700"
          >
            進入動作庫
          </RouterLink>
          <RouterLink
            v-if="showApplyModuleCta"
            to="/user/profile?tab=modules"
            class="flex justify-center items-center w-full sm:w-52 py-3.5 text-base bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold shadow-lg shadow-emerald-500/30 transition-all hover:-translate-y-0.5"
          >
            去模組廣場點菜
          </RouterLink>
        </template>

        <template v-else>
          <RouterLink
            to="/register"
            class="flex justify-center items-center w-full sm:w-52 py-3.5 text-base bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold shadow-lg shadow-indigo-500/30 transition-all hover:-translate-y-0.5"
          >
            申請帳號
          </RouterLink>
          <RouterLink
            to="/login"
            class="flex justify-center items-center w-full sm:w-52 py-3.5 text-base bg-gray-950 hover:bg-black text-white rounded-xl font-bold shadow-lg transition-all hover:-translate-y-0.5 dark:bg-white dark:text-gray-950 dark:hover:bg-gray-100"
          >
            老用戶登入
          </RouterLink>
        </template>

        <RouterLink
          :to="{ name: 'Guide' }"
          class="flex justify-center items-center w-full sm:w-52 py-3.5 text-base bg-gray-100 hover:bg-gray-200 text-gray-800 rounded-xl font-semibold transition-all dark:bg-zinc-800 dark:text-gray-200 dark:hover:bg-zinc-700/80"
        >
          使用指南
        </RouterLink>
      </div>

      <a
        href="#join-steps"
        class="mt-16 sm:mt-20 xl:mt-24 inline-flex flex-col items-center gap-1.5 text-sm font-medium text-gray-500 dark:text-gray-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors group"
      >
        <span>往下看新手三步驟</span>
        <span
          class="text-2xl motion-safe:animate-bounce opacity-70 group-hover:opacity-100"
          aria-hidden="true"
          >↓</span
        >
      </a>
    </section>

    <section
      id="join-steps"
      class="scroll-mt-28 space-y-10 sm:space-y-12 max-w-5xl xl:max-w-6xl mx-auto"
    >
      <div class="text-center">
        <h2
          class="text-2xl sm:text-3xl xl:text-4xl font-black tracking-tight text-gray-950 dark:text-white"
        >
          新手上路三件事
        </h2>
      </div>
      <div class="grid grid-cols-1 md:grid-cols-3 gap-6">
        <BaseCard
          class="p-7 sm:p-8! flex flex-col h-full border border-gray-100 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-sm hover:shadow-indigo-500/5 dark:hover:shadow-indigo-500/10 transition-all duration-300 rounded-3xl"
        >
          <div class="flex items-center gap-4 mb-4">
            <span
              class="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400"
              aria-hidden="true"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                class="w-6 h-6"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                stroke-width="2"
              >
                <path
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  d="M18 9v3m0 0v3m0-3h3m-3 0h-3m-2-5a4 4 0 11-8 0 4 4 0 018 0zM3 20a6 6 0 0112 0v1H3v-1z"
                />
              </svg>
            </span>
            <h3 class="text-lg sm:text-xl font-extrabold text-gray-950 dark:text-white">
              註冊＋收信
            </h3>
          </div>
          <p class="text-sm sm:text-base text-gray-600 dark:text-gray-400 flex-1 leading-relaxed">
            填完資料去信箱點一下，證明你不是機器人（或至少是很會收信的機器人）。
          </p>
          <div
            class="mt-5 flex flex-wrap gap-2 items-center pt-4 border-t border-gray-100 dark:border-zinc-800/50"
          >
            <RouterLink
              v-if="!authStore.user"
              to="/register"
              class="text-sm sm:text-base font-bold text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300"
              >去註冊 →</RouterLink
            >
            <span
              v-else
              class="text-sm font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                class="w-4 h-4"
                viewBox="0 0 20 20"
                fill="currentColor"
              >
                <path
                  fill-rule="evenodd"
                  d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                  clip-rule="evenodd"
                />
              </svg>
              已完成註冊
            </span>
            <RouterLink
              :to="{ name: 'Guide', hash: '#registration' }"
              class="ml-auto text-xs font-medium text-gray-500 hover:text-indigo-600 dark:text-gray-500 dark:hover:text-indigo-400"
              >收不到信？ →</RouterLink
            >
          </div>
        </BaseCard>

        <BaseCard
          class="p-7 sm:p-8! flex flex-col h-full border border-gray-100 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-sm hover:shadow-indigo-500/5 dark:hover:shadow-indigo-500/10 transition-all duration-300 rounded-3xl"
        >
          <div class="flex items-center gap-4 mb-4">
            <span
              class="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400"
              aria-hidden="true"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                class="w-6 h-6"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                stroke-width="2"
              >
                <path
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  d="M11 16l-4-4m0 0l4-4m-4 4h14m-5 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h7a3 3 0 013 3v1"
                />
              </svg>
            </span>
            <h3 class="text-lg sm:text-xl font-extrabold text-gray-950 dark:text-white">登入</h3>
          </div>
          <p class="text-sm sm:text-base text-gray-600 dark:text-gray-400 flex-1 leading-relaxed">
            驗證過的帳號才能進來；這是基本禮貌，也是防呆。
          </p>
          <div class="mt-5 pt-4 border-t border-gray-100 dark:border-zinc-800/50">
            <RouterLink
              v-if="!authStore.user"
              to="/login"
              class="text-sm sm:text-base font-bold text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300"
              >我要登入 →</RouterLink
            >
            <RouterLink
              v-else
              to="/user/profile"
              class="text-sm sm:text-base font-bold text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300"
              >查看帳戶設定 →</RouterLink
            >
          </div>
        </BaseCard>

        <BaseCard
          class="p-7 sm:p-8! flex flex-col h-full border border-gray-100 dark:border-zinc-800 bg-white dark:bg-zinc-900 shadow-sm hover:shadow-indigo-500/5 dark:hover:shadow-indigo-500/10 transition-all duration-300 rounded-3xl"
        >
          <div class="flex items-center gap-4 mb-4">
            <span
              class="inline-flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400"
              aria-hidden="true"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                class="w-6 h-6"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                stroke-width="2"
              >
                <path
                  stroke-linecap="round"
                  stroke-linejoin="round"
                  d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10"
                />
              </svg>
            </span>
            <h3 class="text-lg sm:text-xl font-extrabold text-gray-950 dark:text-white">
              模組廣場點菜
            </h3>
          </div>
          <p class="text-sm sm:text-base text-gray-600 dark:text-gray-400 flex-1 leading-relaxed">
            想開哪些功能自己勾；站方審核通過後，上面選單才會長出來。
          </p>
          <div
            class="mt-5 flex flex-wrap gap-2 items-center pt-4 border-t border-gray-100 dark:border-zinc-800/50"
          >
            <RouterLink
              :to="authStore.user ? '/user/profile?tab=modules' : '/login'"
              class="text-sm sm:text-base font-bold text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300"
              >{{ authStore.user ? '前往模組廣場 →' : '先登入 →' }}</RouterLink
            >
            <RouterLink
              :to="{ name: 'Guide', hash: '#account' }"
              class="ml-auto text-xs font-medium text-gray-500 hover:text-indigo-600 dark:text-gray-500 dark:hover:text-indigo-400"
              >開通規則說明 →</RouterLink
            >
          </div>
        </BaseCard>
      </div>
    </section>

    <section
      id="module-overview"
      class="scroll-mt-28 mt-20 sm:mt-24 xl:mt-28 space-y-10 sm:space-y-12 max-w-6xl xl:max-w-7xl mx-auto"
    >
      <div class="text-center space-y-3 px-2">
        <h2
          class="text-2xl sm:text-3xl xl:text-4xl font-black tracking-tight text-gray-950 dark:text-white"
        >
          功能懶人索引
        </h2>
        <p
          class="text-sm sm:text-base md:text-lg text-gray-600 dark:text-gray-400 max-w-2xl xl:max-w-3xl mx-auto leading-relaxed"
        >
          先分類瞄一眼，看看有沒有喜歡的；細節與權限請交給
          <RouterLink
            :to="{ name: 'Guide' }"
            class="text-indigo-600 dark:text-indigo-400 font-bold hover:underline"
            >功能指南</RouterLink
          >，它比較有耐心。
        </p>
      </div>

      <div
        class="rounded-3xl border border-gray-100 dark:border-zinc-800 bg-white dark:bg-zinc-900/50 px-4 sm:px-6 py-10 md:px-10 xl:px-12 space-y-12 sm:space-y-16 shadow-inner"
      >
        <div v-for="block in moduleSections" :key="block.category" class="space-y-6">
          <div
            class="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-2 border-b border-gray-100 dark:border-zinc-800/80 pb-4"
          >
            <h3
              class="text-lg sm:text-xl font-extrabold text-gray-950 dark:text-white flex items-center gap-2"
            >
              <span class="w-1 h-5 bg-indigo-500 rounded-full" aria-hidden="true"></span>
              {{ block.title }}
            </h3>
            <RouterLink
              :to="{ name: 'Guide', hash: '#modules' }"
              class="text-xs sm:text-sm font-semibold text-indigo-600 dark:text-indigo-400 hover:text-indigo-700 dark:hover:text-indigo-300 shrink-0"
              >前往功能指南看詳細說明 →</RouterLink
            >
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5 sm:gap-6">
            <BaseCard
              v-for="row in block.items"
              :key="row.code"
              hoverable
              class="h-full flex flex-col p-6! gap-3 bg-white dark:bg-zinc-900/80 rounded-3xl border border-gray-100 dark:border-zinc-800 shadow-sm transition-all duration-300"
            >
              <div class="flex items-start gap-4">
                <span class="text-3xl sm:text-4xl shrink-0" aria-hidden="true">{{ row.icon }}</span>
                <div class="min-w-0">
                  <h4 class="text-base font-bold text-gray-950 dark:text-white leading-snug">
                    {{ row.title }}
                  </h4>
                  <p
                    class="text-sm text-gray-600 dark:text-gray-400 mt-2 leading-relaxed line-clamp-3"
                  >
                    {{ row.summary }}
                  </p>
                </div>
              </div>
              <div
                class="mt-auto pt-4 flex justify-end border-t border-gray-50 dark:border-zinc-800/50"
              >
                <RouterLink
                  :to="{ name: 'Guide', hash: `#${row.guideHash}` }"
                  class="text-xs sm:text-sm font-semibold text-gray-500 dark:text-gray-500 hover:text-indigo-600 dark:hover:text-indigo-400 flex items-center gap-1"
                >
                  <svg
                    xmlns="http://www.w3.org/2000/svg"
                    class="w-4 h-4 opacity-70"
                    fill="none"
                    viewBox="0 0 24 24"
                    stroke="currentColor"
                    stroke-width="2"
                  >
                    <path
                      stroke-linecap="round"
                      stroke-linejoin="round"
                      d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.246 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"
                    />
                  </svg>
                  看指南怎麼講
                </RouterLink>
              </div>
            </BaseCard>
          </div>
        </div>
      </div>
    </section>

    <section v-if="!authStore.user" class="mt-20 sm:mt-28 max-w-3xl xl:max-w-4xl mx-auto px-2">
      <div
        class="rounded-3xl p-10 sm:p-12 md:p-14 text-center border-2 border-dashed border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 shadow-xl shadow-gray-100 dark:shadow-none"
      >
        <h3 class="text-2xl sm:text-3xl font-black mb-10 sm:mb-12 text-gray-950 dark:text-white">
          系統入口
        </h3>
        <div class="flex flex-wrap justify-center gap-4 sm:gap-5 items-center">
          <RouterLink
            to="/register"
            class="flex justify-center items-center w-full sm:w-52 py-3.5 text-base bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold shadow-lg shadow-indigo-500/30 transition-all hover:-translate-y-0.5"
          >
            申請帳號
          </RouterLink>
          <RouterLink
            to="/login"
            class="flex justify-center items-center w-full sm:w-52 py-3.5 text-base bg-white hover:bg-gray-50 text-gray-900 border border-gray-200 rounded-xl font-semibold shadow-sm transition-all hover:-translate-y-0.5 dark:bg-zinc-800 dark:text-gray-200 dark:border-zinc-700 dark:hover:bg-zinc-700"
          >
            登入
          </RouterLink>
        </div>
        <div class="mt-8 pt-6 border-t border-gray-100 dark:border-zinc-800">
          <RouterLink
            :to="{ name: 'Guide' }"
            class="text-sm font-medium text-gray-500 dark:text-gray-500 hover:text-indigo-600 dark:hover:text-indigo-400 underline underline-offset-4"
          >
            不急，我先去看看功能指南再說
          </RouterLink>
        </div>
      </div>
    </section>

    <section
      v-else-if="showMemberExploreHint"
      class="mt-16 sm:mt-20 max-w-3xl xl:max-w-4xl mx-auto px-2"
    >
      <div
        class="p-6 sm:p-7 bg-indigo-50/50 dark:bg-indigo-950/20 border border-indigo-100 dark:border-indigo-900 rounded-2xl flex flex-col sm:flex-row sm:items-center gap-4 shadow-inner"
      >
        <div class="flex items-center gap-3">
          <svg
            xmlns="http://www.w3.org/2000/svg"
            class="w-8 h-8 text-indigo-500 shrink-0"
            viewBox="0 0 20 20"
            fill="currentColor"
          >
            <path
              fill-rule="evenodd"
              d="M11 3a1 1 0 10-2 0v1a1 1 0 102 0V3zM5.879 4.879a1 1 0 10-1.414 1.414l.707.707a1 1 0 001.414-1.414l-.707-.707zm7.072 0a1 1 0 011.414 1.414l-.707.707a1 1 0 01-1.414-1.414l.707-.707zM3 10a1 1 0 011-1h1a1 1 0 110 2H4a1 1 0 01-1-1zm12 0a1 1 0 011-1h1a1 1 0 110 2h-1a1 1 0 01-1-1zM12 11a2 2 0 10-4 0v2a2 2 0 104 0v-2z"
              clip-rule="evenodd"
            />
            <path
              d="M5 5a5 5 0 00-5 5v3a1 1 0 001 1h1m12-4a5 5 0 015 5v3a1 1 0 01-1 1h-1m-15-7a1 1 0 011-1h13a1 1 0 011 1v7a1 1 0 01-1 1H3a1 1 0 01-1-1V7z"
            />
          </svg>
          <p class="text-sm sm:text-base text-gray-800 dark:text-gray-300 font-medium">
            還想開通其他功能？隨時可以。
          </p>
        </div>
        <p class="text-sm text-gray-600 dark:text-gray-400 leading-relaxed sm:ml-auto">
          到
          <RouterLink
            to="/user/profile?tab=modules"
            class="font-bold text-indigo-600 dark:text-indigo-400 hover:underline"
            >模組廣場</RouterLink
          >
          申請加點，或者看
          <RouterLink
            :to="{ name: 'Guide' }"
            class="font-bold text-indigo-600 dark:text-indigo-400 hover:underline"
            >功能指南</RouterLink
          >
          確認規矩。
        </p>
      </div>
    </section>
  </div>
</template>
