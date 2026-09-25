<script setup lang="ts">
import { resolveApiUrl } from '@/core/utils/url'

/**
 * 轉換前後的圖片：路徑是相對 API 根目錄的 FileResource URL，需補 base URL；
 * URL 為 null（檔案被刪除）或載入失敗時顯示替代畫面。不假設副檔名。
 */
const props = withDefaults(
  defineProps<{
    url: string | null
    alt: string
    fit?: 'contain' | 'cover'
  }>(),
  { fit: 'contain' },
)

const hasError = ref(false)
watch(
  () => props.url,
  () => {
    hasError.value = false
  },
)

const src = computed(() => (props.url ? resolveApiUrl(props.url) : ''))
</script>

<template>
  <img
    v-if="src && !hasError"
    :src="src"
    :alt="alt"
    loading="lazy"
    class="w-full h-full"
    :class="fit === 'cover' ? 'object-cover' : 'object-contain'"
    @error="hasError = true"
  />
  <div
    v-else
    class="w-full h-full min-h-24 flex flex-col items-center justify-center gap-1 bg-gray-100 dark:bg-zinc-800 text-gray-400 text-xs"
  >
    <el-icon :size="20"><i-ep-picture /></el-icon>
    <span>圖片已移除</span>
  </div>
</template>
