<script setup lang="ts">
/**
 * 列表載入失敗區塊：與 BaseEmptyState 同風格，提供「重新載入」操作。
 */
withDefaults(
  defineProps<{
    message?: string
  }>(),
  {
    message: '資料暫時無法載入，請檢查網路後再試一次',
  },
)

const emit = defineEmits<{
  (e: 'retry'): void
}>()
</script>

<template>
  <div
    class="py-20 text-center text-gray-400 bg-white dark:bg-zinc-800 rounded-xl dashed-border flex flex-col items-center justify-center"
    role="alert"
  >
    <p class="font-bold text-lg text-gray-600 dark:text-gray-300">載入失敗</p>
    <p class="text-sm text-gray-500 dark:text-gray-400 mt-1">{{ message }}</p>
    <button
      type="button"
      class="mt-4 font-bold hover:underline text-indigo-600"
      @click="emit('retry')"
    >
      重新載入
    </button>
  </div>
</template>

<style scoped>
.dashed-border {
  background-image: url("data:image/svg+xml,%3csvg width='100%25' height='100%25' xmlns='http://www.w3.org/2000/svg'%3e%3crect width='100%25' height='100%25' fill='none' rx='12' ry='12' stroke='%239CA3AF40' stroke-width='2' stroke-dasharray='8%2c 8' stroke-dashoffset='0' stroke-linecap='square'/%3e%3c/svg%3e");
}
</style>
