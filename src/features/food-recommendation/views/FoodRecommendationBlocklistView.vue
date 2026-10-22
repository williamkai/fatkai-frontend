<script setup lang="ts">
import { BLOCKLIST_BATCH_MAX } from '../constants'
import { useRecommendationBlocklist } from '../composables/useRecommendationBlocklist'

const {
  isLoading,
  loadError,
  fetchData,
  list,
  total,
  queryParams,
  changePage,
  selectedIds,
  isSelected,
  toggleSelected,
  toggleSelectAll,
  isAllSelected,
  isRemoving,
  removeOne,
  removeSelected,
} = useRecommendationBlocklist()
</script>

<template>
  <div class="space-y-6 pb-28">
    <BasePageHeader
      title="推薦黑名單"
      subtitle="加入黑名單的食物不會再出現在食物推薦中，不影響食物搜尋與飲食紀錄"
      icon="/images/food-recommendation/blocklist.png"
      theme="indigo"
      layout="center"
    />

    <BaseLoading :active="isLoading && list.length === 0" theme="indigo" />

    <div class="flex justify-end">
      <RouterLink
        :to="{ name: 'FoodRecommendationBlocklistAdd' }"
        data-test="open-blocklist-add"
        class="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-bold text-white hover:bg-indigo-700"
      >
        新增黑名單
      </RouterLink>
    </div>

    <BaseLoadError v-if="!isLoading && loadError" @retry="fetchData" />
    <BaseEmptyState
      v-else-if="!isLoading && list.length === 0"
      icon="/images/food-recommendation/blocklist.png"
      title="黑名單是空的"
      description="在「幫我推薦」的結果點「不再推薦這個」，或按上方「新增黑名單」搜尋食物加入"
    />

    <template v-if="list.length > 0">
      <div class="flex items-center justify-between gap-2">
        <el-checkbox
          :model-value="isAllSelected()"
          :indeterminate="selectedIds.length > 0 && !isAllSelected()"
          data-test="select-all"
          @change="toggleSelectAll"
        >
          全選本頁
        </el-checkbox>
        <p class="text-xs text-slate-500 dark:text-gray-400">共 {{ total }} 樣</p>
      </div>

      <ul class="space-y-3" aria-label="黑名單食物">
        <li
          v-for="item in list"
          :key="item.food_id"
          class="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-3 dark:border-zinc-700 dark:bg-zinc-900"
          :data-test="`blocklist-item-${item.food_id}`"
        >
          <el-checkbox
            :model-value="isSelected(item.food_id)"
            :aria-label="`選取 ${item.name}`"
            @change="toggleSelected(item.food_id)"
          />
          <img
            loading="lazy"
            decoding="async"
            v-if="item.image_url"
            :src="item.image_url"
            :alt="item.name"
            class="h-12 w-12 shrink-0 rounded-xl object-cover"
          />
          <div class="min-w-0 flex-1">
            <p class="truncate font-bold text-slate-800 dark:text-gray-100">{{ item.name }}</p>
            <p class="truncate text-xs text-slate-500 dark:text-gray-400">
              {{ [item.brand, item.category_name].filter(Boolean).join('・') || '—' }}
            </p>
          </div>
          <el-button
            size="small"
            plain
            :disabled="isRemoving"
            :data-test="`remove-${item.food_id}`"
            @click="removeOne(item)"
          >
            移出
          </el-button>
        </li>
      </ul>

      <BasePagination
        :total="total"
        :page-size="queryParams.per_page"
        v-model:current-page="queryParams.page"
        theme="indigo"
        @change="changePage"
      />
    </template>

    <div
      v-if="selectedIds.length > 0"
      class="fixed inset-x-0 bottom-0 z-30 flex items-center justify-between gap-2 border-t border-slate-200 bg-white px-4 py-3 shadow-[0_-4px_20px_rgba(0,0,0,0.1)] dark:border-zinc-800 dark:bg-zinc-900"
      role="status"
      data-test="batch-bar"
    >
      <span class="text-sm font-bold text-slate-700 dark:text-gray-200">
        已選 {{ selectedIds.length }} 樣
        <span v-if="selectedIds.length > BLOCKLIST_BATCH_MAX" class="text-rose-600">
          （一次最多 {{ BLOCKLIST_BATCH_MAX }} 樣）
        </span>
      </span>
      <el-button
        type="primary"
        :loading="isRemoving"
        :disabled="selectedIds.length > BLOCKLIST_BATCH_MAX"
        data-test="remove-selected"
        @click="removeSelected"
      >
        批次移出黑名單
      </el-button>
    </div>
  </div>
</template>
