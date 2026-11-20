<script setup lang="ts">
import { toTpeCalendarDateYmd } from '@/core/utils/date'
import type { AdminNoteReviewDetail } from '../types'

defineProps<{
  modelValue: boolean
  detail: AdminNoteReviewDetail | null
  isReviewing: boolean
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'approve', id: number): void
  (e: 'reject', id: number): void
}>()
</script>

<template>
  <el-dialog
    :model-value="modelValue"
    :title="detail?.title ?? '筆記全文'"
    width="min(92vw, 860px)"
    class="app-custom-dialog"
    align-center
    destroy-on-close
    @update:model-value="emit('update:modelValue', $event)"
  >
    <div v-if="detail" class="space-y-4">
      <div class="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-(--text-secondary)">
        <span
          >申請者：{{ detail.author_nickname || '未設定暱稱' }}（user_id:
          {{ detail.user_id }}）</span
        >
        <span>建立：{{ toTpeCalendarDateYmd(detail.created_at) }}</span>
      </div>

      <div v-if="detail.tags?.length" class="flex flex-wrap gap-1">
        <span
          v-for="tag in detail.tags"
          :key="tag"
          class="text-[10px] bg-(--bg-hover) text-(--text-secondary) px-2 py-0.5 rounded-md font-bold"
        >
          #{{ tag.trim() }}
        </span>
      </div>

      <div class="max-h-[55vh] overflow-y-auto custom-scrollbar">
        <VditorPreview :content="detail.content" />
      </div>

      <div v-if="detail.images.length > 0">
        <p class="mb-2 text-xs font-bold text-(--text-secondary)">
          附件圖片（{{ detail.images.length }}）
        </p>
        <ul class="grid grid-cols-3 sm:grid-cols-5 gap-2">
          <li v-for="image in detail.images" :key="image.url">
            <a :href="image.url" target="_blank" rel="noopener noreferrer">
              <img
                :src="image.url"
                :alt="image.filename ?? '附件圖片'"
                loading="lazy"
                class="aspect-square w-full rounded-lg object-cover bg-(--bg-input-muted)"
              />
            </a>
          </li>
        </ul>
      </div>
    </div>

    <template #footer>
      <div class="flex justify-end gap-3">
        <el-button :disabled="isReviewing" @click="emit('update:modelValue', false)">
          關閉
        </el-button>
        <el-button
          v-if="detail"
          type="danger"
          plain
          :disabled="isReviewing"
          @click="emit('reject', detail.id)"
        >
          駁回
        </el-button>
        <el-button
          v-if="detail"
          type="primary"
          :loading="isReviewing"
          @click="emit('approve', detail.id)"
        >
          核准公開
        </el-button>
      </div>
    </template>
  </el-dialog>
</template>
