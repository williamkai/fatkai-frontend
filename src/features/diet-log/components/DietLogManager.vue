<script setup lang="ts">
/** 本元件依賴 food-library 的型別與 useFoodList（選餐／搜尋）；變更食物庫 API 時需一併確認此處 */
import { DIET_LOG_BATCH_MAX_ITEMS, NUTRITION_INPUT } from '@/core/constants'
import { formatCalories, previewLoggedCalories } from '@/features/diet-log/utils/nutrition'
import type { FoodItem } from '@/features/food-library/types'
import { type MealType, type BatchCreateDietLogData } from '../types'

const props = defineProps<{
  visible: boolean
  defaultMealType: MealType
  recordDate: string
  createBatchLog: (data: BatchCreateDietLogData) => Promise<boolean>
}>()

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void
  (e: 'success'): void
}>()

const { foodList, queryParams, handleSearch, isLoading, fetchFoods, totalItems, changePage } =
  useFoodList()

const { basket, isBasketFull, addToBasket, removeFromBasket, clearBasket, basketTotalCalories } =
  useDietBasket()
const { dietSearchKeywords, ensureLoaded } = useUserPreferences()
const showCreateDialog = ref(false)
const isBasketExpanded = ref(true)
let resetListTimeout: ReturnType<typeof setTimeout> | undefined
watch(
  () => props.visible,
  async (isOpen) => {
    if (isOpen) {
      clearTimeout(resetListTimeout)
      clearBasket()
      queryParams.keyword = ''
      queryParams.scope = 'smart'
      isBasketExpanded.value = true
      await ensureLoaded()
      await fetchFoods()
    } else {
      resetListTimeout = setTimeout(() => {
        foodList.value = []
      }, 300)
    }
  },
)

let searchTimeout: ReturnType<typeof setTimeout> | undefined

const triggerSearch = (immediate = false): void => {
  clearTimeout(searchTimeout)
  if (immediate) {
    void handleSearch()
  } else {
    searchTimeout = setTimeout(() => {
      void handleSearch()
    }, 500)
  }
}

const onKeywordInput = (val: string): void => {
  queryParams.keyword = val
  triggerSearch(val === '')
}

const handleClearKeyword = (): void => {
  onKeywordInput('')
}

onBeforeUnmount(() => {
  clearTimeout(searchTimeout)
  clearTimeout(resetListTimeout)
})

const handleAddToBasket = (food: FoodItem) => {
  addToBasket(food, props.recordDate)
  if (!isBasketExpanded.value) isBasketExpanded.value = true
}

const isSubmitting = ref(false)

const handleBatchSave = async () => {
  if (basket.value.length === 0) return

  isSubmitting.value = true
  try {
    const submitItems = basket.value.map((item) => ({
      food_item_id: item.food_item_id,
      serving_count: item.serving_count,
      meal_type: props.defaultMealType,
      record_at: item.record_at,
    }))

    const success = await props.createBatchLog({ items: submitItems })
    if (success) {
      emit('success')
      emit('update:visible', false)
      clearBasket()
    }
  } finally {
    isSubmitting.value = false
  }
}

const openCreateDialog = () => {
  showCreateDialog.value = true
}
const handleCreateSuccess = async () => {
  // useFoodList.createFood 已顯示「新增成功！」，此處只刷新抽屜內列表
  await fetchFoods()
}
const closeDrawer = () => emit('update:visible', false)

const handleKeywordChipSelect = (keyword: string): void => {
  if (queryParams.keyword === keyword) return
  queryParams.keyword = keyword
  triggerSearch(true)
}
</script>

<template>
  <el-drawer
    :model-value="visible"
    @update:model-value="(val: boolean) => emit('update:visible', val)"
    title="記錄飲食"
    size="100%"
    class="md:w-125! rounded-l-2xl! no-header-drawer bg-gray-50! dark:bg-zinc-950!"
    :with-header="false"
    destroy-on-close
  >
    <div class="flex flex-col h-full bg-gray-50 dark:bg-zinc-950 relative">
      <div
        class="flex-none bg-white dark:bg-zinc-900 border-b border-gray-100 dark:border-zinc-800 z-20"
      >
        <div class="flex items-center justify-between px-4 h-14">
          <button
            @click="closeDrawer"
            class="p-2 -ml-2 rounded-full hover:bg-gray-100 dark:hover:bg-zinc-800 transition-colors"
          >
            <el-icon class="text-xl text-gray-500"><i-ep-close /></el-icon>
          </button>

          <h2 class="font-bold text-lg dark:text-white">選擇食物</h2>

          <button
            @click="openCreateDialog"
            class="text-sm font-bold text-indigo-600 bg-indigo-50 dark:bg-indigo-900/30 px-3 py-1.5 rounded-lg hover:bg-indigo-100 transition-colors"
          >
            自定義
          </button>
        </div>

        <div class="px-4 pb-3">
          <div class="relative group">
            <div class="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
              <el-icon class="text-gray-400 group-focus-within:text-indigo-500 transition-colors"
                ><i-ep-search
              /></el-icon>
            </div>
            <input
              :value="queryParams.keyword || ''"
              type="text"
              class="block w-full pl-10 pr-10 py-2.5 border-none rounded-xl bg-gray-100 dark:bg-zinc-800 text-gray-900 dark:text-white placeholder-gray-400 focus:ring-2 focus:ring-indigo-500 focus:bg-white dark:focus:bg-zinc-900 transition-all text-sm font-medium"
              placeholder="搜尋食物名稱 (如: 雞胸肉)..."
              @input="onKeywordInput(($event.target as HTMLInputElement).value)"
            />
            <button
              v-if="queryParams.keyword"
              type="button"
              @click="handleClearKeyword"
              class="absolute right-3 top-1/2 -translate-y-1/2 w-6 h-6 flex items-center justify-center rounded-full bg-gray-200 dark:bg-zinc-700 text-gray-500 hover:text-red-500 transition-colors"
            >
              <el-icon class="text-xs"><i-ep-close /></el-icon>
            </button>
          </div>
          <div
            v-if="dietSearchKeywords.length > 0"
            class="flex gap-2 overflow-x-auto pb-1 no-scrollbar mt-3"
          >
            <button
              v-for="keyword in dietSearchKeywords"
              :key="keyword"
              type="button"
              @click="handleKeywordChipSelect(keyword)"
              class="px-4 py-1.5 rounded-full text-xs font-bold transition-all whitespace-nowrap border active:scale-95"
              :class="
                (queryParams.keyword || '') === keyword
                  ? 'bg-indigo-600 text-white border-indigo-600 shadow-lg shadow-indigo-500/30'
                  : 'bg-white/80 dark:bg-zinc-800 text-gray-500 border-gray-200 dark:border-zinc-700 hover:border-indigo-300'
              "
            >
              {{ keyword }}
            </button>
          </div>
        </div>
      </div>

      <div class="flex-1 overflow-y-auto px-4 py-4 custom-scrollbar">
        <p v-if="isBasketFull" class="text-xs text-amber-600 dark:text-amber-400 text-center py-2">
          已達單次上限（{{ DIET_LOG_BATCH_MAX_ITEMS }} 種食物）
        </p>

        <div v-if="isLoading" class="flex flex-col items-center justify-center py-12 space-y-4">
          <div
            class="animate-spin w-8 h-8 border-4 border-indigo-200 border-t-indigo-600 rounded-full"
          ></div>
          <p class="text-xs text-gray-400 animate-pulse">搜尋美味中...</p>
        </div>

        <div v-else-if="foodList.length > 0" class="space-y-3">
          <div
            v-for="food in foodList"
            :key="food.id"
            @click="handleAddToBasket(food)"
            class="group bg-white dark:bg-zinc-900 p-4 rounded-2xl border border-gray-100 dark:border-zinc-800 shadow-sm cursor-pointer active:scale-[0.98] transition-all hover:border-indigo-300 dark:hover:border-indigo-700"
          >
            <div class="flex items-start gap-2 mb-1 min-w-0">
              <FoodNameBrandStack
                :name="food.name"
                :brand="food.brand"
                class="flex-1 min-w-0"
                tag-class="font-bold text-gray-800 dark:text-gray-100 leading-snug"
              />
              <span
                v-if="!food.is_public"
                class="shrink-0 px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400"
              >
                我的
              </span>
            </div>
            <div class="flex items-center justify-between gap-2 text-xs text-gray-400">
              <span class="truncate">{{ food.serving_amount }}{{ food.serving_unit }}</span>
              <div class="text-right shrink-0">
                <span
                  class="block font-black text-lg text-indigo-600 dark:text-indigo-400 leading-none"
                >
                  {{ food.calories }}
                </span>
                <span class="text-[10px] text-gray-400 font-bold">kcal</span>
              </div>
            </div>
          </div>
        </div>

        <div
          v-if="foodList.length > 0 && totalItems > (queryParams.per_page || 12)"
          class="flex justify-center pt-4 pb-2"
        >
          <el-pagination
            layout="prev, pager, next"
            small
            background
            :total="totalItems"
            :page-size="queryParams.per_page"
            :current-page="queryParams.page"
            @current-change="changePage"
          />
        </div>

        <div v-if="!isLoading && foodList.length === 0" class="text-center py-12">
          <div
            class="w-16 h-16 bg-gray-100 dark:bg-zinc-800 rounded-full flex items-center justify-center text-3xl mx-auto mb-4 grayscale opacity-50"
          >
            🥬
          </div>
          <h3 class="text-gray-900 dark:text-white font-bold mb-1">找不到相關食物</h3>
          <p class="text-sm text-gray-500 mb-6">試試看不同的關鍵字？</p>
          <button
            @click="openCreateDialog"
            class="px-6 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-sm font-bold shadow-lg shadow-indigo-500/30 transition-all active:scale-95"
          >
            建立新食物
          </button>
        </div>
      </div>

      <transition name="slide-up">
        <div
          v-if="basket.length > 0"
          class="flex-none bg-white dark:bg-zinc-900 border-t dark:border-zinc-800 shadow-[0_-4px_20px_rgba(0,0,0,0.1)] z-30 rounded-t-3xl overflow-hidden"
        >
          <div
            @click="isBasketExpanded = !isBasketExpanded"
            class="px-6 py-3 flex justify-between items-center cursor-pointer bg-gray-50/50 dark:bg-zinc-800/50 hover:bg-gray-100 dark:hover:bg-zinc-800 transition-colors"
          >
            <div class="flex items-center gap-2">
              <div
                class="w-6 h-6 rounded-full bg-indigo-600 text-white flex items-center justify-center text-xs font-bold shadow-sm"
              >
                {{ basket.length }}/{{ DIET_LOG_BATCH_MAX_ITEMS }}
              </div>
              <span class="text-sm font-bold text-gray-600 dark:text-gray-300">已選清單</span>
              <el-icon
                class="transition-transform duration-300 text-gray-400"
                :class="{ 'rotate-180': !isBasketExpanded }"
              >
                <i-ep-arrow-down />
              </el-icon>
            </div>
            <span class="text-sm font-black text-indigo-600 dark:text-indigo-400">
              Total: {{ formatCalories(basketTotalCalories) }} kcal
            </span>
          </div>

          <div v-show="isBasketExpanded" class="transition-all duration-300 ease-in-out">
            <div class="overflow-y-auto p-4 space-y-3 custom-scrollbar max-h-[30vh]">
              <div
                v-for="(item, idx) in basket"
                :key="item.food_item_id"
                class="flex items-center gap-3"
              >
                <button
                  @click="removeFromBasket(idx)"
                  class="shrink-0 w-8 h-8 flex items-center justify-center rounded-full text-gray-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
                >
                  <el-icon><i-ep-delete /></el-icon>
                </button>

                <div class="flex-1 min-w-0">
                  <FoodNameBrandStack
                    :name="item.name"
                    :brand="item.brand"
                    tag-class="text-sm font-bold dark:text-white leading-snug"
                  />
                  <p class="text-[10px] text-gray-400">
                    {{ formatCalories(previewLoggedCalories(item.calories, item.serving_count)) }}
                    kcal
                  </p>
                </div>

                <div class="flex items-center bg-gray-100 dark:bg-zinc-800 rounded-lg p-1">
                  <el-input-number
                    v-model="item.serving_count"
                    :min="0.01"
                    v-bind="NUTRITION_INPUT.servingCount"
                    size="small"
                    controls-position="right"
                    class="w-22.5!"
                  />
                </div>
              </div>
            </div>

            <div class="p-4 pt-2 pb-6 bg-white dark:bg-zinc-900">
              <button
                @click="handleBatchSave"
                :disabled="isSubmitting"
                class="w-full bg-indigo-600 hover:bg-indigo-700 text-white py-3.5 rounded-xl font-bold shadow-lg shadow-indigo-500/30 transition-all active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
              >
                <span
                  v-if="isSubmitting"
                  class="animate-spin w-4 h-4 border-2 border-white/30 border-t-white rounded-full"
                ></span>
                {{ isSubmitting ? '紀錄中...' : '確認紀錄' }}
              </button>
            </div>
          </div>
        </div>
      </transition>

      <FoodFormDialog v-model="showCreateDialog" :edit-data="null" @success="handleCreateSuccess" />
    </div>
  </el-drawer>
</template>

<style scoped>
:deep(.el-drawer__body) {
  padding: 0;
}

.custom-scrollbar::-webkit-scrollbar {
  width: 4px;
}
.custom-scrollbar::-webkit-scrollbar-thumb {
  background: #e2e8f0;
  border-radius: 4px;
}
.dark .custom-scrollbar::-webkit-scrollbar-thumb {
  background: #3f3f46;
}

.slide-up-enter-active,
.slide-up-leave-active {
  transition:
    transform 0.3s cubic-bezier(0.16, 1, 0.3, 1),
    opacity 0.3s ease;
}
.slide-up-enter-from,
.slide-up-leave-to {
  transform: translateY(100%);
  opacity: 0;
}
</style>
