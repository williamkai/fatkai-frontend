<script setup lang="ts">
import { formatUtcIsoToTpeDateTime } from '@/core/utils/date'
import type { OrderListRead } from '../types/checkout'
import { formatShopPrice } from '../utils/formatShopPrice'
import { shopFulfilmentLabels, shopOrderStatusLabels } from '../utils/shopOrderLabels'

defineProps<{ order: OrderListRead }>()
</script>

<template>
  <RouterLink
    :to="{ name: 'ShopOrderDetail', params: { orderNumber: order.order_number } }"
    class="block space-y-4 rounded-xl border border-gray-200 bg-white p-4 transition hover:border-indigo-400 focus-visible:outline-2 focus-visible:outline-indigo-500 sm:p-5 dark:border-zinc-700 dark:bg-zinc-900"
  >
    <div class="flex flex-col justify-between gap-3 sm:flex-row">
      <div class="min-w-0 space-y-1">
        <h2 class="break-all font-bold">訂單 {{ order.order_number }}</h2>
        <p class="text-sm text-gray-500 dark:text-gray-400">
          建立時間：{{ formatUtcIsoToTpeDateTime(order.created_at) }}
        </p>
      </div>
      <div class="flex shrink-0 items-start gap-2 text-sm">
        <span
          class="rounded-full bg-indigo-100 px-3 py-1 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200"
        >
          {{ shopOrderStatusLabels[order.status] }}
        </span>
        <span
          v-if="order.status !== 'cancelled' && order.status !== 'expired'"
          class="rounded-full bg-gray-100 px-3 py-1 dark:bg-zinc-800"
          >{{ shopFulfilmentLabels[order.fulfilment_status] }}</span
        >
      </div>
    </div>
    <div class="flex flex-wrap items-end justify-between gap-3">
      <p class="min-w-0 break-words">
        {{ order.summary }}<span v-if="order.item_count > 1"> 等 {{ order.item_count }} 件</span>
      </p>
      <p class="shrink-0 font-bold">總計 {{ formatShopPrice(order.total) }}</p>
    </div>
    <p v-if="order.status === 'pending_payment'" class="text-sm text-amber-800 dark:text-amber-300">
      付款期限：{{ formatUtcIsoToTpeDateTime(order.payment_deadline) }}
    </p>
  </RouterLink>
</template>
