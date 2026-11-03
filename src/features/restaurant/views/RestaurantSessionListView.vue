<script setup lang="ts">
import RestaurantSessionCard from '../components/RestaurantSessionCard.vue'
import { useRestaurantSessions } from '../composables/useRestaurantSessions'
import { useNowTicker } from '../composables/useNowTicker'
import { useMyCarts } from '../composables/useMyCarts'
import { MEAL_SESSION_PAGE_SIZE } from '../constants/mealSession'
import { cartRemainingMs, findSessionCart, formatCartCountdown } from '../utils/cart'

const { sessions, total, isLoading, loadError, queryParams, fetchData, changePage } =
  useRestaurantSessions()
const { now } = useNowTicker()
const { data: carts, loadError: cartsError } = useMyCarts(now, { silent: true })
function badgeFor(sessionId: number): string | null {
  if (cartsError.value) return null
  const cart = findSessionCart(carts.value, sessionId)
  if (!cart || cartRemainingMs(cart.expires_at, now.value) <= 0) return null
  return `購物車 ${cart.total_quantity} 份．剩 ${formatCartCountdown(cart.expires_at, now.value)}`
}
</script>

<template>
  <div class="flex min-w-0 flex-col gap-4">
    <BasePageHeader title="餐廳點餐" icon="🍱" theme="orange" />
    <div class="relative min-h-60 min-w-0">
      <BaseLoading :active="isLoading" theme="orange" />
      <BaseLoadError v-if="!isLoading && loadError" @retry="fetchData" />
      <BaseEmptyState
        v-else-if="!isLoading && sessions.length === 0"
        title="目前沒有開放訂購的餐次"
      />
      <div v-else-if="!isLoading" class="grid grid-cols-1 gap-4 md:grid-cols-2">
        <RestaurantSessionCard
          v-for="session in sessions"
          :key="session.id"
          :session="session"
          :cart-badge="badgeFor(session.id)"
        />
      </div>
    </div>
    <BasePagination
      v-if="!isLoading && !loadError && total > (queryParams.per_page ?? MEAL_SESSION_PAGE_SIZE)"
      :total="total"
      :page-size="queryParams.per_page ?? MEAL_SESSION_PAGE_SIZE"
      :current-page="queryParams.page ?? 1"
      theme="orange"
      @change="changePage"
    />
  </div>
</template>
