<script setup lang="ts" generic="TSortBy extends string">
interface SortOption<TValue extends string> {
  label: string
  value: TValue
}

interface Props<TValue extends string> {
  keyword: string
  isPublic: boolean | null
  creatorId: number | null
  sortBy: TValue
  order: 'asc' | 'desc'
  sortOptions: readonly SortOption<TValue>[]
  placeholder: string
}

type Visibility = 'all' | 'public' | 'private'

const props = defineProps<Props<TSortBy>>()

const emit = defineEmits<{
  (e: 'update:keyword', value: string): void
  (e: 'update:isPublic', value: boolean | null): void
  (e: 'update:creatorId', value: number | null): void
  (e: 'update:sortBy', value: TSortBy): void
  (e: 'update:order', value: 'asc' | 'desc'): void
  (e: 'search'): void
}>()

const creatorIdError = ref('')

const visibilityOptions: { label: string; value: Visibility }[] = [
  { label: '全部', value: 'all' },
  { label: '公開', value: 'public' },
  { label: '私人', value: 'private' },
]

const currentVisibility = computed<Visibility>(() => {
  if (props.isPublic === null) return 'all'

  return props.isPublic ? 'public' : 'private'
})

const orderLabel = computed(() => {
  return props.order === 'asc' ? '目前為升冪，切換為降冪' : '目前為降冪，切換為升冪'
})

const triggerSearch = async (): Promise<void> => {
  await nextTick()
  emit('search')
}

const handleVisibilityChange = (value: Visibility): void => {
  const isPublic = value === 'all' ? null : value === 'public'

  emit('update:isPublic', isPublic)
  void triggerSearch()
}

const handleCreatorIdInput = (event: Event): void => {
  const input = event.target as HTMLInputElement
  const rawValue = input.value.trim()

  if (!rawValue) {
    creatorIdError.value = ''
    emit('update:creatorId', null)
    return
  }

  const creatorId = Number(rawValue)

  if (!Number.isInteger(creatorId) || creatorId <= 0) {
    input.value = ''
    creatorIdError.value = '建立者 ID 必須是大於 0 的整數，已清除篩選'
    emit('update:creatorId', null)
    return
  }

  creatorIdError.value = ''
  emit('update:creatorId', creatorId)
}

const clearCreatorId = (): void => {
  creatorIdError.value = ''
  emit('update:creatorId', null)
  void triggerSearch()
}

const handleSortChange = (value: TSortBy): void => {
  emit('update:sortBy', value)
  void triggerSearch()
}

const toggleOrder = (): void => {
  emit('update:order', props.order === 'asc' ? 'desc' : 'asc')
  void triggerSearch()
}
</script>

<template>
  <BaseListToolbar
    :keyword="keyword"
    :show-view-mode="false"
    :placeholder="placeholder"
    @update:keyword="emit('update:keyword', $event)"
    @search="emit('search')"
  >
    <template #actions>
      <div class="flex items-center gap-2">
        <el-select
          :model-value="sortBy"
          aria-label="排序欄位"
          style="width: 144px"
          @update:model-value="handleSortChange"
        >
          <template #prefix>
            <el-icon class="text-gray-400">
              <i-ep-sort />
            </el-icon>
          </template>

          <el-option
            v-for="option in sortOptions"
            :key="option.value"
            :label="option.label"
            :value="option.value"
          />
        </el-select>

        <button
          type="button"
          class="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-gray-200 bg-white text-gray-500 shadow-sm transition-colors hover:border-indigo-300 hover:text-indigo-600 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-400 dark:hover:border-indigo-700 dark:hover:text-indigo-400"
          :title="orderLabel"
          :aria-label="orderLabel"
          @click="toggleOrder"
        >
          <el-icon
            class="transition-transform duration-300"
            :class="{ 'rotate-180': order === 'asc' }"
          >
            <i-ep-sort />
          </el-icon>
        </button>
      </div>
    </template>

    <template #bottom>
      <div
        class="flex flex-col gap-4 rounded-2xl border border-gray-100 bg-white p-4 shadow-sm dark:border-zinc-800 dark:bg-zinc-900 sm:flex-row sm:items-start sm:justify-between"
      >
        <div class="space-y-2">
          <span class="block text-xs font-bold text-gray-500 dark:text-zinc-400"> 公開狀態 </span>

          <el-segmented
            :model-value="currentVisibility"
            :options="visibilityOptions"
            aria-label="公開狀態篩選"
            @change="(value: Visibility) => handleVisibilityChange(value)"
          />
        </div>

        <div class="space-y-2">
          <label
            for="admin-catalog-creator-id"
            class="block text-xs font-bold text-gray-500 dark:text-zinc-400"
          >
            建立者 ID
          </label>

          <div class="relative w-full sm:w-44">
            <input
              id="admin-catalog-creator-id"
              :value="creatorId ?? ''"
              :aria-invalid="creatorIdError ? 'true' : 'false'"
              :aria-describedby="creatorIdError ? 'admin-catalog-creator-id-error' : undefined"
              type="number"
              min="1"
              step="1"
              placeholder="全部建立者"
              class="h-11 w-full rounded-xl border border-gray-200 bg-white px-3 pr-11 text-sm text-gray-700 outline-none transition-colors focus:border-indigo-500 dark:border-zinc-700 dark:bg-zinc-800 dark:text-zinc-200"
              @input="handleCreatorIdInput"
              @change="triggerSearch"
              @keyup.enter="triggerSearch"
            />

            <button
              v-if="creatorId !== null"
              type="button"
              class="absolute right-0 top-0 inline-flex h-11 w-11 items-center justify-center rounded-r-xl text-gray-400 transition-colors hover:text-red-500"
              title="清除建立者篩選"
              aria-label="清除建立者篩選"
              @click="clearCreatorId"
            >
              <el-icon>
                <i-ep-close />
              </el-icon>
            </button>
          </div>

          <p
            v-if="creatorIdError"
            id="admin-catalog-creator-id-error"
            class="max-w-56 text-xs text-red-500"
          >
            {{ creatorIdError }}
          </p>
        </div>
      </div>
    </template>
  </BaseListToolbar>
</template>

<style scoped>
:deep(.el-select__wrapper) {
  min-height: 44px;
}
</style>
