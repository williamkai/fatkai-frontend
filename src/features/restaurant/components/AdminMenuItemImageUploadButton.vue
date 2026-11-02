<script setup lang="ts">
/** 只負責選檔；驗證、上傳與回饋交給頁面 composable。 */
defineProps<{
  hasImage: boolean
  name: string
}>()

const emit = defineEmits<{
  (e: 'select', file: File): void
}>()

const fileInputRef = ref<HTMLInputElement | null>(null)

const openPicker = (): void => {
  fileInputRef.value?.click()
}

const onFileChange = (event: Event): void => {
  const target = event.target as HTMLInputElement
  const file = target.files?.[0]
  if (file) emit('select', file)
  target.value = ''
}
</script>

<template>
  <!-- 保留在 render tree，讓 iOS PWA 選檔後也能觸發 change。 -->
  <input
    ref="fileInputRef"
    type="file"
    accept="image/jpeg,image/png,image/gif,image/webp"
    class="sr-only"
    tabindex="-1"
    aria-hidden="true"
    @change="onFileChange"
  />
  <el-button
    size="small"
    :aria-label="`${hasImage ? '替換' : '上傳'}菜色 ${name} 的圖片`"
    @click="openPicker"
  >
    {{ hasImage ? '替換圖片' : '上傳圖片' }}
  </el-button>
</template>
