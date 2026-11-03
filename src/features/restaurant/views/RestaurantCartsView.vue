<script setup lang="ts">
import RestaurantCartCard from '../components/RestaurantCartCard.vue'
import { useMyCarts } from '../composables/useMyCarts'
import { useNowTicker } from '../composables/useNowTicker'

const { now } = useNowTicker()
const { data, isLoading, loadError, fetchData } = useMyCarts(now)
</script>

<template>
  <div class="flex min-w-0 flex-col gap-4">
    <BasePageHeader title="我的購物車" icon="🍱" theme="orange" />
    <div class="relative min-h-60 min-w-0">
      <BaseLoading :active="isLoading" theme="orange" />
      <BaseLoadError v-if="!isLoading && loadError" @retry="fetchData" />
      <div v-else-if="!isLoading && data" class="flex min-w-0 flex-col gap-4">
        <p>
          購物車 {{ data.active_cart_count }}／{{ data.max_active_carts }} 台．份數
          {{ data.total_quantity }}／{{ data.max_total_quantity }} 份
        </p>
        <BaseEmptyState v-if="data.carts.length === 0" title="目前沒有保留中的購物車" />
        <div v-else class="grid min-w-0 grid-cols-1 gap-4 md:grid-cols-2">
          <RestaurantCartCard v-for="cart in data.carts" :key="cart.id" :cart="cart" :now="now" />
        </div>
      </div>
    </div>
  </div>
</template>
