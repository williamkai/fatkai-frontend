<script setup lang="ts">
import { toTpeCalendarDateYmd } from '@/core/utils/date'
import { resolveApiUrl } from '@/core/utils/url'

import type { AdminFileItem, FilePurpose } from '../types'

const props = defineProps<{
  file: AdminFileItem
  disabled: boolean
  isDeleting: boolean
}>()

const emit = defineEmits<{
  (e: 'copy', file: AdminFileItem): void
  (e: 'preview', file: AdminFileItem): void
  (e: 'update-purpose', file: AdminFileItem, purpose: FilePurpose): void
  (e: 'delete', file: AdminFileItem): void
}>()

const previewUrl = computed(() => resolveApiUrl(props.file.url))

const isVideo = computed(() => props.file.file_type?.startsWith('video/') ?? false)

const isLibrary = computed(() => props.file.purpose === 'library')

/** 素材庫不綁內容，所以永遠不會 is_bound；孤兒只描述「一般附件卻沒人引用」。 */
const statusLabel = computed(() => {
  if (isLibrary.value) return '素材庫'

  return props.file.is_bound ? '已綁定' : '孤兒'
})

const statusTagType = computed(() => {
  if (isLibrary.value) return 'primary'

  return props.file.is_bound ? 'success' : 'warning'
})

const displayName = computed(() => props.file.filename ?? `（無原始檔名）#${props.file.id}`)

const uploadedDate = computed(() =>
  props.file.created_at ? toTpeCalendarDateYmd(props.file.created_at) : '',
)
</script>

<template>
  <div
    class="group relative flex flex-col overflow-hidden rounded-xl border border-gray-100 bg-white shadow-sm transition-shadow hover:shadow-md dark:border-zinc-800 dark:bg-zinc-900"
  >
    <button
      type="button"
      class="relative block aspect-square w-full overflow-hidden bg-gray-50 dark:bg-zinc-800"
      :aria-label="`預覽 ${displayName}`"
      @click="emit('preview', file)"
    >
      <video
        v-if="isVideo"
        :src="previewUrl"
        class="h-full w-full object-cover"
        muted
        playsinline
        preload="metadata"
      />

      <img
        v-else
        :src="previewUrl"
        :alt="displayName"
        loading="lazy"
        class="h-full w-full object-cover"
      />

      <span
        v-if="isVideo"
        class="absolute inset-0 flex items-center justify-center bg-black/25 text-3xl text-white"
        aria-hidden="true"
      >
        ▶
      </span>

      <el-tag :type="statusTagType" size="small" effect="dark" round class="absolute left-2 top-2">
        {{ statusLabel }}
      </el-tag>
    </button>

    <div class="flex flex-1 flex-col gap-2 p-3">
      <p
        class="line-clamp-2 break-all text-xs font-medium text-gray-700 dark:text-zinc-300"
        :title="displayName"
      >
        {{ displayName }}
      </p>

      <p class="text-xs text-gray-400 dark:text-zinc-500">{{ uploadedDate }}</p>

      <div class="mt-auto flex flex-wrap items-center gap-1">
        <el-button size="small" :disabled="disabled" @click="emit('copy', file)">
          複製網址
        </el-button>

        <el-button
          v-if="!isLibrary"
          size="small"
          type="primary"
          plain
          :disabled="disabled"
          title="收編為素材庫後不會再被孤兒清除"
          @click="emit('update-purpose', file, 'library')"
        >
          轉為素材庫
        </el-button>

        <el-button
          v-else
          size="small"
          plain
          :disabled="disabled"
          title="退回一般附件後，未被引用即會納入孤兒清除"
          @click="emit('update-purpose', file, 'attachment')"
        >
          退回附件
        </el-button>

        <button
          type="button"
          :disabled="disabled"
          class="ml-auto inline-flex min-h-8 min-w-8 items-center justify-center rounded-lg text-gray-400 transition-colors hover:text-red-500 disabled:cursor-not-allowed disabled:opacity-40"
          :title="isDeleting ? '刪除中' : '刪除'"
          :aria-label="`刪除檔案 ${displayName}`"
          @click="emit('delete', file)"
        >
          <el-icon v-if="isDeleting" class="is-loading">
            <i-ep-loading />
          </el-icon>

          <el-icon v-else>
            <i-ep-delete />
          </el-icon>
        </button>
      </div>
    </div>
  </div>
</template>
