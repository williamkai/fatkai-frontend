<script setup lang="ts">
import { IMAGE_TRANSFORM_STYLE_OPTIONS } from '../constants'
import type { ImageTransformStyle } from '../types'

/**
 * 上傳表單：選圖（預覽）＋選風格＋送出。檔案驗證、上傳與回饋由 useImageTransformCreate 處理。
 */
const props = defineProps<{
  previewUrl: string | null
  fileName: string | null
  style: ImageTransformStyle
  isSubmitting: boolean
  /** 同時處理中已達上限時停用送出 */
  isPendingLimitReached: boolean
}>()

const emit = defineEmits<{
  (e: 'select', file: File): void
  (e: 'clear'): void
  (e: 'update:style', val: ImageTransformStyle): void
  (e: 'submit'): void
}>()

const fileInputRef = ref<HTMLInputElement | null>(null)

const canSubmit = computed(
  () => !!props.previewUrl && !props.isSubmitting && !props.isPendingLimitReached,
)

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
  <BaseCard :hoverable="false">
    <!-- sr-only 而非 hidden：iOS PWA standalone 下 display:none 的 file input 常不觸發 change -->
    <input
      ref="fileInputRef"
      type="file"
      accept="image/jpeg,image/png,image/gif,image/webp"
      class="sr-only"
      @change="onFileChange"
    />

    <div class="flex flex-col md:flex-row gap-4">
      <button
        type="button"
        class="relative w-full md:w-64 aspect-square shrink-0 rounded-xl border-2 border-dashed border-gray-200 dark:border-zinc-700 overflow-hidden flex items-center justify-center text-gray-400 hover:border-indigo-400 hover:text-indigo-500 transition-colors disabled:cursor-not-allowed"
        :disabled="isSubmitting"
        :aria-label="previewUrl ? '更換圖片' : '選擇圖片'"
        @click="openPicker"
      >
        <img v-if="previewUrl" :src="previewUrl" alt="預覽" class="w-full h-full object-contain" />
        <div v-else class="flex flex-col items-center gap-2 text-sm">
          <el-icon :size="28"><i-ep-upload /></el-icon>
          <span>點擊選擇圖片</span>
          <span class="text-xs">JPG／PNG／GIF／WebP，最大 10 MB</span>
        </div>
      </button>

      <div class="flex-1 flex flex-col gap-4 min-w-0">
        <div>
          <p class="text-sm text-gray-500 mb-2">風格</p>
          <el-radio-group
            :model-value="style"
            :disabled="isSubmitting"
            @update:model-value="(val) => emit('update:style', val as ImageTransformStyle)"
          >
            <el-radio-button
              v-for="opt in IMAGE_TRANSFORM_STYLE_OPTIONS"
              :key="opt.value"
              :value="opt.value"
            >
              {{ opt.label }}
            </el-radio-button>
          </el-radio-group>
        </div>

        <p v-if="fileName" class="text-sm text-gray-500 truncate" :title="fileName">
          {{ fileName }}
          <button
            type="button"
            class="ml-2 text-indigo-500 hover:underline disabled:opacity-50"
            :disabled="isSubmitting"
            @click="emit('clear')"
          >
            移除
          </button>
        </p>

        <el-alert
          v-if="isPendingLimitReached"
          type="warning"
          :closable="false"
          show-icon
          title="同時處理中的圖片最多 3 張，請等待完成後再上傳"
        />

        <div class="mt-auto">
          <el-button
            type="primary"
            :loading="isSubmitting"
            :disabled="!canSubmit"
            @click="emit('submit')"
          >
            開始轉換
          </el-button>
        </div>
      </div>
    </div>
  </BaseCard>
</template>
