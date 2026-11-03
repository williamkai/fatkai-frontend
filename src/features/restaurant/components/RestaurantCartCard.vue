<script setup lang="ts">
import type { CartRead } from '../types'
import { formatCartCountdown, isCartUrgent } from '../utils/cart'
import RestaurantSessionInfo from './RestaurantSessionInfo.vue'

defineProps<{ cart: CartRead; now: number }>()
</script>

<template>
  <article
    class="flex min-w-0 flex-col gap-3 rounded-2xl border border-gray-200 bg-white p-4 dark:border-zinc-700 dark:bg-zinc-900"
  >
    <RestaurantSessionInfo :session="cart.meal_session" />
    <p :class="{ 'text-red-600': isCartUrgent(cart.expires_at, now) }">
      保留剩 {{ formatCartCountdown(cart.expires_at, now) }}
    </p>
    <ul class="flex flex-col gap-1">
      <li v-for="item in cart.items" :key="item.meal_session_item_id" class="break-words">
        {{ item.name }} × {{ item.quantity }} 份
      </li>
    </ul>
    <p class="font-bold">金額合計 ${{ cart.total_amount }}</p>
    <RouterLink
      class="self-start font-semibold text-orange-700 hover:underline dark:text-orange-300"
      :to="{ name: 'restaurant-session-menu', params: { id: cart.meal_session.id } }"
      >前往菜單修改</RouterLink
    >
  </article>
</template>
