<script setup lang="ts">
import GuideLink from './GuideLink.vue'
import { SystemModuleCode } from '@/core/types'

const authStore = useAuthStore()
const { googleLogin, isLoading: isGoogleLoginLoading } = useAuth()

const hasFoodLib = computed(() => authStore.hasModule(SystemModuleCode.FOOD_LIB))
const hasExerciseLib = computed(() => authStore.hasModule(SystemModuleCode.EXERCISE_LIB))
const showApplyModuleCta = computed(
  () => !!authStore.user && !authStore.isAdmin && !hasFoodLib.value && !hasExerciseLib.value,
)

const handleGoogleLogin = (): void => {
  void googleLogin()
}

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
      <strong class="font-bold text-gray-900 dark:text-gray-100">Kai Studio</strong>
      是我自己在用的小工具，單純想把飲食、健身、體態這些日常紀錄好好留下來，時間久了自然就看得出變化。
    </p>

    <div class="flex flex-wrap justify-center gap-4 sm:gap-5 items-center">
      <template v-if="authStore.user">
        <RouterLink
          v-if="hasFoodLib"
          to="/diet-log"
          class="flex justify-center items-center w-full sm:w-52 py-3.5 text-base bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold shadow-lg shadow-indigo-500/30 transition-all hover:-translate-y-0.5"
        >
          進入飲食紀錄
        </RouterLink>
        <RouterLink
          v-if="hasExerciseLib"
          to="/workout-log"
          class="flex justify-center items-center w-full sm:w-52 py-3.5 text-base bg-white hover:bg-gray-50 text-gray-800 border border-gray-200 rounded-xl font-bold shadow-sm transition-all hover:-translate-y-0.5 dark:bg-zinc-800 dark:text-gray-200 dark:border-zinc-700 dark:hover:bg-zinc-700"
        >
          進入健身紀錄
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
        <button
          type="button"
          :disabled="isGoogleLoginLoading"
          class="flex justify-center items-center gap-2 w-full sm:w-52 py-3.5 text-base bg-white hover:bg-gray-50 text-gray-700 border border-gray-300 rounded-xl font-bold shadow-sm transition-all hover:-translate-y-0.5 disabled:opacity-60 disabled:hover:translate-y-0 dark:bg-zinc-800 dark:text-gray-200 dark:border-zinc-600 dark:hover:bg-zinc-700"
          @click="handleGoogleLogin"
        >
          <svg
            class="w-5 h-5 shrink-0"
            viewBox="0 0 24 24"
            xmlns="http://www.w3.org/2000/svg"
            aria-hidden="true"
          >
            <path
              d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              fill="#4285F4"
            />
            <path
              d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              fill="#34A853"
            />
            <path
              d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l3.66-2.84z"
              fill="#FBBC05"
            />
            <path
              d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
              fill="#EA4335"
            />
          </svg>
          使用 Google 登入
        </button>
      </template>

      <GuideLink
        type="OVERVIEW"
        :fallback="{ name: 'Guide' }"
        class="flex justify-center items-center w-full sm:w-52 py-3.5 text-base bg-gray-100 hover:bg-gray-200 text-gray-800 rounded-xl font-semibold transition-all dark:bg-zinc-800 dark:text-gray-200 dark:hover:bg-zinc-700/80"
      >
        使用指南
      </GuideLink>
    </div>

    <a
      href="#features"
      class="mt-16 sm:mt-20 xl:mt-24 inline-flex flex-col items-center gap-1.5 text-sm font-medium text-gray-500 dark:text-gray-400 hover:text-indigo-600 dark:hover:text-indigo-400 transition-colors group"
    >
      <span>看看能幫你做什麼</span>
      <span
        class="text-2xl motion-safe:animate-bounce opacity-70 group-hover:opacity-100"
        aria-hidden="true"
        >↓</span
      >
    </a>
  </section>
</template>
