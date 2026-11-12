<script setup lang="ts">
import BaseLoadError from '@/components/Base/BaseLoadError.vue'
import ShopCartItems from '../components/ShopCartItems.vue'
import { useShopCart } from '../composables/useShopCart'
import { formatShopPrice } from '../utils/formatShopPrice'

const { rows, subtotal, isLoading, loadError, refresh, setQuantity, remove, clearCart } =
  useShopCart(true)
</script>

<template>
  <div class="mx-auto max-w-6xl space-y-6 pb-10 text-gray-900 dark:text-gray-100">
    <header class="flex items-center justify-between gap-4">
      <h1 class="flex items-center gap-3 text-2xl font-bold">
        <img src="/images/shop/shopping-cart.png" alt="" class="h-9 w-9" />購物車
      </h1>
      <RouterLink
        to="/shop"
        class="font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
        >繼續購物</RouterLink
      >
    </header>
    <p v-if="isLoading" role="status" class="text-sm text-gray-500 dark:text-gray-400">
      正在更新商品價格...
    </p>
    <BaseLoadError v-else-if="loadError" message="購物車暫時無法更新，請重試" @retry="refresh" />
    <div
      v-if="rows.length"
      class="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_18rem]"
      :aria-busy="isLoading"
    >
      <ShopCartItems :rows="rows" @quantity="setQuantity" @remove="remove" />
      <aside
        class="space-y-4 rounded-xl border border-gray-200 bg-white p-5 dark:border-zinc-700 dark:bg-zinc-900"
        aria-label="購物車總計"
      >
        <p class="flex justify-between gap-3 font-bold">
          <span>商品小計</span
          ><span>{{ isLoading || loadError ? '待更新' : formatShopPrice(subtotal) }}</span>
        </p>
        <p class="text-xs text-gray-500 dark:text-gray-400">已下架的商品不計入小計。</p>
        <button
          type="button"
          disabled
          aria-describedby="shop-checkout-note"
          class="w-full cursor-not-allowed rounded-lg bg-gray-200 px-4 py-3 font-semibold text-gray-500 dark:bg-zinc-700 dark:text-gray-400"
        >
          去結帳
        </button>
        <p id="shop-checkout-note" class="text-center text-sm text-gray-500 dark:text-gray-400">
          結帳功能即將開放
        </p>
        <button
          type="button"
          class="w-full py-2 text-sm text-red-600 hover:underline dark:text-red-400"
          @click="clearCart"
        >
          清空購物車
        </button>
      </aside>
    </div>
    <div v-else class="space-y-4 rounded-xl bg-white py-16 text-center dark:bg-zinc-900">
      <p>購物車還是空的</p>
      <RouterLink to="/shop" class="font-semibold text-indigo-600 dark:text-indigo-400"
        >前往商品目錄</RouterLink
      >
    </div>
  </div>
</template>
