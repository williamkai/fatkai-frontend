<script setup lang="ts">
import { formatUtcIsoToLocalYmd } from '@/core/utils/date'
import type { TransactionItem, TransactionType } from '../types'

const props = defineProps<{
  transaction: TransactionItem
}>()

const emit = defineEmits<{
  (e: 'edit', item: TransactionItem): void
  (e: 'delete', id: number): void
}>()

type TransactionTypeDisplay = { label: string; color: string; icon: string }

const TYPE_MAP: Record<TransactionType, TransactionTypeDisplay> = {
  income: { label: '收入', color: 'text-green-600 dark:text-green-400', icon: '↑' },
  expense: { label: '支出', color: 'text-red-500 dark:text-red-400', icon: '↓' },
  transfer: { label: '轉帳', color: 'text-blue-500 dark:text-blue-400', icon: '⇄' },
  adjustment_add: { label: '調整增加', color: 'text-teal-600 dark:text-teal-400', icon: '▲' },
  adjustment_sub: { label: '調整減少', color: 'text-orange-500 dark:text-orange-400', icon: '▼' },
}

const typeInfo = computed(() => TYPE_MAP[props.transaction.transaction_type])

const formattedDate = computed(() => {
  const ymd = formatUtcIsoToLocalYmd(props.transaction.transaction_at)
  if (!ymd) return ''
  const [, month, day] = ymd.split('-')
  return `${Number(month)}/${Number(day)}`
})

const formattedAmount = computed(() => {
  const type = props.transaction.transaction_type
  let sign = ''
  if (type === 'income' || type === 'adjustment_add') sign = '+'
  else if (type === 'expense' || type === 'adjustment_sub') sign = '-'
  return `${sign}$${Number(props.transaction.amount).toLocaleString()}`
})
</script>

<template>
  <div
    class="group flex items-center gap-4 px-4 py-3 border-b border-gray-100 dark:border-zinc-700 last:border-0 hover:bg-gray-50 dark:hover:bg-zinc-700/40 transition-colors duration-150"
  >
    <!-- 類型圖示 -->
    <div
      class="w-10 h-10 rounded-xl flex items-center justify-center text-sm font-bold shrink-0"
      :class="{
        'bg-green-100 dark:bg-green-900/30 text-green-600 dark:text-green-400':
          transaction.transaction_type === 'income',
        'bg-red-100 dark:bg-red-900/30 text-red-500 dark:text-red-400':
          transaction.transaction_type === 'expense',
        'bg-blue-100 dark:bg-blue-900/30 text-blue-500 dark:text-blue-400':
          transaction.transaction_type === 'transfer',
        'bg-teal-100 dark:bg-teal-900/30 text-teal-600 dark:text-teal-400':
          transaction.transaction_type === 'adjustment_add',
        'bg-orange-100 dark:bg-orange-900/30 text-orange-500 dark:text-orange-400':
          transaction.transaction_type === 'adjustment_sub',
      }"
    >
      <span class="text-base leading-none">{{ typeInfo.icon }}</span>
    </div>

    <!-- 主要資訊 -->
    <div class="flex-1 min-w-0">
      <div class="flex items-center gap-2">
        <span class="text-sm font-semibold text-gray-800 dark:text-zinc-100 truncate">
          {{ transaction.merchant || transaction.description || typeInfo.label }}
        </span>
        <el-tag
          v-if="transaction.category"
          size="small"
          effect="plain"
          :style="
            transaction.category.color
              ? `border-color: ${transaction.category.color}; color: ${transaction.category.color}`
              : ''
          "
          class="shrink-0 !text-xs"
        >
          {{ transaction.category.icon ? `${transaction.category.icon} ` : ''
          }}{{ transaction.category.name }}
        </el-tag>
      </div>
      <div class="flex items-center gap-2 mt-0.5">
        <span class="text-xs text-gray-400 dark:text-zinc-500">{{ transaction.account.name }}</span>
        <span v-if="transaction.transfer_account" class="text-xs text-gray-400 dark:text-zinc-500">
          → {{ transaction.transfer_account.name }}
        </span>
        <span class="text-xs text-gray-300 dark:text-zinc-600">{{ formattedDate }}</span>
      </div>
    </div>

    <!-- 金額 -->
    <div class="text-right shrink-0">
      <span class="text-base font-bold tabular-nums" :class="typeInfo.color">
        {{ formattedAmount }}
      </span>
      <div class="text-xs text-gray-400 dark:text-zinc-500 mt-0.5">
        {{ transaction.account.currency }}
      </div>
    </div>

    <!-- 操作 -->
    <BaseListActions
      class="shrink-0"
      @edit="emit('edit', transaction)"
      @delete="emit('delete', transaction.id)"
    />
  </div>
</template>
