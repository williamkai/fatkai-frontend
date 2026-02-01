<script setup lang="ts">
/**
 * 學習重點：
 * 1. 這裡示範了如何將「設定資料」與「邏輯」分離。
 * 2. 使用 TypeScript 的 Interface 來鎖定 Props 和 Emits 的規格。
 */
import { Sort, Grid, List, Search } from '@element-plus/icons-vue'
import type { FoodScope } from '@/utils/types'

// ==========================================
//  1. 型別定義 (Type Definitions)
// ==========================================

/**
 * Props 介面
 * 定義父層傳進來的資料規格
 */
interface Props {
  keyword?: string
  scope?: FoodScope
  sortBy?: string
  order?: string
  viewMode: 'grid' | 'list'
}

/**
 * Emits 介面 (Best Practice)
 * 使用 Call Signature 寫法，這是解決 TS "No overload matches" 最穩固的方式
 */
interface Emits {
  (e: 'update:keyword', val: string): void
  (e: 'update:scope', val: FoodScope): void
  (e: 'update:sortBy', val: string): void
  (e: 'update:order', val: string): void
  (e: 'update:viewMode', mode: 'grid' | 'list'): void
  (e: 'search'): void
  (e: 'sortChange'): void
}

// ==========================================
//  2. 設定檔 (Configuration) - 優化重點
// ==========================================

/**
 * 範圍設定檔
 * 使用 Record<Key, Value> 確保每個 FoodScope 都有對應的設定
 * 好處：讓 Template 變乾淨，不用寫一堆 v-if else
 */
const SCOPE_CONFIG: Record<FoodScope, { label: string; desc: string }> = {
  smart: { label: '✨ 智慧整合', desc: '推薦：自動合併公開與私人資料' },
  mine: { label: '👤 我的專屬', desc: '過濾：只顯示我擁有的資料' },
  all: { label: '🌐 資料全集', desc: '搜尋：包含原始資料的所有結果' }
}

// 切換順序定義
const SCOPE_ORDER: FoodScope[] = ['smart', 'mine', 'all']

// ==========================================
//  3. 邏輯與初始化 (Setup & Logic)
// ==========================================

// 使用 withDefaults 設定 Props 預設值
const props = withDefaults(defineProps<Props>(), {
  keyword: '',
  scope: 'smart', // 預設改為 smart 比較符合 UX
  sortBy: 'updated_at',
  order: 'desc'
})

const emit = defineEmits<Emits>()

/**
 * 處理關鍵字輸入
 * 將 Event Target 轉型為 HTMLInputElement 以讀取 value
 */
const handleKeywordInput = (event: Event) => {
  const target = event.target as HTMLInputElement
  emit('update:keyword', target.value)
}

/**
 * 切換搜尋範圍 (循環切換)
 */
const handleToggleScope = () => {
  // 1. 取得目前 Scope，若無則預設為 smart
  const current: FoodScope = props.scope ?? 'smart'

  // 2. 找出目前在陣列中的位置
  const idx = SCOPE_ORDER.indexOf(current)

  // 3. 計算下一個位置 (取餘數 % 實現無限循環)
  // as FoodScope 是告訴 TS：「算出來的結果一定是 FoodScope，別擔心」
  const next = SCOPE_ORDER[(idx + 1) % SCOPE_ORDER.length] as FoodScope

  emit('update:scope', next)
  emit('search') // 切換範圍後通常會希望直接觸發搜尋
}

/**
 * 切換排序方向 (升序/降序)
 */
const handleToggleOrder = () => {
  const newOrder = props.order === 'asc' ? 'desc' : 'asc'
  emit('update:order', newOrder)
  emit('sortChange')
}

/**
 * 處理排序欄位變更
 */
const handleSortChange = (val: string) => {
  emit('update:sortBy', val)
  emit('sortChange')
}

/**
 * 切換顯示模式 (網格/列表)
 */
const handleViewModeChange = (mode: 'grid' | 'list') => {
  emit('update:viewMode', mode)
}
</script>

<template>
  <div
    class="bg-white dark:bg-zinc-800 p-2 rounded-2xl shadow-sm border border-gray-100 dark:border-zinc-700 flex flex-col md:flex-row gap-3 items-start md:items-center"
  >
    <div class="flex-1 w-full md:w-auto flex flex-col gap-1">

      <div
        class="flex items-center bg-gray-50 dark:bg-zinc-900/50 rounded-xl border border-gray-200 dark:border-zinc-700 px-3 py-1.5 transition-colors focus-within:ring-2 focus-within:ring-indigo-500/20 focus-within:border-indigo-500"
      >
        <el-icon class="text-gray-400 mr-2"><Search /></el-icon>

        <input
          :value="keyword"
          type="text"
          placeholder="搜尋食物名稱..."
          class="flex-1 bg-transparent border-none outline-none text-sm text-gray-700 dark:text-gray-200 placeholder-gray-400 min-w-[100px]"
          @input="handleKeywordInput"
          @keyup.enter="emit('search')"
        />

        <div class="w-px h-5 bg-gray-300 dark:bg-zinc-600 mx-2"></div>

        <button
          type="button"
          class="text-xs font-bold px-3 py-1.5 rounded-lg transition-all duration-200 whitespace-nowrap"
          :class="
            scope === 'mine'
              ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-900/50 dark:text-indigo-300 shadow-sm'
              : 'text-gray-500 hover:bg-gray-200 dark:hover:bg-zinc-700'
          "
          @click="handleToggleScope"
        >
          {{ SCOPE_CONFIG[scope || 'smart'].label }}
        </button>
      </div>

      <div class="text-[10px] text-gray-400 px-1 ml-1 h-4 transition-all duration-300">
        {{ SCOPE_CONFIG[scope || 'smart'].desc }}
      </div>
    </div>

    <div class="flex items-center gap-3 w-full md:w-auto justify-end self-start md:self-center">

      <div
        class="flex items-center bg-white dark:bg-zinc-800 border border-gray-200 dark:border-zinc-700 rounded-lg p-0.5 shadow-sm"
      >
        <el-select
          :model-value="sortBy"
          placeholder="排序"
          style="width: 130px"
          class="custom-select"
          size="default"
          @update:model-value="handleSortChange"
        >
          <template #prefix>
            <el-icon class="text-gray-400"><Sort /></el-icon>
          </template>
          <el-option label="最近更新" value="updated_at" />
          <el-option label="建立時間" value="created_at" />
          <el-option label="熱量" value="calories" />
          <el-option label="蛋白質" value="protein" />
        </el-select>

        <div class="w-px h-4 bg-gray-200 dark:bg-zinc-700 mx-1"></div>

        <button
          type="button"
          class="p-2 text-gray-500 hover:text-indigo-600 hover:bg-gray-50 dark:text-gray-400 dark:hover:bg-zinc-700 rounded-md transition"
          :title="order === 'desc' ? '目前：由大到小' : '目前：由小到大'"
          @click="handleToggleOrder"
        >
          <el-icon
            :class="{ 'rotate-180': order === 'asc' }"
            class="transition-transform duration-300"
          >
            <Sort />
          </el-icon>
        </button>
      </div>

      <div
        class="flex bg-gray-100 dark:bg-zinc-900 p-1 rounded-lg border border-transparent dark:border-zinc-700"
      >
        <button
          type="button"
          title="切換為網格檢視"
          class="p-1.5 rounded-md transition-all duration-200"
          :class="
            viewMode === 'grid'
              ? 'bg-white dark:bg-zinc-700 text-indigo-600 dark:text-white shadow-sm ring-1 ring-gray-200 dark:ring-zinc-600'
              : 'text-gray-400 hover:text-gray-600'
          "
          @click="handleViewModeChange('grid')"
        >
          <el-icon><Grid /></el-icon>
        </button>
        <button
          type="button"
          title="切換為列表檢視"
          class="p-1.5 rounded-md transition-all duration-200"
          :class="
            viewMode === 'list'
              ? 'bg-white dark:bg-zinc-700 text-indigo-600 dark:text-white shadow-sm ring-1 ring-gray-200 dark:ring-zinc-600'
              : 'text-gray-400 hover:text-gray-600'
          "
          @click="handleViewModeChange('list')"
        >
          <el-icon><List /></el-icon>
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* Element Plus 樣式覆蓋
  :deep() 是 Vue 的樣式穿透選擇器，用來修改子組件內部的 CSS
*/
:deep(.el-input__wrapper) {
  box-shadow: none !important;
  background-color: transparent !important;
  padding-left: 8px;
}
:deep(.el-input__inner) {
  font-size: 14px;
  font-weight: 500;
}
.custom-select :deep(.el-select__wrapper) {
  box-shadow: none !important;
}
</style>
