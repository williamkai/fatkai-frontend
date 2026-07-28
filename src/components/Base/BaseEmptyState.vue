<script setup lang="ts">
/**
 * 空狀態區塊：圖示、說明與可選操作按鈕（列表無資料等）。
 */
const props = withDefaults(
  defineProps<{
    icon?: string
    title: string
    description?: string
    actionLabel?: string
    theme?: 'indigo' | 'orange'
  }>(),
  {
    theme: 'indigo',
  },
)

const emit = defineEmits<{
  (e: 'action'): void
}>()

const btnColorClass = computed(() =>
  props.theme === 'orange' ? 'text-orange-600' : 'text-indigo-600',
)

/** 與 BasePageHeader / DietLogMealGroup 一致：emoji 為字串；圖片為 http(s)、data:、/ 開頭或常見副檔名 */
const isIconImageUrl = computed(() => {
  const s = props.icon?.trim() ?? ''
  if (!s) return false
  return /^(https?:\/\/|data:image\/|\/)/.test(s) || /\.(png|jpg|jpeg|gif|svg|webp)$/i.test(s)
})
</script>

<template>
  <div
    class="py-20 text-center text-gray-400 bg-white dark:bg-zinc-800 rounded-xl dashed-border flex flex-col items-center justify-center"
  >
    <div v-if="icon" class="mb-4 flex items-center justify-center grayscale opacity-50">
      <img v-if="isIconImageUrl" :src="icon" alt="" class="h-16 w-16 object-contain" />
      <span v-else class="text-4xl">{{ icon }}</span>
    </div>
    <p class="font-bold text-lg text-gray-600 dark:text-gray-300">{{ title }}</p>
    <p v-if="description" class="text-sm text-gray-400 mt-1">{{ description }}</p>

    <button
      v-if="actionLabel"
      type="button"
      @click="emit('action')"
      class="mt-4 font-bold hover:underline"
      :class="btnColorClass"
    >
      {{ actionLabel }}
    </button>
  </div>
</template>

<style scoped>
.dashed-border {
  background-image: url("data:image/svg+xml,%3csvg width='100%25' height='100%25' xmlns='http://www.w3.org/2000/svg'%3e%3crect width='100%25' height='100%25' fill='none' rx='12' ry='12' stroke='%239CA3AF40' stroke-width='2' stroke-dasharray='8%2c 8' stroke-dashoffset='0' stroke-linecap='square'/%3e%3c/svg%3e");
}
</style>
