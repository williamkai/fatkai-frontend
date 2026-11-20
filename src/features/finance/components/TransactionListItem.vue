<script setup lang="ts">
import { formatUtcIsoToTpeHm, formatUtcIsoToTpeYmd } from '@/core/utils/date'
import { TRANSACTION_AMOUNT_SIGN, TRANSACTION_TYPE_DISPLAY_MAP } from '../constants/transactionType'
import type { TransactionItem } from '../types'
import { formatFinanceCurrency } from '../utils/formatFinanceAmount'

const props = defineProps<{
  transaction: TransactionItem
  /** 唯讀（例如報表明細抽屜）：不顯示編輯／刪除 */
  readonly?: boolean
}>()

const emit = defineEmits<{
  (e: 'edit', item: TransactionItem): void
  (e: 'delete', id: number): void
  (e: 'retry-sync', clientUuid: string): void
}>()

const { maskAmount } = useFinancePrivacy()

const isExpanded = ref(false)
const detailId = `tx-detail-${props.transaction.client_uuid}`

const typeInfo = computed(() => TRANSACTION_TYPE_DISPLAY_MAP[props.transaction.transaction_type])

const title = computed(
  () => props.transaction.merchant || props.transaction.description || typeInfo.value.label,
)

const formattedDate = computed(() => {
  const ymd = formatUtcIsoToTpeYmd(props.transaction.transaction_at)
  if (!ymd) return ''
  const [, month, day] = ymd.split('-')
  return `${Number(month)}/${Number(day)}`
})

const formattedDateTime = computed(() => {
  const ymd = formatUtcIsoToTpeYmd(props.transaction.transaction_at)
  const hm = formatUtcIsoToTpeHm(props.transaction.transaction_at)
  if (!ymd) return ''
  return hm ? `${ymd} ${hm}` : ymd
})

const formattedAmount = computed(() => {
  const sign = TRANSACTION_AMOUNT_SIGN[props.transaction.transaction_type]
  return maskAmount(`${sign}${formatFinanceCurrency('$', Number(props.transaction.amount))}`)
})

const iconBgClass = computed(() => `${typeInfo.value.bg} ${typeInfo.value.color}`)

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
  <div class="group">
    <!-- 分隔線由外層 ul 的 divide-y 統一負責（見 FinanceTransactionView.vue），元件自己不用
         border-b + last:border-0——包一層 li 後每筆都會同時是 first/last-child，那套寫法會失效 -->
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
            <el-tag
              v-if="transaction.local_sync_state === 'pending'"
              size="small"
              type="info"
              class="!text-xs shrink-0"
            >
              待同步
            </el-tag>
            <el-tag
              v-else-if="transaction.local_sync_state === 'blocked'"
              size="small"
              type="danger"
              class="!text-xs shrink-0"
            >
              同步受阻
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
    </div>

    <!-- 桌面：完整單列 -->
    <div
      role="button"
      tabindex="0"
      :aria-expanded="isExpanded"
      :aria-controls="detailId"
      class="hidden md:flex items-center gap-4 px-4 py-3 cursor-pointer hover:bg-gray-50 dark:hover:bg-zinc-700/40 transition-colors duration-150"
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
          <el-tag
            v-if="transaction.local_sync_state === 'pending'"
            size="small"
            type="info"
            class="!text-xs shrink-0"
          >
            待同步
          </el-tag>
          <el-tag
            v-else-if="transaction.local_sync_state === 'blocked'"
            size="small"
            type="danger"
            class="!text-xs shrink-0"
          >
            同步受阻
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

      <button
        v-if="transaction.local_sync_state === 'blocked'"
        type="button"
        class="text-xs text-red-500 underline"
        @click.stop="emit('retry-sync', transaction.client_uuid)"
      >
        重試同步
      </button>
      <div v-if="!readonly" class="shrink-0" @click.stop @keydown.stop>
        <BaseListActions
          @edit="emit('edit', transaction)"
          @delete="emit('delete', transaction.id)"
        />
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
      :id="detailId"
      class="flex gap-3 px-4 pb-3 pt-1 pl-[4.25rem] bg-gray-50 dark:bg-zinc-700/30"
      @click.stop
    >
      <!-- 窄視窗單欄；寬螢幕改多欄，一次攤開更多資訊 -->
      <div
        class="flex-1 min-w-0 space-y-1.5 text-xs md:space-y-0 md:grid md:grid-cols-2 md:gap-x-8 md:gap-y-2 lg:grid-cols-3"
      >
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
          <span class="text-gray-700 dark:text-zinc-200 tabular-nums">{{ formattedDateTime }}</span>
        </div>

        <div class="flex items-start gap-2">
          <span class="text-gray-400 dark:text-zinc-500 shrink-0">幣別</span>
          <span class="text-gray-700 dark:text-zinc-200">{{ transaction.account.currency }}</span>
        </div>

        <button
          v-if="transaction.local_sync_state === 'blocked'"
          type="button"
          data-test="retry-sync"
          class="text-xs text-red-500 underline md:col-span-full md:justify-self-start"
          @click="emit('retry-sync', transaction.client_uuid)"
        >
          重試同步
        </button>
      </div>

      <!-- 寬螢幕的編輯／刪除已在上方單列，這裡只給窄視窗 -->
      <div v-if="!readonly" class="shrink-0 flex flex-col justify-center md:hidden" @click.stop>
        <BaseListActions
          class="!flex-col !justify-center gap-1 !opacity-100"
          @edit="emit('edit', transaction)"
          @delete="emit('delete', transaction.id)"
        />
      </div>
    </div>
  </div>
</template>
