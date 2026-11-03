<script setup lang="ts">
import RestaurantMenuEntryCard from '../components/RestaurantMenuEntryCard.vue'
import RestaurantCartBar from '../components/RestaurantCartBar.vue'
import RestaurantCartDrawer from '../components/RestaurantCartDrawer.vue'
import RestaurantSessionInfo from '../components/RestaurantSessionInfo.vue'
import { parseResourceRouteId } from '@/core/utils/routeId'
import { useNowTicker } from '../composables/useNowTicker'
import { useRestaurantSessionCart } from '../composables/useRestaurantSessionCart'
import { useRestaurantSessionMenu } from '../composables/useRestaurantSessionMenu'
import type { CustomerMenuEntryRead } from '../types'
import {
  cartAdditionBlock,
  cartItemQuantity,
  isSessionAccepting,
  maxCartItemQuantity,
} from '../utils/cart'

const route = useRoute()
const sessionId = computed<number | null>(() => parseResourceRouteId(route.params.id))
const { now } = useNowTicker()
const { menu, isLoading, notFound, loadError, fetchData, reload } = useRestaurantSessionMenu()
const {
  data: carts,
  cart,
  isLoading: cartsLoading,
  isSubmitting,
  controlVersion,
  loadError: cartsError,
  expired,
  fetchData: fetchCarts,
  setQuantity,
} = useRestaurantSessionCart(sessionId, { now, reloadMenu: reload, menuNotFound: notFound })
const drawerOpen = ref(false)
const cartControlsDisabled = computed<boolean>(
  () => isSubmitting.value || cartsLoading.value || cartsError.value || carts.value === null,
)
const cartLimitReached = computed<boolean>(
  () =>
    !!carts.value && !cart.value && carts.value.active_cart_count >= carts.value.max_active_carts,
)
function quantityFor(entry: CustomerMenuEntryRead): number {
  return cartItemQuantity(cart.value, entry.id)
}
function blockFor(entry: CustomerMenuEntryRead): string | null {
  return menu.value && carts.value
    ? cartAdditionBlock(menu.value, entry, carts.value, now.value).reason
    : null
}
function maxFor(entry: CustomerMenuEntryRead): number {
  const quantity = quantityFor(entry)
  if (
    !menu.value ||
    !carts.value ||
    cartAdditionBlock(menu.value, entry, carts.value, now.value).blocked
  )
    return quantity
  return maxCartItemQuantity(entry, quantity, carts.value)
}
watch(cart, (value) => {
  if (!value) drawerOpen.value = false
})
</script>

<template>
  <div class="flex min-w-0 flex-col gap-4" :class="{ 'pb-36 lg:pb-24': cart && menu }">
    <BasePageHeader title="餐次菜單" icon="🍱" theme="orange" />
    <RouterLink
      :to="{ name: 'restaurant-sessions' }"
      class="self-start text-orange-700 hover:underline dark:text-orange-300"
      >← 返回餐次列表</RouterLink
    >
    <div class="relative min-h-60 min-w-0">
      <BaseLoading :active="isLoading" theme="orange" />
      <BaseEmptyState v-if="!isLoading && notFound" title="訂購餐次不存在或未開放">
      </BaseEmptyState>
      <div v-if="!isLoading && notFound" class="text-center">
        <RouterLink
          :to="{ name: 'restaurant-sessions' }"
          class="inline-block rounded-lg bg-orange-600 px-4 py-2 font-bold text-white hover:bg-orange-700"
          >回餐次列表</RouterLink
        >
      </div>
      <BaseLoadError v-if="!isLoading && loadError" @retry="fetchData" />
      <div v-if="!isLoading && menu" class="flex min-w-0 flex-col gap-4">
        <section
          class="min-w-0 rounded-2xl border border-gray-200 bg-white p-4 dark:border-zinc-700 dark:bg-zinc-900"
        >
          <RestaurantSessionInfo :session="menu" />
        </section>
        <el-alert
          v-if="!isSessionAccepting(menu, now)"
          title="本餐次已停止接單"
          type="warning"
          :closable="false"
        />
        <el-alert
          v-if="expired"
          title="購物車已到期，保留的份數已釋放"
          type="warning"
          :closable="false"
        />
        <div
          v-if="cartsError"
          role="alert"
          class="flex flex-wrap items-center gap-2 rounded-lg bg-red-50 p-3 text-red-700"
        >
          <span>讀取購物車失敗</span
          ><button class="underline" type="button" @click="fetchCarts">重試</button>
        </div>
        <p
          v-if="cartLimitReached && carts && !cartsError"
          class="rounded-lg bg-orange-50 p-3 text-orange-800"
        >
          你已有 {{ carts.active_cart_count }} 台保留中的購物車（上限
          {{ carts.max_active_carts }} 台），要在這一餐加入，請先到「<RouterLink
            class="underline"
            :to="{ name: 'restaurant-carts' }"
            >我的購物車</RouterLink
          >」移除其他購物車
        </p>
        <BaseEmptyState v-if="menu.items.length === 0" title="目前沒有菜色" />
        <div v-else class="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <RestaurantMenuEntryCard
            v-for="entry in menu.items"
            :key="entry.id"
            :entry="entry"
            :quantity="quantityFor(entry)"
            :max-quantity="maxFor(entry)"
            :block-reason="blockFor(entry)"
            :disabled="cartControlsDisabled"
            :reset-key="controlVersion"
            @update:quantity="setQuantity(entry.id, $event)"
          />
        </div>
      </div>
    </div>
    <template v-if="cart && menu && !notFound">
      <RestaurantCartBar :cart="cart" :now="now" @open="drawerOpen = true" />
      <RestaurantCartDrawer
        v-if="carts"
        v-model:visible="drawerOpen"
        :cart="cart"
        :carts="carts"
        :menu="menu"
        :now="now"
        :disabled="cartControlsDisabled"
        :reset-key="controlVersion"
        @update:quantity="setQuantity"
      />
    </template>
  </div>
</template>
