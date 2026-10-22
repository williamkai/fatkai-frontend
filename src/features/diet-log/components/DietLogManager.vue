<script setup lang="ts">
/** 本元件為飲食選餐抽屜展示層；狀態與 async 由 useDietLogManagerFlow 提供 */
import { NUTRITION_INPUT } from '@/config/inputPrecision'
import { DIET_LOG_BATCH_MAX_ITEMS } from '@/features/diet-log/constants'
import { isIconImageUrlString } from '@/core/utils/iconDisplay'
import { formatCalories, previewLoggedCalories } from '@/features/diet-log/utils/nutrition'
import {
  fallbackToDefaultFoodIcon,
  foodDisplayIcon,
} from '@/features/food-library/utils/foodDisplay'
import type { FoodItem, FoodQueryParams, CreateFoodData } from '@/features/food-library/types'
import type { BasketComparisonRow, BasketItem } from '../types'

const isFoodImageUrl = (imageUrl: string | null | undefined): boolean =>
  isIconImageUrlString(foodDisplayIcon(imageUrl))

const props = defineProps<{
  visible: boolean
  foodList: FoodItem[]
  queryParams: FoodQueryParams
  isLoading: boolean
  totalItems: number
  dietSearchKeywords: string[]
  basket: BasketItem[]
  isBasketFull: boolean
  basketTotalCalories: number
  /** 已吃 + 購物籃對照當日目標；沒有目標資料為 null，不顯示對照 */
  basketComparison: BasketComparisonRow[] | null
  isBasketExpanded: boolean
  isSubmitting: boolean
  showFormDialog: boolean
  isFormSubmitting: boolean
  /** 自訂新增食物時能不能一併附代表圖片 */
  canAttachFoodImage: boolean
}>()

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void
  (e: 'update:isBasketExpanded', value: boolean): void
  (e: 'update:showFormDialog', value: boolean): void
  (e: 'keyword-input', value: string): void
  (e: 'clear-keyword'): void
  (e: 'keyword-chip-select', keyword: string): void
  (e: 'change-page', page: number): void
  (e: 'add-to-basket', food: FoodItem): void
  (e: 'remove-from-basket', index: number): void
  (e: 'update-basket-serving', index: number, servingCount: number): void
  (e: 'batch-save'): void
  (e: 'open-create'): void
  (e: 'submit-food', data: CreateFoodData, imageFile: File | null): void
}>()

const closeDrawer = (): void => emit('update:visible', false)

const toggleBasketExpanded = (): void => {
  emit('update:isBasketExpanded', !props.isBasketExpanded)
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
            type="button"
            aria-label="關閉食物選擇"
            @click="closeDrawer"
            class="p-2 -ml-2 rounded-full hover:bg-gray-100 dark:hover:bg-zinc-800 transition-colors"
          >
            <el-icon class="text-xl text-gray-500"><i-ep-close /></el-icon>
          </button>

          <h2 class="font-bold text-lg dark:text-white">選擇食物</h2>

          <button
            type="button"
            @click="emit('open-create')"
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
              aria-label="搜尋食物"
              class="block w-full pl-10 pr-10 py-2.5 border-none rounded-xl bg-gray-100 dark:bg-zinc-800 text-gray-900 dark:text-white placeholder-gray-400 focus:ring-2 focus:ring-indigo-500 focus:bg-white dark:focus:bg-zinc-900 transition-all text-sm font-medium"
              placeholder="搜尋食物名稱 (如: 雞胸肉)..."
              @input="emit('keyword-input', ($event.target as HTMLInputElement).value)"
            />
            <button
              v-if="queryParams.keyword"
              type="button"
              aria-label="清除食物搜尋"
              @click="emit('clear-keyword')"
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
              @click="emit('keyword-chip-select', keyword)"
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
          <button
            v-for="food in foodList"
            :key="food.id"
            type="button"
            :aria-label="`加入 ${food.display_title || food.name}`"
            @click="emit('add-to-basket', food)"
            class="group w-full text-left bg-white dark:bg-zinc-900 p-4 rounded-2xl border border-gray-100 dark:border-zinc-800 shadow-sm cursor-pointer active:scale-[0.98] transition-all hover:border-indigo-300 dark:hover:border-indigo-700 flex gap-3"
          >
            <div
              class="w-14 h-14 rounded-xl bg-gray-50 dark:bg-zinc-800 flex items-center justify-center overflow-hidden shrink-0"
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
            <div class="flex-1 min-w-0">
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
          </button>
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
            @current-change="emit('change-page', $event)"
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
            type="button"
            @click="emit('open-create')"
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
          <button
            type="button"
            aria-controls="diet-log-basket-items"
            :aria-expanded="isBasketExpanded"
            @click="toggleBasketExpanded"
            class="w-full px-6 py-3 flex justify-between items-center cursor-pointer bg-gray-50/50 dark:bg-zinc-800/50 hover:bg-gray-100 dark:hover:bg-zinc-800 transition-colors"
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
          </button>

          <div
            id="diet-log-basket-items"
            v-show="isBasketExpanded"
            class="transition-all duration-300 ease-in-out"
          >
            <DietLogBasketComparison v-if="basketComparison" :rows="basketComparison" />
            <ul class="overflow-y-auto p-4 space-y-3 custom-scrollbar max-h-[30vh]">
              <li
                v-for="(item, idx) in basket"
                :key="item.food_item_id"
                class="flex items-center gap-3"
              >
                <button
                  type="button"
                  :aria-label="`移除 ${item.name}`"
                  @click="emit('remove-from-basket', idx)"
                  class="shrink-0 w-8 h-8 flex items-center justify-center rounded-full text-gray-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
                >
                  <el-icon><i-ep-delete /></el-icon>
                </button>

                <div
                  class="w-10 h-10 rounded-lg bg-gray-50 dark:bg-zinc-800 flex items-center justify-center overflow-hidden shrink-0"
                >
                  <img
                    loading="lazy"
                    decoding="async"
                    v-if="isFoodImageUrl(item.image_url)"
                    :src="foodDisplayIcon(item.image_url)"
                    alt=""
                    class="h-full w-full object-cover"
                    @error="fallbackToDefaultFoodIcon"
                  />
                  <span v-else class="text-lg">{{ foodDisplayIcon(item.image_url) }}</span>
                </div>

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
                    :model-value="item.serving_count"
                    :aria-label="`${item.name} 份數`"
                    :min="0.01"
                    v-bind="NUTRITION_INPUT.servingCount"
                    size="small"
                    controls-position="right"
                    class="w-22.5!"
                    @update:model-value="
                      (val) => {
                        if (typeof val === 'number') emit('update-basket-serving', idx, val)
                      }
                    "
                  />
                </div>
              </li>
            </ul>

            <div class="p-4 pt-2 pb-6 bg-white dark:bg-zinc-900">
              <button
                type="button"
                @click="emit('batch-save')"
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

      <FoodFormDialog
        :model-value="showFormDialog"
        :edit-data="null"
        :loading="isFormSubmitting"
        :can-attach-image="canAttachFoodImage"
        @update:model-value="emit('update:showFormDialog', $event)"
        @submit="(data, imageFile) => emit('submit-food', data, imageFile)"
      />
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
