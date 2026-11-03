<script setup lang="ts">
import RestaurantSessionCard from '../components/RestaurantSessionCard.vue'
import { useRestaurantSessions } from '../composables/useRestaurantSessions'
import { MEAL_SESSION_PAGE_SIZE } from '../constants/mealSession'

const { sessions, total, isLoading, loadError, queryParams, fetchData, changePage } =
  useRestaurantSessions()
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
        <RestaurantSessionCard v-for="session in sessions" :key="session.id" :session="session" />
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
