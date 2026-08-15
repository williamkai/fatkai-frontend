<script setup lang="ts">
/** 金額隱私顯隱切換鈕；狀態來自 useFinancePrivacy.ts 的全域共享 singleton，掛在 FinancePageTabs 的分頁列供全站頁面共用。 */
const { amountHidden, toggleAmountHidden } = useFinancePrivacy()
</script>

<template>
  <button
    type="button"
    class="flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-bold border border-dashed transition-all bg-white dark:bg-zinc-900 text-gray-500 dark:text-zinc-400 border-gray-300 dark:border-zinc-600 hover:bg-gray-50 dark:hover:bg-zinc-800 hover:border-gray-400 dark:hover:border-zinc-500"
    @click="toggleAmountHidden"
  >
    <el-icon :size="16">
      <i-ep-view v-if="amountHidden" />
      <i-ep-hide v-else />
    </el-icon>
    {{ amountHidden ? '顯示金額' : '隱藏金額' }}
  </button>
</template>
