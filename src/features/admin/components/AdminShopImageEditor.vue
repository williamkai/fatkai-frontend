<script setup lang="ts">
/**
 * 商品圖片編輯：v-model 綁已上傳的圖片，可加入、移除與拖曳排序；第一張為封面。
 * 選檔後立即透過 upload 上傳（由使用端的 composable 提供，回饋訊息也由它負責）。
 */
import draggable from 'vuedraggable'

import { resolveApiUrl } from '@/core/utils/url'

import type { ProductImageFormItem } from '../types'

const props = withDefaults(
  defineProps<{
    modelValue: ProductImageFormItem[]
    upload: (files: File[]) => Promise<ProductImageFormItem[]>
    uploading?: boolean
    maxCount?: number
    disabled?: boolean
  }>(),
  { uploading: false, maxCount: 10, disabled: false },
)

const emit = defineEmits<{
  (e: 'update:modelValue', val: ProductImageFormItem[]): void
}>()

const fileInputRef = ref<HTMLInputElement | null>(null)

const images = computed<ProductImageFormItem[]>({
  get: () => props.modelValue,
  set: (value) => emit('update:modelValue', value),
})

const remaining = computed<number>(() => Math.max(0, props.maxCount - images.value.length))
const canAdd = computed<boolean>(() => !props.disabled && !props.uploading && remaining.value > 0)

const openPicker = (): void => {
  if (canAdd.value) fileInputRef.value?.click()
}

const handleFiles = async (event: Event): Promise<void> => {
  const input = event.target as HTMLInputElement
  // 超過剩餘張數的部分直接略過，避免先上傳再丟棄
  const files = Array.from(input.files ?? []).slice(0, remaining.value)
  input.value = ''
  if (files.length === 0) return
  const uploaded = await props.upload(files)
  const existing = new Set(images.value.map((image) => image.file_id))
  const added = uploaded.filter((image) => !existing.has(image.file_id))
  if (added.length > 0) images.value = [...images.value, ...added]
}

const removeImage = (fileId: number): void => {
  images.value = images.value.filter((image) => image.file_id !== fileId)
}
</script>

<template>
  <div class="w-full space-y-2">
    <draggable
      v-model="images"
      item-key="file_id"
      :disabled="disabled || uploading"
      ghost-class="opacity-40"
      :animation="150"
      tag="ul"
      class="flex flex-wrap gap-3"
    >
      <template #item="{ element: image, index }: { element: ProductImageFormItem; index: number }">
        <li
          class="relative h-24 w-24 cursor-grab overflow-hidden rounded-lg border border-gray-200 dark:border-zinc-700"
        >
          <img
            :src="resolveApiUrl(image.url)"
            :alt="`商品圖片 ${index + 1}`"
            class="h-full w-full object-cover"
            draggable="false"
          />
          <span
            v-if="index === 0"
            class="absolute left-1 top-1 rounded bg-indigo-600 px-1.5 py-0.5 text-xs text-white"
          >
            封面
          </span>
          <button
            type="button"
            class="absolute right-1 top-1 rounded bg-black/60 px-1.5 text-xs text-white"
            :aria-label="`移除商品圖片 ${index + 1}`"
            :disabled="disabled || uploading"
            @click="removeImage(image.file_id)"
          >
            ✕
          </button>
        </li>
      </template>
    </draggable>

    <input
      ref="fileInputRef"
      type="file"
      accept="image/jpeg,image/png,image/gif,image/webp,image/avif"
      multiple
      class="hidden"
      @change="handleFiles"
    />
    <div class="flex items-center gap-3">
      <el-button size="small" :loading="uploading" :disabled="!canAdd" @click="openPicker">
        {{ uploading ? '上傳中' : '加入圖片' }}
      </el-button>
      <p class="text-xs text-gray-400">
        最多 {{ maxCount }} 張，拖曳調整順序，第一張為封面；JPG／PNG／GIF／WebP／AVIF，單張最大 10 MB
      </p>
    </div>
  </div>
</template>
