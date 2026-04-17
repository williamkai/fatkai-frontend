<script setup lang="ts">
import { SystemModuleCode } from '@/core/types'
import { computed } from 'vue'

const authStore = useAuthStore()

const hasFoodLib = computed(() => authStore.hasModule(SystemModuleCode.FOOD_LIB))
const hasExerciseLib = computed(() => authStore.hasModule(SystemModuleCode.EXERCISE_LIB))
const showApplyModuleCta = computed(
  () => !!authStore.user && !authStore.isAdmin && !hasFoodLib.value && !hasExerciseLib.value,
)

/** 與 package.json 同步，由 Vite define 注入 */
const appVersion = import.meta.env.VITE_APP_VERSION
</script>

<template>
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
      Beta v{{ appVersion }} · 手工打磨中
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
      是為你量身打造的輕量小工具：<br />飲食、健身、體態...<br />一個安靜的數位空間。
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
</template>
