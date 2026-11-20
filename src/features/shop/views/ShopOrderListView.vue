<script setup lang="ts">
import BaseEmptyState from '@/components/Base/BaseEmptyState.vue'
import BaseLoadError from '@/components/Base/BaseLoadError.vue'
import BaseLoading from '@/components/Base/BaseLoading.vue'
import BasePagination from '@/components/Base/BasePagination.vue'
import ShopOrderCard from '../components/ShopOrderCard.vue'
import { useShopOrderList } from '../composables/useShopOrderList'
import type { OrderStatus } from '../types/checkout'
import { shopOrderStatusLabels } from '../utils/shopOrderLabels'

const { orders, total, isLoading, loadError, queryParams, fetchOrders, changePage, setStatus } =
  useShopOrderList()
const statuses: OrderStatus[] = ['pending_payment', 'paid', 'cancelled', 'expired']
</script>

<template>
  <div class="mx-auto max-w-4xl space-y-5 pb-10 text-gray-900 dark:text-gray-100">
    <header class="flex flex-wrap items-center justify-between gap-3">
      <h1 class="flex items-center gap-2 text-xl font-bold sm:text-2xl">
        <img src="/images/shop/checklist.png" alt="" class="h-8 w-8" />我的訂單
      </h1>
      <RouterLink to="/shop" class="font-semibold text-indigo-600 dark:text-indigo-400"
        >前往商品目錄</RouterLink
      >
    </header>
    <div role="group" aria-label="訂單狀態篩選" class="flex gap-2 overflow-x-auto pb-2">
      <button
        v-for="status in [undefined, ...statuses]"
        :key="status ?? 'all'"
        type="button"
        :aria-pressed="queryParams.status === status"
        class="shrink-0 rounded-lg border px-4 py-2 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-indigo-500"
        :class="
          queryParams.status === status
            ? 'border-indigo-600 bg-indigo-600 text-white'
            : 'border-gray-200 bg-white text-gray-600 dark:border-zinc-700 dark:bg-zinc-900 dark:text-gray-300'
        "
        @click="setStatus(status)"
      >
        {{ status ? shopOrderStatusLabels[status] : '全部' }}
      </button>
    </div>
    <div class="relative min-h-60" :aria-busy="isLoading">
      <BaseLoading :active="isLoading" />
      <BaseLoadError
        v-if="!isLoading && loadError"
        message="訂單載入失敗，請重試"
        @retry="fetchOrders"
      />
      <div v-else-if="!isLoading && orders.length === 0" class="space-y-4 text-center">
        <BaseEmptyState title="目前沒有訂單" description="可以切換狀態，或前往商品目錄逛逛" />
        <RouterLink
          to="/shop"
          class="inline-block font-semibold text-indigo-600 dark:text-indigo-400"
          >前往商品目錄</RouterLink
        >
      </div>
      <ul v-else-if="!isLoading" class="space-y-4" aria-label="我的訂單">
        <li v-for="order in orders" :key="order.order_number"><ShopOrderCard :order="order" /></li>
      </ul>
    </div>
    <BasePagination
      v-if="!isLoading && !loadError && total > 0"
      :total="total"
      :page-size="queryParams.per_page"
      :current-page="queryParams.page"
      @change="changePage"
    />
  </div>
</template>
