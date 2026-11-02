<script setup lang="ts">
import { resolveApiUrl } from '@/core/utils/url'

import { useMealSessionMenuItemPicker } from '../composables/useMealSessionMenuItemPicker'

const props = withDefaults(
  defineProps<{
    modelValue: boolean
    addedIds: Set<number>
    loading?: boolean
  }>(),
  { loading: false },
)

const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void
  (e: 'submit', menuItemId: number, capacity: number): void
}>()

const { menuItems, total, isLoading, loadError, queryParams, fetchData, handleSearch, changePage } =
  useMealSessionMenuItemPicker(computed<boolean>(() => props.modelValue))
const selectedId = ref<number | null>(null)
const capacity = ref<number | undefined>(1)
const validationError = ref<string | null>(null)

watch(
  () => props.modelValue,
  (open) => {
    if (open) {
      selectedId.value = null
      capacity.value = 1
      validationError.value = null
    }
  },
)

const handleSubmit = (): void => {
  if (props.loading || isLoading.value || loadError.value) return
  if (selectedId.value === null || props.addedIds.has(selectedId.value)) {
    validationError.value = '請選擇尚未加入的菜色'
    return
  }
  if (
    capacity.value === undefined ||
    !Number.isInteger(capacity.value) ||
    capacity.value < 1 ||
    capacity.value > 9999
  ) {
    validationError.value = '份數必須是 1～9,999 的整數'
    return
  }
  validationError.value = null
  emit('submit', selectedId.value, capacity.value)
}
</script>

<template>
  <BaseFormDialog
    :model-value="modelValue"
    title="加入菜色"
    confirm-text="確認加入"
    :loading="loading"
    width="640px"
    @update:model-value="emit('update:modelValue', $event)"
    @confirm="handleSubmit"
  >
    <form class="mb-4 flex gap-2" @submit.prevent="handleSearch">
      <el-input
        v-model="queryParams.keyword"
        placeholder="搜尋啟用中的菜色"
        aria-label="搜尋菜色"
        :disabled="loading"
        clearable
      />
      <el-button native-type="submit" :disabled="loading || isLoading">搜尋</el-button>
    </form>
    <div class="relative min-h-32 space-y-2" :aria-busy="isLoading">
      <BaseLoading :active="isLoading" text="讀取菜色中..." theme="orange" />
      <button
        v-for="item in menuItems"
        :key="item.id"
        type="button"
        class="flex w-full items-center gap-3 rounded-xl border p-3 text-left disabled:opacity-50"
        :class="
          selectedId === item.id
            ? 'border-orange-500 bg-orange-50 dark:bg-zinc-800'
            : 'border-gray-200 dark:border-zinc-700'
        "
        :disabled="loading || isLoading || loadError || addedIds.has(item.id)"
        :aria-pressed="selectedId === item.id"
        @click="selectedId = item.id"
      >
        <el-image
          v-if="item.image_url"
          :src="resolveApiUrl(item.image_url)"
          :alt="`${item.name} 的代表圖片`"
          fit="cover"
          class="h-11 w-11 shrink-0 rounded-xl"
        />
        <span v-else aria-hidden="true">🍱</span>
        <span class="flex-1">{{ item.name }} · {{ item.price }} 元</span>
        <el-tag v-if="addedIds.has(item.id)" type="info" size="small">已加入</el-tag>
        <span v-else-if="selectedId === item.id">已選擇</span>
      </button>
      <BaseLoadError v-if="!isLoading && loadError" @retry="fetchData" />
      <BaseEmptyState
        v-else-if="!isLoading && menuItems.length === 0"
        title="沒有符合條件的啟用菜色"
      />
    </div>
    <BasePagination
      v-if="total > 20"
      :total="total"
      :page-size="20"
      :current-page="queryParams.page ?? 1"
      theme="orange"
      @change="changePage"
    />
    <el-form label-position="top" class="mt-4" :disabled="loading">
      <el-form-item label="份數">
        <el-input-number
          v-model="capacity"
          :min="1"
          :max="9999"
          :step="1"
          :precision="0"
          aria-label="加入份數"
        />
      </el-form-item>
    </el-form>
    <p v-if="validationError" role="alert" class="text-sm text-red-600">{{ validationError }}</p>
  </BaseFormDialog>
</template>
