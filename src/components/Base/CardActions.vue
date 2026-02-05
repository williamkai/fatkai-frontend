<script setup lang="ts">
import { Edit, Delete } from '@element-plus/icons-vue'

const emit = defineEmits<{
  (e: 'edit'): void
  (e: 'delete'): void
}>()
</script>

<template>
  <div
    class="absolute z-20 flex gap-2 transition-all duration-300 opacity-100 translate-y-0 md:opacity-0 md:group-hover:opacity-100 md:translate-y-[-10px] md:group-hover:translate-y-0"
  >
    <button
      @click.stop="emit('edit')"
      class="p-2 bg-white/90 dark:bg-zinc-800/90 text-indigo-600 dark:text-indigo-400 rounded-xl shadow-sm hover:shadow-md border border-gray-100 dark:border-zinc-700 hover:bg-indigo-50 dark:hover:bg-zinc-700 transition-all active:scale-95"
      title="編輯"
    >
      <el-icon><Edit /></el-icon>
    </button>
    <button
      @click.stop="emit('delete')"
      class="p-2 bg-white/90 dark:bg-zinc-800/90 text-red-500 dark:text-red-400 rounded-xl shadow-sm hover:shadow-md border border-gray-100 dark:border-zinc-700 hover:bg-red-50 dark:hover:bg-red-900/20 transition-all active:scale-95"
      title="刪除"
    >
      <el-icon><Delete /></el-icon>
    </button>
  </div>
</template>
