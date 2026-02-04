<script setup lang="ts">
import { Edit, Delete } from '@element-plus/icons-vue'

const emit = defineEmits<{
  (e: 'edit'): void
  (e: 'delete'): void
}>()
</script>

<template>
  <div
    class="flex justify-end gap-2 transition-opacity duration-200 opacity-100 md:opacity-0 md:group-hover:opacity-100"
  >
    <button
      @click.stop="emit('edit')"
      class="p-2 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-zinc-700 rounded-lg transition-colors"
      title="編輯"
    >
      <el-icon :size="16"><Edit /></el-icon>
    </button>
    <button
      @click.stop="emit('delete')"
      class="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-zinc-700 rounded-lg transition-colors"
      title="刪除"
    >
      <el-icon :size="16"><Delete /></el-icon>
    </button>
  </div>
</template>
