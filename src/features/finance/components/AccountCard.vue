<script setup lang="ts">
import type { AccountItem, AccountType } from '../types'

const props = defineProps<{
  account: AccountItem
}>()

const emit = defineEmits<{
  (e: 'edit', item: AccountItem): void
  (e: 'delete', id: number): void
}>()

type AccountTypeDisplay = { icon: string; label: string; color: string; bg: string }

const ACCOUNT_TYPE_MAP: Record<AccountType, AccountTypeDisplay> = {
  cash: {
    icon: '💵',
    label: '現金',
    color: 'text-green-600 dark:text-green-400',
    bg: 'bg-green-50 dark:bg-green-900/20',
  },
  bank: {
    icon: '🏦',
    label: '銀行',
    color: 'text-blue-600 dark:text-blue-400',
    bg: 'bg-blue-50 dark:bg-blue-900/20',
  },
  ewallet: {
    icon: '📱',
    label: '電子錢包',
    color: 'text-purple-600 dark:text-purple-400',
    bg: 'bg-purple-50 dark:bg-purple-900/20',
  },
  credit_card: {
    icon: '💳',
    label: '信用卡',
    color: 'text-orange-600 dark:text-orange-400',
    bg: 'bg-orange-50 dark:bg-orange-900/20',
  },
  loan: {
    icon: '📋',
    label: '貸款',
    color: 'text-red-600 dark:text-red-400',
    bg: 'bg-red-50 dark:bg-red-900/20',
  },
  investment: {
    icon: '📈',
    label: '投資',
    color: 'text-teal-600 dark:text-teal-400',
    bg: 'bg-teal-50 dark:bg-teal-900/20',
  },
  savings: {
    icon: '🐷',
    label: '儲蓄',
    color: 'text-amber-600 dark:text-amber-400',
    bg: 'bg-amber-50 dark:bg-amber-900/20',
  },
}

const { amountHidden } = useFinancePrivacy()

const typeInfo = computed(() => ACCOUNT_TYPE_MAP[props.account.account_type])

const formattedBalance = computed(() =>
  Number(props.account.current_balance).toLocaleString('zh-TW', {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }),
)

const isLiability = computed(() => props.account.account_nature === 'liability')

const availableCredit = computed((): number | null => {
  const limit = props.account.credit_card_settings?.credit_limit
  if (limit == null) return null
  return limit - Number(props.account.current_balance)
})
</script>

<template>
  <BaseCard class="group relative">
    <BaseCardActions
      class="absolute top-3 right-3 opacity-0 group-hover:opacity-100 transition-opacity"
      @edit="emit('edit', account)"
      @delete="emit('delete', account.id)"
    />

    <!-- 帳戶類型圖示 -->
    <div class="flex items-start gap-3 mb-4">
      <div
        class="w-11 h-11 rounded-xl flex items-center justify-center text-xl shrink-0"
        :class="typeInfo.bg"
      >
        {{ typeInfo.icon }}
      </div>
      <div class="flex-1 min-w-0 pr-8">
        <p class="font-bold text-gray-800 dark:text-zinc-100 truncate leading-tight">
          {{ account.name }}
        </p>
        <p class="text-xs mt-0.5" :class="typeInfo.color">{{ typeInfo.label }}</p>
      </div>
    </div>

    <!-- 餘額 -->
    <div class="rounded-xl p-3 mb-3" :class="typeInfo.bg">
      <p class="text-xs text-gray-500 dark:text-gray-400 mb-1">
        {{ isLiability ? '當前欠款' : '當前餘額' }}
      </p>
      <p
        class="text-2xl font-black tabular-nums leading-none"
        :class="
          amountHidden
            ? 'text-gray-300 dark:text-zinc-600'
            : isLiability
              ? 'text-red-600 dark:text-red-400'
              : 'text-gray-900 dark:text-zinc-50'
        "
      >
        {{ amountHidden ? '****' : `${account.currency} ${formattedBalance}` }}
      </p>
      <p
        v-if="!amountHidden && availableCredit !== null"
        class="text-xs text-gray-500 dark:text-zinc-400 mt-2"
      >
        可用額度 {{ account.currency }}
        {{ availableCredit.toLocaleString('zh-TW', { maximumFractionDigits: 0 }) }}
      </p>
    </div>

    <!-- 底部資訊 -->
    <div class="flex items-center justify-between">
      <el-tag :type="isLiability ? 'danger' : 'success'" size="small" effect="light">
        {{ isLiability ? '負債' : '資產' }}
      </el-tag>
      <span v-if="account.note" class="text-xs text-gray-400 dark:text-zinc-500 truncate max-w-28">
        {{ account.note }}
      </span>
    </div>
  </BaseCard>
</template>
