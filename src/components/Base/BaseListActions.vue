<script setup lang="ts">
withDefaults(
  defineProps<{
    /** 為 false 時不顯示刪除（非 owner／非 Admin） */
    showDelete?: boolean
  }>(),
  { showDelete: true },
)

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
      type="button"
      aria-label="編輯"
      @click.stop="emit('edit')"
      class="p-2 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-zinc-700 rounded-lg transition-colors"
      title="編輯"
    >
      <el-icon :size="16"><i-ep-edit /></el-icon>
    </button>
    <button
      v-if="showDelete"
      type="button"
      aria-label="刪除"
      @click.stop="emit('delete')"
      class="p-2 text-gray-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-zinc-700 rounded-lg transition-colors"
      title="刪除"
    >
      <el-icon :size="16"><i-ep-delete /></el-icon>
    </button>
  </div>
</template>
