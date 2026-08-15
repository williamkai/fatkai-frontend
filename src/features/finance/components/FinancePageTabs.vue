<script setup lang="ts">
import { isIconImageUrlString } from '@/core/utils/iconDisplay'

export type FinanceTab =
  | 'dashboard'
  | 'transactions'
  | 'accounts'
  | 'budgets'
  | 'goals'
  | 'reports'
  | 'categories'

const props = defineProps<{
  modelValue: FinanceTab
  /** 本機模式尚不支援、需要停用的分頁（目前六個分頁本機模式皆已支援，預留給日後真的做不到的功能），顯示為停用並提示需要開啟同步 */
  disabledTabs?: FinanceTab[]
}>()

const emit = defineEmits<{
  'update:modelValue': [value: FinanceTab]
}>()

const isDisabled = (tab: FinanceTab): boolean => props.disabledTabs?.includes(tab) ?? false

const tabs: Array<{ key: FinanceTab; label: string; icon: string }> = [
  { key: 'dashboard', label: '儀表板', icon: '/images/finance/dashboard.png' },
  { key: 'transactions', label: '交易記錄', icon: '/images/finance/transactions.png' },
  { key: 'accounts', label: '帳戶管理', icon: '/images/finance/accounts.png' },
  { key: 'budgets', label: '預算管理', icon: '/images/finance/budgets.png' },
  { key: 'goals', label: '儲蓄目標', icon: '/images/finance/goals.png' },
  { key: 'reports', label: '財務報表', icon: '/images/finance/analytics.png' },
  { key: 'categories', label: '收支分類', icon: '/images/finance/categories.png' },
]
</script>

<template>
  <BaseCard>
    <div class="flex flex-wrap justify-center gap-2">
      <button
        v-for="tab in tabs"
        :key="tab.key"
        type="button"
        :disabled="isDisabled(tab.key)"
        :title="isDisabled(tab.key) ? '本機模式尚不支援，請至設定開啟同步' : undefined"
        class="flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-bold transition-all border"
        :class="
          isDisabled(tab.key)
            ? 'cursor-not-allowed opacity-40 bg-white dark:bg-zinc-900 text-gray-400 dark:text-zinc-500 border-gray-200 dark:border-zinc-700'
            : props.modelValue === tab.key
              ? 'bg-green-600 text-white border-green-600 shadow-md shadow-green-500/20'
              : 'bg-white dark:bg-zinc-900 text-gray-600 dark:text-zinc-300 border-gray-200 dark:border-zinc-700 hover:bg-green-50 dark:hover:bg-zinc-800 hover:border-green-400 dark:hover:border-green-600'
        "
        @click="!isDisabled(tab.key) && emit('update:modelValue', tab.key)"
      >
        <img
          v-if="isIconImageUrlString(tab.icon)"
          :src="tab.icon"
          alt=""
          class="h-4 w-4 shrink-0 object-contain"
        />
        <span v-else>{{ tab.icon }}</span>
        {{ tab.label }}
      </button>
      <FinanceAmountVisibilityToggle />
    </div>
  </BaseCard>
</template>
