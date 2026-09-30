<script setup lang="ts">
import type { CategoryItem } from '../types'

const props = defineProps<{
  category: CategoryItem
  /** 同 category_type 的所有分類（用於查找子分類完整資料） */
  allCategories: CategoryItem[]
  /** 列表重新載入中：停用操作按鈕，避免遮罩下仍可用鍵盤觸發（L-097） */
  disabled?: boolean
}>()

const emit = defineEmits<{
  (e: 'edit', item: CategoryItem): void
  (e: 'delete', item: CategoryItem): void
}>()

/** 從 allCategories 查找此頂層分類的完整子分類（含 is_system 等欄位） */
const childItems = computed(() =>
  props.allCategories.filter((c) => c.parent_id === props.category.id),
)
</script>

<template>
  <div class="rounded-xl border border-gray-100 dark:border-zinc-800 overflow-hidden">
    <!-- 頂層分類列 -->
    <div
      class="flex items-center gap-3 px-4 py-3"
      :class="category.is_system ? 'bg-gray-50 dark:bg-zinc-800/60' : 'bg-white dark:bg-zinc-900'"
    >
      <!-- 圖示 + 顏色標示 -->
      <div
        class="w-9 h-9 rounded-lg flex items-center justify-center text-lg shrink-0"
        :style="
          category.color
            ? { backgroundColor: category.color + '22', border: `1px solid ${category.color}44` }
            : {}
        "
        :class="!category.color ? 'bg-gray-100 dark:bg-zinc-800' : ''"
      >
        {{ category.icon || '📁' }}
      </div>

      <!-- 名稱與系統標籤 -->
      <div class="flex-1 min-w-0">
        <div class="flex items-center gap-2">
          <span class="font-medium text-gray-800 dark:text-zinc-100 truncate">
            {{ category.name }}
          </span>
          <el-tag v-if="category.is_system" size="small" type="info" effect="plain">
            系統預設
          </el-tag>
          <el-tag v-if="childItems.length > 0" size="small" effect="plain" type="success">
            {{ childItems.length }} 個子分類
          </el-tag>
        </div>
        <div v-if="category.color" class="flex items-center gap-1 mt-0.5">
          <span
            class="inline-block w-3 h-3 rounded-full"
            :style="{ backgroundColor: category.color }"
          />
          <span class="text-xs text-gray-400 dark:text-zinc-500">{{ category.color }}</span>
        </div>
      </div>

      <!-- 操作按鈕（僅自訂分類） -->
      <div v-if="!category.is_system" class="flex items-center gap-1 shrink-0">
        <el-button
          size="small"
          text
          :disabled="disabled"
          :aria-label="`編輯分類「${category.name}」`"
          @click="emit('edit', category)"
        >
          <el-icon><i-ep-edit /></el-icon>
        </el-button>
        <el-button
          size="small"
          text
          type="danger"
          :disabled="disabled"
          :aria-label="`刪除分類「${category.name}」`"
          @click="emit('delete', category)"
        >
          <el-icon><i-ep-delete /></el-icon>
        </el-button>
      </div>
    </div>

    <!-- 子分類 -->
    <ul v-if="childItems.length > 0" class="border-t border-gray-100 dark:border-zinc-800">
      <li
        v-for="child in childItems"
        :key="child.id"
        class="flex items-center gap-3 px-4 py-2.5 pl-12 border-b border-gray-50 dark:border-zinc-800/50 last:border-b-0"
        :class="
          child.is_system ? 'bg-gray-50/60 dark:bg-zinc-800/40' : 'bg-white dark:bg-zinc-900/80'
        "
      >
        <!-- 子分類圖示 -->
        <div
          class="w-7 h-7 rounded-lg flex items-center justify-center text-base shrink-0"
          :style="child.color ? { backgroundColor: child.color + '22' } : {}"
          :class="!child.color ? 'bg-gray-100 dark:bg-zinc-800' : ''"
        >
          {{ child.icon || '📄' }}
        </div>

        <!-- 子分類名稱 -->
        <div class="flex-1 min-w-0 flex items-center gap-2">
          <span class="text-sm text-gray-700 dark:text-zinc-200 truncate">{{ child.name }}</span>
          <el-tag v-if="child.is_system" size="small" type="info" effect="plain">系統預設</el-tag>
        </div>

        <!-- 子分類操作 -->
        <div v-if="!child.is_system" class="flex items-center gap-1 shrink-0">
          <el-button
            size="small"
            text
            :disabled="disabled"
            :aria-label="`編輯分類「${child.name}」`"
            @click="emit('edit', child)"
          >
            <el-icon><i-ep-edit /></el-icon>
          </el-button>
          <el-button
            size="small"
            text
            type="danger"
            :disabled="disabled"
            :aria-label="`刪除分類「${child.name}」`"
            @click="emit('delete', child)"
          >
            <el-icon><i-ep-delete /></el-icon>
          </el-button>
        </div>
      </li>
    </ul>
  </div>
</template>
