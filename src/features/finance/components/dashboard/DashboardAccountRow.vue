<script setup lang="ts">
import type { AccountItem } from '../../types'

defineProps<{
  accounts: AccountItem[]
}>()

const { amountHidden, maskAmount } = useFinancePrivacy()

const ACCOUNT_ICON_MAP: Record<string, string> = {
  cash: '💵',
  bank: '🏦',
  ewallet: '📱',
  credit_card: '💳',
  loan: '📋',
  investment: '📈',
  savings: '🐷',
}

const formatBalance = (balance: string) =>
  Number(balance).toLocaleString('zh-TW', { minimumFractionDigits: 0, maximumFractionDigits: 0 })
</script>

<template>
  <div class="space-y-2">
    <div
      v-for="acc in accounts"
      :key="acc.id"
      class="flex items-center gap-3 px-3 py-2.5 rounded-xl hover:bg-gray-50 dark:hover:bg-zinc-700/40 transition-colors duration-150"
    >
      <span class="text-xl shrink-0">{{ ACCOUNT_ICON_MAP[acc.account_type] ?? '🏦' }}</span>
      <div class="flex-1 min-w-0">
        <p class="text-sm font-semibold text-gray-800 dark:text-zinc-100 truncate">
          {{ acc.name }}
        </p>
        <p class="text-xs text-gray-400 dark:text-zinc-500">{{ acc.currency }}</p>
      </div>
      <p
        class="text-sm font-bold tabular-nums shrink-0"
        :class="
          amountHidden
            ? 'text-gray-300 dark:text-zinc-600'
            : acc.account_nature === 'liability'
              ? 'text-red-500 dark:text-red-400'
              : 'text-gray-800 dark:text-zinc-100'
        "
      >
        {{ maskAmount(`$${formatBalance(acc.current_balance)}`) }}
      </p>
    </div>
    <div
      v-if="accounts.length === 0"
      class="text-center py-6 text-sm text-gray-400 dark:text-zinc-500"
    >
      尚未建立任何帳戶
    </div>
  </div>
</template>
