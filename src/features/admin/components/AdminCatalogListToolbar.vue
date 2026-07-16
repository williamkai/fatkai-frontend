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
  const rawValue = input.value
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
      <div
        class="flex items-center bg-white dark:bg-zinc-800 border border-gray-100 dark:border-zinc-700 rounded-xl p-0.5 shadow-sm"
      >
        <el-select
          :model-value="sortBy"
          style="width: 120px"
          size="small"
          @update:model-value="handleSortChange"
        >
          <template #prefix>
            <el-icon class="text-gray-400"><i-ep-sort /></el-icon>
          </template>
          <el-option
            v-for="option in sortOptions"
            :key="option.value"
            :label="option.label"
            :value="option.value"
          />
        </el-select>

        <div class="w-px h-4 bg-gray-100 dark:bg-zinc-700 mx-1"></div>

        <button
          type="button"
          class="p-2 text-gray-400 hover:text-indigo-600 transition-colors active:scale-90"
          title="切換排序方向"
          @click="toggleOrder"
        >
          <el-icon
            :class="{ 'rotate-180': order === 'asc' }"
            class="transition-transform duration-300"
          >
            <i-ep-sort />
          </el-icon>
        </button>
      </div>
    </template>

    <template #bottom>
      <div
        class="bg-white dark:bg-zinc-800 p-3 rounded-2xl shadow-sm border border-gray-100 dark:border-zinc-700 flex flex-wrap items-center gap-3"
      >
        <span class="text-xs font-bold text-gray-500 dark:text-zinc-400">公開狀態</span>
        <div class="flex rounded-xl bg-gray-100 dark:bg-zinc-900 p-1">
          <button
            v-for="option in visibilityOptions"
            :key="option.value"
            type="button"
            class="px-3 py-1.5 rounded-lg text-xs font-bold transition-all"
            :class="
              currentVisibility === option.value
                ? 'bg-white dark:bg-zinc-700 text-indigo-600 shadow-sm'
                : 'text-gray-500 dark:text-zinc-400'
            "
            @click="handleVisibilityChange(option.value)"
          >
            {{ option.label }}
          </button>
        </div>

        <div class="flex flex-col items-end gap-1 sm:ml-auto">
          <div class="flex items-center gap-2">
            <label
              for="admin-catalog-creator-id"
              class="text-xs font-bold text-gray-500 dark:text-zinc-400"
            >
              建立者 ID
            </label>
            <div class="relative">
              <input
                id="admin-catalog-creator-id"
                :value="creatorId ?? ''"
                :aria-invalid="creatorIdError ? 'true' : 'false'"
                aria-describedby="admin-catalog-creator-id-error"
                type="number"
                min="1"
                step="1"
                placeholder="全部"
                class="w-28 h-8 rounded-lg border border-gray-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 px-3 pr-8 text-sm text-gray-700 dark:text-zinc-200 outline-none focus:border-indigo-500"
                @input="handleCreatorIdInput"
                @change="triggerSearch"
                @keyup.enter="triggerSearch"
              />
              <button
                v-if="creatorId !== null"
                type="button"
                class="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-red-500"
                title="清除建立者篩選"
                @click="clearCreatorId"
              >
                <el-icon><i-ep-close /></el-icon>
              </button>
            </div>
          </div>
          <span
            v-if="creatorIdError"
            id="admin-catalog-creator-id-error"
            class="text-xs text-red-500"
          >
            {{ creatorIdError }}
          </span>
        </div>
      </div>
    </template>
  </BaseListToolbar>
</template>

<style scoped>
:deep(.el-select__wrapper) {
  box-shadow: none !important;
  background-color: transparent !important;
}
</style>
