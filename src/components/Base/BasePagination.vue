<script setup lang="ts">
import { computed } from 'vue'

type ThemeColor = 'indigo' | 'orange' | 'blue' | 'green'

const props = withDefaults(
  defineProps<{
    total: number
    pageSize: number
    currentPage: number
    theme?: ThemeColor
  }>(),
  {
    theme: 'indigo',
  },
)

const emit = defineEmits<{
  (e: 'update:currentPage', val: number): void
  (e: 'change', val: number): void
}>()

// 處理換頁
const handleCurrentChange = (val: number) => {
  emit('update:currentPage', val)
  emit('change', val)
  // 可以在這裡做 window.scrollTo，或是保留在父層做
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

// 根據主題色決定 class
const activeColorClass = computed(() => {
  const map: Record<ThemeColor, string> = {
    indigo: 'pagination-indigo',
    orange: 'pagination-orange',
    blue: 'pagination-blue',
    green: 'pagination-green',
  }
  return map[props.theme] || map['indigo']
})
</script>

<template>
  <div v-if="total > 0" class="flex justify-center mt-8">
    <el-pagination
      background
      layout="prev, pager, next"
      :total="total"
      :page-size="pageSize"
      :current-page="currentPage"
      @current-change="handleCurrentChange"
      class="custom-pagination"
      :class="activeColorClass"
    />
  </div>
</template>

<style scoped>
/* 各種主題的 Active 顏色 */
:deep(.pagination-indigo.el-pagination.is-background .el-pager li.is-active) {
  background-color: #4f46e5 !important; /* indigo-600 */
}

:deep(.pagination-orange.el-pagination.is-background .el-pager li.is-active) {
  background-color: #ea580c !important; /* orange-600 */
}

:deep(.pagination-blue.el-pagination.is-background .el-pager li.is-active) {
  background-color: #2563eb !important; /* blue-600 */
}

:deep(.pagination-green.el-pagination.is-background .el-pager li.is-active) {
  background-color: #16a34a !important; /* green-600 */
}

/* 共用優化：讓分頁在暗黑模式下好看一點 */
:deep(.el-pagination.is-background .btn-prev),
:deep(.el-pagination.is-background .btn-next),
:deep(.el-pagination.is-background .el-pager li) {
  background-color: white;
  border: 1px solid #e5e7eb; /* gray-200 */
}

:deep(.dark .el-pagination.is-background .btn-prev),
:deep(.dark .el-pagination.is-background .btn-next),
:deep(.dark .el-pagination.is-background .el-pager li) {
  background-color: #27272a; /* zinc-800 */
  border-color: #3f3f46; /* zinc-700 */
  color: #a1a1aa; /* zinc-400 */
}
</style>
