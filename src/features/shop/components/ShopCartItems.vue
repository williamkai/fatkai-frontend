<script setup lang="ts">
import { resolveApiUrl } from '@/core/utils/url'
import type { ShopCartRow } from '../types'
import { formatShopPrice } from '../utils/formatShopPrice'

withDefaults(defineProps<{ rows: ShopCartRow[]; compact?: boolean }>(), { compact: false })
const emit = defineEmits<{
  (e: 'quantity', variantId: number, quantity: number | undefined): void
  (e: 'remove', variantId: number): void
}>()
</script>

<template>
  <ul class="space-y-3" aria-label="購物車商品">
    <li
      v-for="row in rows"
      :key="row.variantId"
      class="rounded-xl border border-gray-200 bg-white p-4 dark:border-zinc-700 dark:bg-zinc-900"
      :class="
        !compact && 'md:grid md:grid-cols-[minmax(0,1fr)_10rem_8rem_4rem] md:items-center md:gap-5'
      "
    >
      <div class="flex min-w-0 gap-3">
        <img
          v-if="row.variant?.cover_image_url"
          :src="resolveApiUrl(row.variant.cover_image_url)"
          :alt="`${row.variant.product_name} 的封面`"
          class="h-16 w-16 shrink-0 rounded-lg object-cover"
          loading="lazy"
        />
        <div
          v-else
          class="flex h-16 w-16 shrink-0 items-center justify-center rounded-lg bg-gray-100 text-center text-xs text-gray-500 dark:bg-zinc-800 dark:text-gray-400"
        >
          暫無圖片
        </div>
        <div class="min-w-0 space-y-1">
          <RouterLink
            v-if="row.variant"
            :to="{ name: 'ShopProductDetail', params: { id: row.variant.product_id } }"
            class="break-words font-semibold text-gray-900 hover:text-indigo-600 dark:text-gray-100 dark:hover:text-indigo-400"
            >{{ row.variant.product_name }}</RouterLink
          >
          <p v-else class="font-semibold text-gray-900 dark:text-gray-100">
            {{ row.status === 'pending' ? '商品資料待更新' : '商品已不存在' }}
          </p>
          <p v-if="row.variant" class="break-words text-sm text-gray-500 dark:text-gray-400">
            {{ row.variant.name }}
          </p>
          <p
            v-if="row.status === 'unavailable'"
            class="text-sm font-semibold text-red-600 dark:text-red-400"
          >
            已下架
          </p>
          <p v-else-if="row.status === 'pending'" class="text-sm text-gray-500 dark:text-gray-400">
            價格與上架狀態待更新
          </p>
          <p v-else-if="row.variant" class="text-sm text-gray-600 dark:text-gray-300">
            單價 {{ formatShopPrice(row.variant.price) }}
          </p>
        </div>
      </div>
      <div class="mt-3 flex items-center gap-3" :class="!compact && 'md:mt-0'">
        <ElInputNumber
          :model-value="row.quantity"
          :min="1"
          :max="99"
          :precision="0"
          size="small"
          :aria-label="`${row.variant?.product_name ?? '商品'} ${row.variant?.name ?? ''} 數量`"
          @update:model-value="emit('quantity', row.variantId, $event ?? 1)"
        />
        <button
          v-if="compact"
          type="button"
          :aria-label="`移除 ${row.variant?.product_name ?? '商品'} ${row.variant?.name ?? ''}`"
          class="ml-auto text-sm text-red-600 hover:underline dark:text-red-400"
          @click="emit('remove', row.variantId)"
        >
          移除
        </button>
      </div>
      <p
        v-if="!compact"
        class="mt-3 text-sm font-semibold text-gray-900 md:mt-0 md:text-right dark:text-gray-100"
      >
        小計
        {{
          row.status === 'available' && row.variant
            ? formatShopPrice(row.variant.price * row.quantity)
            : '—'
        }}
      </p>
      <button
        v-if="!compact"
        type="button"
        :aria-label="`移除 ${row.variant?.product_name ?? '商品'} ${row.variant?.name ?? ''}`"
        class="mt-3 text-sm text-red-600 hover:underline md:mt-0 dark:text-red-400"
        @click="emit('remove', row.variantId)"
      >
        移除
      </button>
    </li>
  </ul>
</template>
