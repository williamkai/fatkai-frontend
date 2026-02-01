<script setup lang="ts">
/**
 * 檔案：src/views/FoodItemsView.vue
 * 職責：食物資料庫的「頁面層 (View)」。
 * 說明：這裡不寫複雜邏輯，只負責：
 * 1. 呼叫 Composable 拿資料
 * 2. 決定要顯示哪個 Component (卡片或列表)
 * 3. 處理彈窗開關
 */

import { ref } from 'vue'

// 引入邏輯層 (大腦)
import { useFoodList } from '@/composables/useFoodList'

// 引入 UI 元件 (手腳)
import FoodCard from '@/components/Food/FoodCard.vue'
import FoodListItem from '@/components/Food/FoodListItem.vue'
import FoodFormDialog from '@/components/Food/FoodFormDialog.vue'
import FoodListToolbar from '@/components/Food/FoodListToolbar.vue'
import type { FoodItem } from '@/api/food-item'

// --- 1. 初始化邏輯 (使用 Composable) ---
// 這裡展示了 Vue 3 Composition API 的精髓：將邏輯拆分後再組裝
const {
  isLoading,       // 讀取狀態
  foodList,        // 資料列表
  totalItems,      // 總筆數
  queryParams,     // 搜尋條件
  fetchFoods,      // 抓資料函式
  handleSearch,    // 搜尋函式
  handleSortChange,// 排序函式
  handleDelete,    // 刪除函式
  changePage,      // 換頁函式
} = useFoodList()

// --- 2. 頁面專屬狀態 (UI State) ---
// 這些狀態只跟「顯示方式」有關，跟資料邏輯無關，所以寫在 View 這裡

// 檢視模式：預設為網格 (grid)
const viewMode = ref<'grid' | 'list'>('grid')

// 彈窗控制
const showDialog = ref(false)
// 暫存正在編輯的食物 (null 代表新增，有值代表編輯)
const editingFood = ref<FoodItem | null>(null)

// --- 3. 互動處理函式 ---

// 開啟新增視窗
const openCreate = () => {
  editingFood.value = null // 清空編輯對象，標記為「新增模式」
  showDialog.value = true  // 打開 Dialog
}

// 開啟編輯視窗
const openEdit = (food: FoodItem) => {
  editingFood.value = food // 注入要編輯的資料
  showDialog.value = true  // 打開 Dialog
}

// Dialog 成功儲存後的回調
const handleSuccess = () => {
  // 重新抓取資料，確保列表是最新的
  fetchFoods()
  // 可以在這裡做一些額外的 UI 反饋，例如關閉某些提示
}
</script>

<template>
  <div class="space-y-6 pb-20"> <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
      <div class="flex items-center gap-3">
        <div class="p-3 bg-indigo-100 dark:bg-indigo-900/30 rounded-2xl text-indigo-600 dark:text-indigo-400">
          <span class="text-2xl">🍱</span>
        </div>
        <div>
          <h1 class="text-2xl font-bold text-gray-900 dark:text-white tracking-tight">
            食物資料庫
          </h1>
          <p class="text-gray-500 dark:text-gray-400 text-sm font-medium">
            管理與查詢您的營養攝取來源
          </p>
        </div>
      </div>

      <button
        @click="openCreate"
        class="group relative inline-flex items-center justify-center gap-2 px-6 py-2.5 bg-indigo-600 text-white rounded-xl hover:bg-indigo-700 transition-all duration-200 shadow-md shadow-indigo-500/20 w-full sm:w-auto overflow-hidden active:scale-95"
      >
        <span class="relative font-bold text-sm tracking-wide">+ 新增食物</span>
      </button>
    </div>

    <FoodListToolbar
      v-model:keyword="queryParams.keyword"
      v-model:scope="queryParams.scope"
      v-model:sort-by="queryParams.sort_by"
      v-model:order="queryParams.order"
      v-model:view-mode="viewMode"
      @search="handleSearch"
      @sort-change="handleSortChange"
    />

    <div v-if="isLoading" class="py-20 text-center">
      <div class="animate-spin inline-block w-8 h-8 border-4 border-current border-t-transparent text-indigo-600 rounded-full"></div>
      <p class="mt-2 text-sm text-gray-400">載入美味中...</p>
    </div>

    <div
      v-else-if="foodList.length === 0"
      class="py-20 text-center text-gray-400 bg-white dark:bg-zinc-800 rounded-xl border border-gray-100 dark:border-zinc-700 dashed-border"
    >
      <p class="text-4xl mb-4 grayscale opacity-50">🥗</p>
      <p>找不到相關食物</p>
      <button @click="openCreate" class="mt-4 text-indigo-600 font-bold hover:underline">
        試著新增一個？
      </button>
    </div>

    <div v-else class="min-h-[300px]">
      <div v-if="viewMode === 'grid'" class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
        <FoodCard
          v-for="food in foodList"
          :key="food.id"
          :food="food"
          @edit="openEdit"
          @delete="handleDelete"
        />
      </div>

      <div
        v-else
        class="bg-white dark:bg-zinc-800 rounded-xl shadow-sm border border-gray-100 dark:border-zinc-700 overflow-hidden"
      >
        <FoodListItem
          v-for="food in foodList"
          :key="food.id"
          :food="food"
          @edit="openEdit"
          @delete="handleDelete"
        />
      </div>
    </div>

    <div v-if="totalItems > 0" class="flex justify-center mt-8">
      <el-pagination
        background
        layout="prev, pager, next"
        :total="totalItems"
        :page-size="queryParams.per_page"
        :current-page="queryParams.page"
        @current-change="changePage"
        class="custom-pagination"
      />
    </div>

    <FoodFormDialog
      v-model="showDialog"
      :edit-data="editingFood"
      @success="handleSuccess"
    />
  </div>
</template>

<style scoped>
/* 自定義 CSS，處理一些 Element Plus 無法直接用 Tailwind 覆蓋的樣式 */
.dashed-border {
  background-image: url("data:image/svg+xml,%3csvg width='100%25' height='100%25' xmlns='http://www.w3.org/2000/svg'%3e%3crect width='100%25' height='100%25' fill='none' rx='12' ry='12' stroke='%239CA3AF40' stroke-width='2' stroke-dasharray='8%2c 8' stroke-dashoffset='0' stroke-linecap='square'/%3e%3c/svg%3e");
  border: none;
}
</style>
