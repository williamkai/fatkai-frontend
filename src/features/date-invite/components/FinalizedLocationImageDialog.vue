<script setup lang="ts">
import type { Location, UpdateFinalizedLocationData } from '../types'

const props = defineProps<{
  modelValue: boolean
  location: Location | null
  loading?: boolean
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', val: boolean): void
  (e: 'submit', data: UpdateFinalizedLocationData): void
}>()

const imageUrl = ref('')

// 每次開啟都以目前快照的圖片網址為準，避免殘留上一次未送出的輸入
watch(
  () => [props.modelValue, props.location] as const,
  ([visible, location]) => {
    if (visible) imageUrl.value = location?.image_url ?? ''
  },
  { immediate: true },
)

function handleSubmit(): void {
  if (props.loading) return
  emit('submit', { image_url: imageUrl.value.trim() || null })
}
</script>

<template>
  <BaseFormDialog
    :model-value="modelValue"
    title="修改定案地點圖片"
    confirm-text="儲存"
    :loading="loading"
    width="480px"
    @update:model-value="emit('update:modelValue', $event)"
    @confirm="handleSubmit"
  >
    <p class="text-xs text-gray-400 mb-3">
      只會修正這份已定案邀請顯示的圖片，不會改動你的地點庫；留空代表不顯示圖片。
    </p>
    <el-form label-position="top" @submit.prevent>
      <el-form-item label="圖片網址">
        <el-input
          v-model="imageUrl"
          placeholder="貼上新的圖片連結"
          maxlength="2048"
          @keyup.enter="handleSubmit"
        />
        <img
          v-if="imageUrl"
          :src="imageUrl"
          alt=""
          referrerpolicy="no-referrer"
          class="mt-2 h-24 w-24 rounded-lg object-cover border border-gray-200 dark:border-zinc-700"
        />
      </el-form-item>
    </el-form>
  </BaseFormDialog>
</template>
