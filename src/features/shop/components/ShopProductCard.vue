<script setup lang="ts">
import { resolveApiUrl } from '@/core/utils/url'
import type { ProductPublicListRead, ShopViewMode } from '../types'
import { formatShopPrice } from '../utils/formatShopPrice'

withDefaults(defineProps<{ product: ProductPublicListRead; mode?: ShopViewMode }>(), {
  mode: 'card',
})
const emit = defineEmits<{ (e: 'add', product: ProductPublicListRead): void }>()
</script>

<template>
  <article
    class="h-full overflow-hidden rounded-xl border border-gray-200 bg-white dark:border-zinc-700 dark:bg-zinc-900"
    :class="mode === 'list' ? 'flex items-center gap-3 p-3 sm:gap-5' : 'flex flex-col'"
  >
    <RouterLink
      :to="{ name: 'ShopProductDetail', params: { id: product.id } }"
      :aria-label="`查看商品：${product.name}`"
      class="block shrink-0 overflow-hidden bg-gray-50 focus-visible:outline-2 focus-visible:outline-indigo-500 dark:bg-zinc-800"
      :class="mode === 'list' ? 'h-20 w-20 rounded-lg sm:h-24 sm:w-24' : 'aspect-square'"
    >
      <img
        v-if="product.cover_image_url"
        :src="resolveApiUrl(product.cover_image_url)"
        :alt="`${product.name} 的封面`"
        loading="lazy"
        class="h-full w-full object-cover"
      />
      <div
        v-else
        class="flex h-full items-center justify-center p-2 text-center text-xs text-gray-500 dark:text-gray-400"
      >
        暫無商品圖片
      </div>
    </RouterLink>
    <div :class="mode === 'list' ? 'min-w-0 flex-1 space-y-1' : 'flex flex-1 flex-col gap-2 p-3'">
      <p class="text-xs text-gray-500 dark:text-gray-400">
        {{ product.category_name
        }}<span v-if="mode === 'list' || product.variants.length > 1">
          · {{ product.variants.length }} 種規格</span
        >
      </p>
      <h2 class="line-clamp-2 break-words font-bold text-gray-900 dark:text-gray-100">
        <RouterLink
          :to="{ name: 'ShopProductDetail', params: { id: product.id } }"
          class="hover:text-indigo-600 focus-visible:outline-2 focus-visible:outline-indigo-500 dark:hover:text-indigo-400"
          >{{ product.name }}</RouterLink
        >
      </h2>
      <p
        v-if="mode === 'list'"
        class="line-clamp-2 break-words text-xs text-gray-500 sm:text-sm dark:text-gray-400"
      >
        {{ product.description }}
      </p>
      <div v-if="mode === 'card'" class="mt-auto space-y-2 pt-1">
        <p class="font-semibold text-indigo-600 dark:text-indigo-400">
          {{ formatShopPrice(product.min_price)
          }}<span v-if="product.has_multiple_prices"> 起</span>
        </p>
        <button
          type="button"
          :disabled="!product.variants.length"
          :aria-label="`將 ${product.name} 加入購物車`"
          class="w-full rounded-lg bg-indigo-600 px-2 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-50"
          @click="emit('add', product)"
        >
          加入購物車
        </button>
      </div>
    </div>
    <div v-if="mode === 'list'" class="shrink-0 space-y-2 text-right">
      <p class="text-sm font-semibold text-indigo-600 sm:text-base dark:text-indigo-400">
        {{ formatShopPrice(product.min_price) }}<span v-if="product.has_multiple_prices"> 起</span>
      </p>
      <button
        type="button"
        :disabled="!product.variants.length"
        :aria-label="`將 ${product.name} 加入購物車`"
        class="rounded-lg bg-indigo-600 px-2 py-2 text-xs font-semibold text-white hover:bg-indigo-700 disabled:opacity-50 sm:px-3 sm:text-sm"
        @click="emit('add', product)"
      >
        加入購物車
      </button>
    </div>
  </article>
</template>
