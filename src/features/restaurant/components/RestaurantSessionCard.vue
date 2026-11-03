<script setup lang="ts">
import type { CustomerMealSessionRead } from '../types'
import RestaurantSessionInfo from './RestaurantSessionInfo.vue'

defineProps<{ session: CustomerMealSessionRead; cartBadge?: string | null }>()
</script>

<template>
  <RouterLink
    :to="{ name: 'restaurant-session-menu', params: { id: session.id } }"
    class="block min-w-0 rounded-2xl border border-gray-200 bg-white p-4 shadow-sm transition hover:border-orange-400 focus-visible:outline-2 focus-visible:outline-orange-500 dark:border-zinc-700 dark:bg-zinc-900"
  >
    <RestaurantSessionInfo :session="session" />
    <p v-if="cartBadge" class="mt-2 text-sm font-semibold text-orange-700 dark:text-orange-300">
      {{ cartBadge }}
    </p>
  </RouterLink>
</template>
