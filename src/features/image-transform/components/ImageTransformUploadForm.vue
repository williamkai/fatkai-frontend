<script setup lang="ts">
import { IMAGE_TRANSFORM_STYLE_OPTIONS, MAX_PENDING_IMAGE_TRANSFORMS } from '../constants'
import type { ImageTransformStyle } from '../types'

/**
 * 上傳表單（單欄步驟式）：① 選圖（點擊或拖曳，選後預覽）② 選風格 ③ 送出。
 * 檔案驗證、上傳與回饋由 useImageTransformCreate 處理，這裡只 emit。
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
const isDragOver = ref(false)

const canSubmit = computed(
  () => !!props.previewUrl && !props.isSubmitting && !props.isPendingLimitReached,
)

function openPicker(): void {
  if (props.isSubmitting) return
  fileInputRef.value?.click()
}

function onFileChange(event: Event): void {
  const target = event.target as HTMLInputElement
  const file = target.files?.[0]
  if (file) emit('select', file)
  target.value = ''
}

function onDrop(event: DragEvent): void {
  isDragOver.value = false
  if (props.isSubmitting) return
  const file = event.dataTransfer?.files?.[0]
  if (file) emit('select', file)
}
</script>

<template>
  <BaseCard :hoverable="false" class="space-y-6">
    <!-- sr-only 而非 hidden：iOS PWA standalone 下 display:none 的 file input 常不觸發 change -->
    <input
      ref="fileInputRef"
      type="file"
      accept="image/jpeg,image/png,image/gif,image/webp"
      class="sr-only"
      @change="onFileChange"
    />

    <section class="space-y-3">
      <h3 class="flex items-center gap-2 font-bold text-gray-800 dark:text-gray-100">
        <span
          class="flex h-6 w-6 items-center justify-center rounded-full bg-indigo-100 text-xs text-indigo-600 dark:bg-indigo-900/40 dark:text-indigo-300"
        >
          1
        </span>
        選擇圖片
      </h3>

      <div v-if="previewUrl" class="space-y-3">
        <div
          class="flex h-64 items-center justify-center overflow-hidden rounded-xl bg-gray-50 dark:bg-zinc-900"
        >
          <img :src="previewUrl" alt="預覽" class="h-full w-full object-contain" />
        </div>
        <div class="flex items-center justify-between gap-3">
          <p class="min-w-0 truncate text-sm text-gray-500" :title="fileName ?? undefined">
            {{ fileName }}
          </p>
          <div class="flex shrink-0 gap-2">
            <el-button size="small" :disabled="isSubmitting" @click="openPicker">更換</el-button>
            <el-button size="small" :disabled="isSubmitting" @click="emit('clear')">
              移除
            </el-button>
          </div>
        </div>
      </div>

      <button
        v-else
        type="button"
        class="flex w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-4 py-10 text-sm transition-colors disabled:cursor-not-allowed"
        :class="
          isDragOver
            ? 'border-indigo-400 bg-indigo-50 text-indigo-500 dark:bg-indigo-950/30'
            : 'border-gray-200 text-gray-400 hover:border-indigo-400 hover:text-indigo-500 dark:border-zinc-700'
        "
        :disabled="isSubmitting"
        aria-label="選擇圖片"
        @click="openPicker"
        @dragover.prevent="isDragOver = true"
        @dragleave.prevent="isDragOver = false"
        @drop.prevent="onDrop"
      >
        <el-icon :size="28"><i-ep-upload /></el-icon>
        <span>點擊或拖曳圖片到這裡</span>
        <span class="text-xs">JPG／PNG／GIF／WebP，最大 10 MB</span>
      </button>
    </section>

    <section class="space-y-3">
      <h3 class="flex items-center gap-2 font-bold text-gray-800 dark:text-gray-100">
        <span
          class="flex h-6 w-6 items-center justify-center rounded-full bg-indigo-100 text-xs text-indigo-600 dark:bg-indigo-900/40 dark:text-indigo-300"
        >
          2
        </span>
        選擇風格
      </h3>
      <div class="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <button
          v-for="opt in IMAGE_TRANSFORM_STYLE_OPTIONS"
          :key="opt.value"
          type="button"
          class="rounded-xl border-2 p-3 text-left transition-colors disabled:cursor-not-allowed disabled:opacity-60"
          :class="
            style === opt.value
              ? 'border-indigo-500 bg-indigo-50 dark:bg-indigo-950/30'
              : 'border-gray-200 hover:border-indigo-300 dark:border-zinc-700'
          "
          :aria-pressed="style === opt.value"
          :disabled="isSubmitting"
          @click="emit('update:style', opt.value)"
        >
          <span class="flex items-center justify-between gap-2">
            <span class="font-bold text-gray-800 dark:text-gray-100">{{ opt.label }}</span>
            <el-icon v-if="style === opt.value" class="text-indigo-500"><i-ep-check /></el-icon>
          </span>
          <span class="mt-1 block text-xs text-gray-500">{{ opt.description }}</span>
        </button>
      </div>
    </section>

    <div class="space-y-3">
      <el-alert
        v-if="isPendingLimitReached"
        type="warning"
        :closable="false"
        show-icon
        :title="`同時處理中的圖片最多 ${MAX_PENDING_IMAGE_TRANSFORMS} 張，請等待完成後再上傳`"
      />
      <el-button
        type="primary"
        size="large"
        class="w-full"
        :loading="isSubmitting"
        :disabled="!canSubmit"
        @click="emit('submit')"
      >
        開始轉換
      </el-button>
    </div>
  </BaseCard>
</template>
