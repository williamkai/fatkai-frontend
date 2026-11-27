<script setup lang="ts">
/**
 * 表單內的「選一張圖片」欄位：選檔＋本機預覽＋移除，v-model 綁 File | null。
 * 只負責選檔與預覽，不上傳；格式／大小驗證由使用端的表單元件處理（emit `select` 後自行決定要不要接受）。
 */
const props = withDefaults(
  defineProps<{
    modelValue: File | null
    disabled?: boolean
    hint?: string
  }>(),
  { disabled: false, hint: 'JPG／PNG／GIF／WebP／AVIF，最大 10 MB' },
)

const emit = defineEmits<{
  (e: 'update:modelValue', val: File | null): void
  /** 使用者選了檔案；由使用端驗證後再決定是否寫回 modelValue */
  (e: 'select', file: File): void
}>()

const fileInputRef = ref<HTMLInputElement | null>(null)
const previewUrl = ref<string | null>(null)

const revokePreview = (): void => {
  if (previewUrl.value) URL.revokeObjectURL(previewUrl.value)
  previewUrl.value = null
}

watch(
  () => props.modelValue,
  (file) => {
    revokePreview()
    if (file) previewUrl.value = URL.createObjectURL(file)
  },
  { immediate: true },
)

onUnmounted(revokePreview)

function openPicker(): void {
  fileInputRef.value?.click()
}

function onFileChange(event: Event): void {
  const target = event.target as HTMLInputElement
  const file = target.files?.[0]
  if (file) emit('select', file)
  target.value = ''
}
</script>

<template>
  <div class="flex items-center gap-3">
    <!-- sr-only 而非 hidden：iOS PWA standalone 下 display:none 的 file input 常不觸發 change -->
    <input
      ref="fileInputRef"
      type="file"
      accept="image/jpeg,image/png,image/gif,image/webp,image/avif"
      class="sr-only"
      tabindex="-1"
      aria-hidden="true"
      @change="onFileChange"
    />
    <button
      type="button"
      class="relative w-20 h-20 shrink-0 rounded-xl border-2 border-dashed border-gray-200 dark:border-zinc-700 overflow-hidden flex items-center justify-center text-gray-400 hover:border-indigo-400 hover:text-indigo-500 transition-colors disabled:cursor-not-allowed disabled:opacity-60"
      :disabled="disabled"
      :aria-label="modelValue ? '更換圖片' : '選擇圖片'"
      @click="openPicker"
    >
      <img v-if="previewUrl" :src="previewUrl" alt="圖片預覽" class="w-full h-full object-cover" />
      <el-icon v-else :size="22"><i-ep-upload /></el-icon>
    </button>
    <div class="min-w-0 text-sm">
      <template v-if="modelValue">
        <p class="truncate text-gray-600 dark:text-gray-300" :title="modelValue.name">
          {{ modelValue.name }}
        </p>
        <button
          type="button"
          class="text-indigo-500 hover:underline disabled:opacity-50"
          :disabled="disabled"
          @click="emit('update:modelValue', null)"
        >
          移除
        </button>
      </template>
      <p v-else class="text-gray-500 dark:text-gray-400">{{ hint }}</p>
    </div>
  </div>
</template>
