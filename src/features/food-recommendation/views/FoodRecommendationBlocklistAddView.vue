<script setup lang="ts">
import { isIconImageUrlString } from '@/core/utils/iconDisplay'
import {
  fallbackToDefaultFoodIcon,
  foodDisplayIcon,
} from '@/features/food-library/utils/foodDisplay'
import { useRecommendationBlocklistSearch } from '../composables/useRecommendationBlocklistSearch'

const {
  isLoading,
  loadError,
  fetchData,
  foodList,
  total,
  queryParams,
  hasKeyword,
  onKeywordInput,
  clearKeyword,
  changePage,
  isAdded,
  addingId,
  isOffline,
  addToBlocklist,
} = useRecommendationBlocklistSearch()

const isFoodImageUrl = (imageUrl: string | null | undefined): boolean =>
  isIconImageUrlString(foodDisplayIcon(imageUrl))
</script>

<template>
  <div class="mx-auto max-w-4xl space-y-6 pb-10">
    <BasePageHeader
      title="新增推薦黑名單"
      subtitle="搜尋公開食物，加入後不會再出現在食物推薦中"
      icon="/images/food-recommendation/blocklist.png"
      theme="indigo"
      layout="center"
    />

    <div class="flex items-center justify-between">
      <RouterLink
        :to="{ name: 'FoodRecommendationBlocklist' }"
        data-test="back-to-blocklist"
        class="text-sm font-bold text-indigo-600 hover:underline dark:text-indigo-400"
      >
        ← 回到黑名單
      </RouterLink>
    </div>

    <el-alert
      v-if="isOffline"
      type="warning"
      title="目前離線，連線後才能加入黑名單"
      :closable="false"
      show-icon
    />

    <div class="relative">
      <input
        :value="queryParams.keyword || ''"
        type="text"
        aria-label="搜尋要加入黑名單的食物"
        placeholder="搜尋食物名稱（如：生雞蛋）"
        class="block w-full rounded-xl border-none bg-gray-100 py-2.5 pl-4 pr-10 text-sm font-medium text-gray-900 placeholder-gray-400 focus:bg-white focus:ring-2 focus:ring-indigo-500 dark:bg-zinc-800 dark:text-white dark:focus:bg-zinc-900"
        data-test="blocklist-search"
        @input="onKeywordInput(($event.target as HTMLInputElement).value)"
      />
      <button
        v-if="queryParams.keyword"
        type="button"
        aria-label="清除搜尋"
        class="absolute right-3 top-1/2 flex h-6 w-6 -translate-y-1/2 items-center justify-center rounded-full bg-gray-200 text-gray-500 hover:text-red-500 dark:bg-zinc-700"
        @click="clearKeyword"
      >
        <el-icon class="text-xs"><i-ep-close /></el-icon>
      </button>
    </div>

    <BaseLoading :active="isLoading" theme="indigo" />

    <BaseEmptyState
      v-if="!hasKeyword"
      icon="/images/food-recommendation/blocklist.png"
      title="輸入關鍵字開始搜尋"
      description="找到不想再被推薦的食物，按「加入黑名單」即可"
    />

    <BaseLoadError v-else-if="!isLoading && loadError" @retry="fetchData" />
    <BaseEmptyState
      v-else-if="!isLoading && foodList.length === 0"
      icon="/images/food-recommendation/blocklist.png"
      title="找不到相關食物"
      description="黑名單只收公開食物，試試看不同的關鍵字"
    />

    <template v-if="hasKeyword && foodList.length > 0">
      <ul class="space-y-3" aria-label="搜尋結果">
        <li
          v-for="food in foodList"
          :key="food.id"
          class="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3 dark:border-zinc-700 dark:bg-zinc-900"
          :data-test="`food-${food.id}`"
        >
          <div
            class="flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-gray-50 dark:bg-zinc-800"
          >
            <img
              loading="lazy"
              decoding="async"
              v-if="isFoodImageUrl(food.image_url)"
              :src="foodDisplayIcon(food.image_url)"
              alt=""
              class="h-full w-full object-cover"
              @error="fallbackToDefaultFoodIcon"
            />
            <span v-else class="text-2xl">{{ foodDisplayIcon(food.image_url) }}</span>
          </div>
          <div class="min-w-0 flex-1">
            <FoodNameBrandStack
              :name="food.name"
              :brand="food.brand"
              tag-class="font-bold text-slate-800 dark:text-gray-100 leading-snug"
            />
            <p class="truncate text-xs text-slate-500 dark:text-gray-400">
              {{ food.serving_amount }}{{ food.serving_unit }} · {{ food.calories }} kcal
            </p>
          </div>
          <el-button
            v-if="!isAdded(food.id)"
            size="small"
            type="primary"
            plain
            :loading="addingId === food.id"
            :disabled="addingId !== null || isOffline"
            :data-test="`add-${food.id}`"
            @click="addToBlocklist(food)"
          >
            加入黑名單
          </el-button>
          <span
            v-else
            class="shrink-0 text-xs font-bold text-emerald-600 dark:text-emerald-400"
            :data-test="`added-${food.id}`"
          >
            已加入
          </span>
        </li>
      </ul>

      <BasePagination
        :total="total"
        :page-size="queryParams.per_page ?? 12"
        :current-page="queryParams.page ?? 1"
        theme="indigo"
        @change="changePage"
      />
    </template>
  </div>
</template>
