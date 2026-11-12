<script setup lang="ts">
import BaseLoadError from '@/components/Base/BaseLoadError.vue'
import ShopCartItems from './ShopCartItems.vue'
import { useShopCart } from '../composables/useShopCart'
import { formatShopPrice } from '../utils/formatShopPrice'

const {
  rows,
  subtotal,
  totalQuantity,
  addRevision,
  isLoading,
  loadError,
  drawerVisible,
  refresh,
  setQuantity,
  remove,
} = useShopCart()
</script>

<template>
  <slot />
  <button
    type="button"
    class="app-fab-solid"
    :aria-label="`開啟購物車，共 ${totalQuantity} 件`"
    :aria-expanded="drawerVisible"
    @click="drawerVisible = true"
  >
    <img src="/images/shop/shopping-cart.png" alt="" class="h-8 w-8" />
    <span
      v-if="totalQuantity > 0"
      :key="addRevision"
      class="absolute -right-1 -top-2 min-w-6 rounded-full bg-indigo-600 px-1.5 py-0.5 text-xs font-bold text-white"
      :class="addRevision > 0 && 'shop-cart-bump'"
      aria-live="polite"
      >{{ totalQuantity }}</span
    >
  </button>
  <ElDrawer
    v-model="drawerVisible"
    title="購物車"
    direction="rtl"
    size="100%"
    class="max-w-full bg-gray-50! lg:max-w-120 dark:bg-zinc-950!"
    destroy-on-close
  >
    <div class="space-y-4 text-gray-900 dark:text-gray-100" :aria-busy="isLoading">
      <p v-if="isLoading" role="status" class="text-sm text-gray-500 dark:text-gray-400">
        正在更新商品價格...
      </p>
      <BaseLoadError v-else-if="loadError" message="購物車暫時無法更新，請重試" @retry="refresh" />
      <template v-if="rows.length">
        <ShopCartItems :rows="rows" compact @quantity="setQuantity" @remove="remove" />
        <p class="flex justify-between font-bold">
          <span>商品小計</span
          ><span>{{ isLoading || loadError ? '待更新' : formatShopPrice(subtotal) }}</span>
        </p>
        <p class="text-xs text-gray-500 dark:text-gray-400">已下架的商品不計入小計。</p>
        <RouterLink
          to="/shop/cart"
          class="block rounded-xl bg-indigo-600 px-4 py-3 text-center font-semibold text-white"
          @click="drawerVisible = false"
          >查看購物車</RouterLink
        >
      </template>
      <div v-else class="space-y-4 py-12 text-center">
        <p>購物車還是空的</p>
        <RouterLink
          to="/shop"
          class="font-semibold text-indigo-600 dark:text-indigo-400"
          @click="drawerVisible = false"
          >前往商品目錄</RouterLink
        >
      </div>
    </div>
  </ElDrawer>
</template>

<style scoped>
.shop-cart-bump {
  animation: shop-cart-bump 0.35s ease-out;
}
@keyframes shop-cart-bump {
  0%,
  100% {
    transform: scale(1);
  }
  45% {
    transform: scale(1.35);
  }
}
@media (prefers-reduced-motion: reduce) {
  .shop-cart-bump {
    animation: none;
  }
}
</style>
