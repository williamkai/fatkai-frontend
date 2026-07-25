<script setup lang="ts">
import { formatUtcIsoToLocalHm, formatUtcIsoToLocalYmd } from '@/core/utils/date'
import type { TransactionItem, TransactionType } from '../types'
import { formatFinanceCurrency } from '../utils/formatFinanceAmount'

const props = defineProps<{
  transaction: TransactionItem
}>()

const emit = defineEmits<{
  (e: 'edit', item: TransactionItem): void
  (e: 'delete', id: number): void
}>()

const { maskAmount } = useFinancePrivacy()

type TransactionTypeDisplay = { label: string; color: string; icon: string }

const TYPE_MAP: Record<TransactionType, TransactionTypeDisplay> = {
  income: { label: '收入', color: 'text-green-600 dark:text-green-400', icon: '↑' },
  expense: { label: '支出', color: 'text-red-500 dark:text-red-400', icon: '↓' },
  transfer: { label: '轉帳', color: 'text-blue-500 dark:text-blue-400', icon: '⇄' },
  adjustment_add: { label: '調整增加', color: 'text-teal-600 dark:text-teal-400', icon: '▲' },
  adjustment_sub: { label: '調整減少', color: 'text-orange-500 dark:text-orange-400', icon: '▼' },
}

const isExpanded = ref(false)

const typeInfo = computed(() => TYPE_MAP[props.transaction.transaction_type])

const title = computed(
  () => props.transaction.merchant || props.transaction.description || typeInfo.value.label,
)

const formattedDate = computed(() => {
  const ymd = formatUtcIsoToLocalYmd(props.transaction.transaction_at)
  if (!ymd) return ''
  const [, month, day] = ymd.split('-')
  return `${Number(month)}/${Number(day)}`
})

const formattedDateTime = computed(() => {
  const ymd = formatUtcIsoToLocalYmd(props.transaction.transaction_at)
  const hm = formatUtcIsoToLocalHm(props.transaction.transaction_at)
  if (!ymd) return ''
  return hm ? `${ymd} ${hm}` : ymd
})

const formattedAmount = computed(() => {
  const type = props.transaction.transaction_type
  let sign = ''
  if (type === 'income' || type === 'adjustment_add') sign = '+'
  else if (type === 'expense' || type === 'adjustment_sub') sign = '-'
  return maskAmount(`${sign}${formatFinanceCurrency('$', Number(props.transaction.amount))}`)
})

const iconBgClass = computed(() => ({
  'bg-green-100 dark:bg-green-900/30 text-green-600 dark:text-green-400':
    props.transaction.transaction_type === 'income',
  'bg-red-100 dark:bg-red-900/30 text-red-500 dark:text-red-400':
    props.transaction.transaction_type === 'expense',
  'bg-blue-100 dark:bg-blue-900/30 text-blue-500 dark:text-blue-400':
    props.transaction.transaction_type === 'transfer',
  'bg-teal-100 dark:bg-teal-900/30 text-teal-600 dark:text-teal-400':
    props.transaction.transaction_type === 'adjustment_add',
  'bg-orange-100 dark:bg-orange-900/30 text-orange-500 dark:text-orange-400':
    props.transaction.transaction_type === 'adjustment_sub',
}))

const categoryTagStyle = computed(() => {
  const color = props.transaction.category?.color
  return color ? `border-color: ${color}; color: ${color}` : ''
})

const toggleExpanded = (): void => {
  isExpanded.value = !isExpanded.value
}

const onSummaryKeydown = (event: KeyboardEvent): void => {
  if (event.key === 'Enter' || event.key === ' ') {
    event.preventDefault()
    toggleExpanded()
  }
}
</script>

<template>
  <div class="group border-b border-gray-100 dark:border-zinc-700 last:border-0">
    <!-- 手機／窄視窗：可展開 -->
    <div class="md:hidden">
      <div
        role="button"
        tabindex="0"
        :aria-expanded="isExpanded"
        class="flex items-center gap-3 px-4 py-3 cursor-pointer hover:bg-gray-50 dark:hover:bg-zinc-700/40 transition-colors duration-150"
        @click="toggleExpanded"
        @keydown="onSummaryKeydown"
      >
        <div
          class="w-10 h-10 rounded-xl flex items-center justify-center text-sm font-bold shrink-0"
          :class="iconBgClass"
        >
          <span class="text-base leading-none">{{ typeInfo.icon }}</span>
        </div>

        <div class="flex-1 min-w-0">
          <p class="text-sm font-semibold text-gray-800 dark:text-zinc-100 truncate">
            {{ title }}
          </p>
          <div class="flex items-center gap-1.5 mt-0.5 min-w-0">
            <span class="text-xs font-medium shrink-0" :class="typeInfo.color">
              {{ typeInfo.label }}
            </span>
            <el-tag
              v-if="transaction.category"
              size="small"
              effect="plain"
              :style="categoryTagStyle"
              class="!text-xs shrink-0 max-w-28 truncate"
            >
              {{ transaction.category.icon ? `${transaction.category.icon} ` : ''
              }}{{ transaction.category.name }}
            </el-tag>
          </div>
        </div>

        <div class="text-right shrink-0">
          <p class="text-base font-bold tabular-nums" :class="typeInfo.color">
            {{ formattedAmount }}
          </p>
          <p class="text-xs text-gray-400 dark:text-zinc-500 mt-0.5">{{ formattedDate }}</p>
        </div>

        <el-icon
          class="shrink-0 text-gray-300 dark:text-zinc-600 transition-transform duration-200"
          :class="{ 'rotate-180': isExpanded }"
          :size="14"
        >
          <i-ep-arrow-down />
        </el-icon>
      </div>

      <div
        v-show="isExpanded"
        class="flex gap-3 px-4 pb-3 pt-1 pl-[4.25rem] bg-gray-50 dark:bg-zinc-700/30"
        @click.stop
      >
        <div class="flex-1 min-w-0 space-y-1.5 text-xs">
          <div class="flex items-start gap-2">
            <span class="text-gray-400 dark:text-zinc-500 shrink-0">帳戶</span>
            <span class="text-gray-700 dark:text-zinc-200">
              {{ transaction.account.name }}
              <template v-if="transaction.transfer_account">
                → {{ transaction.transfer_account.name }}
              </template>
            </span>
          </div>

          <div v-if="transaction.description" class="flex items-start gap-2">
            <span class="text-gray-400 dark:text-zinc-500 shrink-0">說明</span>
            <span class="text-gray-700 dark:text-zinc-200">{{ transaction.description }}</span>
          </div>

          <div v-if="transaction.note" class="flex items-start gap-2">
            <span class="text-gray-400 dark:text-zinc-500 shrink-0">備註</span>
            <span class="text-gray-700 dark:text-zinc-200">{{ transaction.note }}</span>
          </div>

          <div class="flex items-start gap-2">
            <span class="text-gray-400 dark:text-zinc-500 shrink-0">時間</span>
            <span class="text-gray-700 dark:text-zinc-200 tabular-nums">{{
              formattedDateTime
            }}</span>
          </div>

          <div class="flex items-start gap-2">
            <span class="text-gray-400 dark:text-zinc-500 shrink-0">幣別</span>
            <span class="text-gray-700 dark:text-zinc-200">{{ transaction.account.currency }}</span>
          </div>
        </div>

        <div class="shrink-0 flex flex-col justify-center" @click.stop>
          <BaseListActions
            class="!flex-col !justify-center gap-1 !opacity-100"
            @edit="emit('edit', transaction)"
            @delete="emit('delete', transaction.id)"
          />
        </div>
      </div>
    </div>

    <!-- 桌面：完整單列 -->
    <div
      class="hidden md:flex items-center gap-4 px-4 py-3 hover:bg-gray-50 dark:hover:bg-zinc-700/40 transition-colors duration-150"
    >
      <div
        class="w-10 h-10 rounded-xl flex items-center justify-center text-sm font-bold shrink-0"
        :class="iconBgClass"
      >
        <span class="text-base leading-none">{{ typeInfo.icon }}</span>
      </div>

      <div class="flex-1 min-w-0">
        <div class="flex items-center gap-2">
          <span class="text-sm font-semibold text-gray-800 dark:text-zinc-100 truncate">
            {{ title }}
          </span>
          <el-tag
            v-if="transaction.category"
            size="small"
            effect="plain"
            :style="categoryTagStyle"
            class="shrink-0 !text-xs"
          >
            {{ transaction.category.icon ? `${transaction.category.icon} ` : ''
            }}{{ transaction.category.name }}
          </el-tag>
        </div>
        <div class="flex items-center gap-2 mt-0.5">
          <span class="text-xs text-gray-400 dark:text-zinc-500">{{
            transaction.account.name
          }}</span>
          <span
            v-if="transaction.transfer_account"
            class="text-xs text-gray-400 dark:text-zinc-500"
          >
            → {{ transaction.transfer_account.name }}
          </span>
          <span class="text-xs text-gray-300 dark:text-zinc-600">{{ formattedDate }}</span>
        </div>
      </div>

      <div class="text-right shrink-0">
        <span class="text-base font-bold tabular-nums" :class="typeInfo.color">
          {{ formattedAmount }}
        </span>
        <div class="text-xs text-gray-400 dark:text-zinc-500 mt-0.5">
          {{ transaction.account.currency }}
        </div>
      </div>

      <BaseListActions
        class="shrink-0"
        @edit="emit('edit', transaction)"
        @delete="emit('delete', transaction.id)"
      />
    </div>
  </div>
</template>
