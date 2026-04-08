<script setup lang="ts">
import { computed } from 'vue'
import { SystemModuleCode } from '@/core/types'

const authStore = useAuthStore()

const showMemberExploreHint = computed(() => {
  if (!authStore.user || authStore.isAdmin) return false
  const hasFoodLib = authStore.hasModule(SystemModuleCode.FOOD_LIB)
  const hasExerciseLib = authStore.hasModule(SystemModuleCode.EXERCISE_LIB)
  const showApplyModuleCta = !hasFoodLib && !hasExerciseLib
  return !showApplyModuleCta
})
</script>

<template>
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
          >申請帳號</RouterLink
        >
        <RouterLink
          to="/login"
          class="flex justify-center items-center w-full sm:w-52 py-3.5 text-base bg-white hover:bg-gray-50 text-gray-900 border border-gray-200 rounded-xl font-semibold shadow-sm transition-all hover:-translate-y-0.5 dark:bg-zinc-800 dark:text-gray-200 dark:border-zinc-700 dark:hover:bg-zinc-700"
          >登入</RouterLink
        >
      </div>
      <div class="mt-8 pt-6 border-t border-gray-100 dark:border-zinc-800">
        <RouterLink
          :to="{ name: 'Guide' }"
          class="text-sm font-medium text-gray-500 dark:text-gray-500 hover:text-indigo-600 dark:hover:text-indigo-400 underline underline-offset-4"
          >不急，我先去看看使用指南再說</RouterLink
        >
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
</template>
