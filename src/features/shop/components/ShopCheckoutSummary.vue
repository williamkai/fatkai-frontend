<script setup lang="ts">
import type { CheckoutPreviewRead, UnpurchasableVariant } from '../types'
import { formatShopPrice } from '../utils/formatShopPrice'

defineProps<{
  preview: CheckoutPreviewRead | null
  loading: boolean
  hasMethod: boolean
  unavailableVariants: UnpurchasableVariant[]
}>()
</script>

<template>
  <aside
    class="space-y-4 rounded-xl border border-gray-200 bg-white p-5 dark:border-zinc-700 dark:bg-zinc-900"
    aria-label="訂單摘要"
    :aria-busy="loading"
  >
    <h2 class="text-lg font-bold">訂單摘要</h2>
    <p v-if="loading" role="status">正在更新訂單金額...</p>
    <ul
      v-if="unavailableVariants.length"
      class="space-y-2 text-sm text-red-600 dark:text-red-400"
      aria-label="無法購買的商品"
    >
      <li v-for="variant in unavailableVariants" :key="variant.variant_id">
        {{ variant.product_name ?? `商品規格 #${variant.variant_id}` }} {{ variant.variant_name }}
      </li>
    </ul>
    <template v-if="preview">
      <ul class="space-y-3">
        <li
          v-for="line in preview.lines"
          :key="line.variant_id"
          class="flex justify-between gap-3 text-sm"
        >
          <span
            >{{ line.product_name }}／{{ line.variant_name
            }}<span class="block text-gray-500 dark:text-gray-400"
              >{{ formatShopPrice(line.unit_price) }} × {{ line.quantity }}</span
            ></span
          ><span class="whitespace-nowrap">{{ formatShopPrice(line.line_total) }}</span>
        </li>
      </ul>
      <dl class="space-y-2 border-t border-gray-200 pt-4 dark:border-zinc-700" aria-live="polite">
        <div class="flex justify-between gap-3">
          <dt>商品小計</dt>
          <dd>{{ formatShopPrice(preview.subtotal) }}</dd>
        </div>
        <div v-if="hasMethod && preview.shipping_fee !== null" class="flex justify-between gap-3">
          <dt>運費</dt>
          <dd>{{ formatShopPrice(preview.shipping_fee) }}</dd>
        </div>
        <div
          v-if="hasMethod && preview.total !== null"
          class="flex justify-between gap-3 text-lg font-bold"
        >
          <dt>總計</dt>
          <dd>{{ formatShopPrice(preview.total) }}</dd>
        </div>
      </dl>
    </template>
    <p v-if="!hasMethod" class="text-sm text-gray-500 dark:text-gray-400">請先選擇貨運方式</p>
    <RouterLink
      to="/shop/cart"
      class="inline-block text-sm font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
      >返回購物車調整商品與數量</RouterLink
    >
    <slot />
  </aside>
</template>
