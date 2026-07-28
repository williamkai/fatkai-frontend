<script setup lang="ts">
const authStore = useAuthStore()
</script>

<template>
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
              aria-hidden="true"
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
</template>
