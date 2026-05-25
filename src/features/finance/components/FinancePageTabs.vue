<script setup lang="ts">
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
}>()

const emit = defineEmits<{
  'update:modelValue': [value: FinanceTab]
}>()

const tabs: Array<{ key: FinanceTab; label: string; icon: string }> = [
  { key: 'dashboard',    label: '儀表板',   icon: '💹' },
  { key: 'transactions', label: '交易記錄', icon: '📋' },
  { key: 'accounts',     label: '帳戶管理', icon: '🏦' },
  { key: 'budgets',      label: '預算管理', icon: '📊' },
  { key: 'goals',        label: '儲蓄目標', icon: '🎯' },
  { key: 'reports',      label: '財務報表', icon: '📈' },
  { key: 'categories',   label: '分類管理', icon: '🗂️' },
]
</script>

<template>
  <BaseCard>
    <div class="flex flex-wrap justify-center gap-2">
      <button
        v-for="tab in tabs"
        :key="tab.key"
        type="button"
        class="flex items-center gap-1.5 px-4 py-2 rounded-xl text-sm font-bold transition-all border"
        :class="
          props.modelValue === tab.key
            ? 'bg-green-600 text-white border-green-600 shadow-md shadow-green-500/20'
            : 'bg-white dark:bg-zinc-900 text-gray-600 dark:text-zinc-300 border-gray-200 dark:border-zinc-700 hover:bg-green-50 dark:hover:bg-zinc-800 hover:border-green-400 dark:hover:border-green-600'
        "
        @click="emit('update:modelValue', tab.key)"
      >
        <span>{{ tab.icon }}</span>
        {{ tab.label }}
      </button>
    </div>
  </BaseCard>
</template>
