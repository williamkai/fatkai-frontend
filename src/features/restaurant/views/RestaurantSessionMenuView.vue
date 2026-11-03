<script setup lang="ts">
import RestaurantMenuEntryCard from '../components/RestaurantMenuEntryCard.vue'
import RestaurantSessionInfo from '../components/RestaurantSessionInfo.vue'
import { useRestaurantSessionMenu } from '../composables/useRestaurantSessionMenu'

const { menu, isLoading, notFound, loadError, fetchData } = useRestaurantSessionMenu()
</script>

<template>
  <div class="flex min-w-0 flex-col gap-4">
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
          v-if="!menu.is_accepting_orders"
          title="本餐次已停止接單"
          type="warning"
          :closable="false"
        />
        <BaseEmptyState v-if="menu.items.length === 0" title="目前沒有菜色" />
        <div v-else class="grid min-w-0 grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          <RestaurantMenuEntryCard v-for="entry in menu.items" :key="entry.id" :entry="entry" />
        </div>
      </div>
    </div>
  </div>
</template>
