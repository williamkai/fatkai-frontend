<script setup lang="ts">
import { ref, computed, watch } from 'vue'
import { useFoodList } from '@/composables/useFoodList'
import { dietLogAPI } from '@/api/diet-log'
import type { BasketItem } from '@/api/diet-log'
import type { FoodItem } from '@/api/food-item'
import { ElMessage } from 'element-plus'
import { Search, Close, Delete, ArrowDown } from '@element-plus/icons-vue'

import FoodFormDialog from '@/components/Food/FoodFormDialog.vue'

const props = defineProps<{
  visible: boolean
  defaultMealType: number
  recordDate: string
}>()

const emit = defineEmits<{
  (e: 'update:visible', value: boolean): void
  (e: 'success'): void
}>()

// --- 狀態 ---
const {
  foodList,
  queryParams,
  handleSearch,
  isLoading,
  fetchFoods,
  totalItems, // 新增
  changePage, // 新增
} = useFoodList()
const basket = ref<BasketItem[]>([])
const showCreateDialog = ref(false)
const isBasketExpanded = ref(true)

// --- 初始化 ---
watch(
  () => props.visible,
  async (isOpen) => {
    if (isOpen) {
      basket.value = []
      queryParams.keyword = ''
      queryParams.scope = 'smart'
      isBasketExpanded.value = true
      await fetchFoods()
    } else {
      setTimeout(() => {
        foodList.value = []
      }, 300)
    }
  },
)

// --- 搜尋優化 ---
let searchTimeout: ReturnType<typeof setTimeout>
watch(
  () => queryParams.keyword,
  () => {
    clearTimeout(searchTimeout)
    searchTimeout = setTimeout(() => {
      handleSearch()
    }, 500)
  },
)

// --- 籃子邏輯 ---
const addToBasket = (food: FoodItem) => {
  const exists = basket.value.find((item) => item.food_item_id === food.id)

  if (!isBasketExpanded.value) isBasketExpanded.value = true

  if (exists) {
    exists.serving_count += 1
    ElMessage.success({ message: '份數 +1', grouping: true, duration: 1000 })
    return
  }

  const timeStr = new Date().toTimeString().split(' ')[0]

  basket.value.push({
    food_item_id: food.id,
    name: food.name,
    calories: food.nutrition.calories,
    unit: food.serving.unit,
    serving_count: 1,
    meal_type: props.defaultMealType,
    record_at: `${props.recordDate}T${timeStr}`,
  })

  if (navigator.vibrate) navigator.vibrate(50)
}

const removeFromBasket = (index: number) => {
  basket.value.splice(index, 1)
}

const basketTotalCalories = computed(() => {
  return basket.value.reduce((sum, item) => sum + item.calories * item.serving_count, 0)
})

// --- 送出 ---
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

    await dietLogAPI.createBatch({ items: submitItems })
    ElMessage.success('成功記錄飲食！')

    emit('success')
    emit('update:visible', false)
  } catch (err) {
    console.error('Batch save failed', err)
  } finally {
    isSubmitting.value = false
  }
}

// --- 其他 ---
const openCreateDialog = () => {
  showCreateDialog.value = true
}
const handleCreateSuccess = async () => {
  await fetchFoods()
  ElMessage.success('新食物已建立，請點擊加入')
}
const closeDrawer = () => emit('update:visible', false)
</script>

<template>
  <el-drawer
    :model-value="visible"
    @update:model-value="(val: boolean) => emit('update:visible', val)"
    title="記錄飲食"
    size="100%"
    class="md:!w-[500px] !rounded-l-2xl no-header-drawer !bg-gray-50 dark:!bg-zinc-950"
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
            <el-icon class="text-xl text-gray-500"><Close /></el-icon>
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
                ><Search
              /></el-icon>
            </div>
            <input
              v-model="queryParams.keyword"
              type="text"
              class="block w-full pl-10 pr-3 py-2.5 border-none rounded-xl bg-gray-100 dark:bg-zinc-800 text-gray-900 dark:text-white placeholder-gray-400 focus:ring-2 focus:ring-indigo-500 focus:bg-white dark:focus:bg-zinc-900 transition-all text-sm font-medium"
              placeholder="搜尋食物名稱 (如: 雞胸肉)..."
            />
          </div>
        </div>
      </div>

      <div class="flex-1 overflow-y-auto px-4 py-4 custom-scrollbar">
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
            @click="addToBasket(food)"
            class="group bg-white dark:bg-zinc-900 p-4 rounded-2xl border border-gray-100 dark:border-zinc-800 shadow-sm flex justify-between items-center cursor-pointer active:scale-[0.98] transition-all hover:border-indigo-300 dark:hover:border-indigo-700"
          >
            <div class="flex-1 min-w-0 pr-2">
              <div class="flex items-center gap-2 mb-1">
                <h3 class="font-bold text-gray-800 dark:text-gray-100 truncate">{{ food.name }}</h3>
                <span
                  v-if="!food.is_public"
                  class="shrink-0 px-1.5 py-0.5 rounded text-[10px] font-bold bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400"
                >
                  我的
                </span>
              </div>
              <div class="flex items-center gap-2 text-xs text-gray-400">
                <span class="bg-gray-100 dark:bg-zinc-800 px-1.5 py-0.5 rounded text-[10px]">
                  {{ food.brand || 'Generic' }}
                </span>
                <span>{{ food.serving.amount }}{{ food.serving.unit }}</span>
              </div>
            </div>

            <div class="text-right shrink-0">
              <span class="block font-black text-lg text-indigo-600 dark:text-indigo-400">
                {{ food.nutrition.calories }}
              </span>
              <span class="text-[10px] text-gray-400 font-bold">kcal</span>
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
        <div v-else class="text-center py-12">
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
                {{ basket.length }}
              </div>
              <span class="text-sm font-bold text-gray-600 dark:text-gray-300">已選清單</span>
              <el-icon
                class="transition-transform duration-300 text-gray-400"
                :class="{ 'rotate-180': !isBasketExpanded }"
              >
                <ArrowDown />
              </el-icon>
            </div>
            <span class="text-sm font-black text-indigo-600 dark:text-indigo-400">
              Total: {{ Math.round(basketTotalCalories) }} kcal
            </span>
          </div>

          <div v-show="isBasketExpanded" class="transition-all duration-300 ease-in-out">
            <div class="overflow-y-auto p-4 space-y-3 custom-scrollbar max-h-[30vh]">
              <div v-for="(item, idx) in basket" :key="idx" class="flex items-center gap-3">
                <button
                  @click="removeFromBasket(idx)"
                  class="shrink-0 w-8 h-8 flex items-center justify-center rounded-full text-gray-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
                >
                  <el-icon><Delete /></el-icon>
                </button>

                <div class="flex-1 min-w-0">
                  <p class="text-sm font-bold truncate dark:text-white">{{ item.name }}</p>
                  <p class="text-[10px] text-gray-400">
                    {{ Math.round(item.calories * item.serving_count) }} kcal
                  </p>
                </div>

                <div class="flex items-center bg-gray-100 dark:bg-zinc-800 rounded-lg p-1">
                  <el-input-number
                    v-model="item.serving_count"
                    :min="0.1"
                    :step="0.5"
                    :precision="1"
                    size="small"
                    controls-position="right"
                    class="!w-[90px]"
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
