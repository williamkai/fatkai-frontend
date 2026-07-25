<script setup lang="ts">
const router = useRouter()

const goProfile = (): void => {
  void router.push({ name: 'OnboardingProfile' })
}
</script>

<template>
  <div class="flex min-h-screen flex-col items-center justify-center px-4 py-10 sm:px-6">
    <BaseCard class="w-full max-w-lg border-t-4 border-indigo-600 p-6 sm:p-8">
      <div class="text-center">
        <h1 class="text-xl font-black tracking-tight text-gray-900 sm:text-2xl dark:text-white">
          歡迎使用 Kai Studio
        </h1>
        <p class="mt-2 text-sm text-gray-600 dark:text-gray-400">
          個人管理系統：紀錄、量化、對照目標，讓調整更有依據。
        </p>
      </div>

      <ul class="mt-8 space-y-4 text-left text-sm text-gray-700 dark:text-gray-300">
        <li
          class="flex gap-3 rounded-xl border border-gray-100 bg-gray-50/80 px-4 py-3 dark:border-zinc-700 dark:bg-zinc-800/50"
        >
          <span class="shrink-0 font-bold text-indigo-600 dark:text-indigo-400">飲食</span>
          <span>紀錄每日飲食，掌握營養與熱量，方便回顧與調整。</span>
        </li>
        <li
          class="flex gap-3 rounded-xl border border-gray-100 bg-gray-50/80 px-4 py-3 dark:border-zinc-700 dark:bg-zinc-800/50"
        >
          <span class="shrink-0 font-bold text-indigo-600 dark:text-indigo-400">健身</span>
          <span>紀錄訓練內容，追蹤運動習慣與進度。</span>
        </li>
        <li
          class="flex gap-3 rounded-xl border border-gray-100 bg-gray-50/80 px-4 py-3 dark:border-zinc-700 dark:bg-zinc-800/50"
        >
          <span class="shrink-0 font-bold text-indigo-600 dark:text-indigo-400">體態</span>
          <span>體重、體脂與活動量等數據，搭配目標檢視是否往理想狀態前進。</span>
        </li>
      </ul>

      <p class="mt-6 text-center text-xs text-gray-500 dark:text-gray-500">
        接下來會請你填寫基本資料與一筆體態紀錄，約需幾分鐘。
      </p>

      <div class="mt-8 flex justify-center">
        <button
          type="button"
          class="rounded-xl bg-indigo-600 px-8 py-3 text-sm font-bold text-white shadow-sm transition-colors hover:bg-indigo-700"
          @click="goProfile"
        >
          開始設定
        </button>
      </div>
    </BaseCard>
  </div>
</template>
