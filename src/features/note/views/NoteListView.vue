<script setup lang="ts">
import { NOTE_VISIBILITY_FILTER_OPTIONS } from '../constants/noteVisibility'
import type { NoteVisibilityState } from '../types'

const router = useRouter()
const {
  isLoading,
  loadError,
  notes,
  total,
  queryParams,
  fetchNotes,
  handleSearch,
  handleTagFilter,
  handleVisibilityFilter,
  handleDelete,
} = useNoteList({ fetchListOnMount: true })

const tagInput = ref(queryParams.tag ?? '')

const { noteTagShortcuts, ensureLoaded: ensurePreferencesLoaded } = useUserPreferences()
onMounted(() => {
  void ensurePreferencesLoaded()
})

/** 點快篩標籤：再次點擊目前已選取的標籤等同清除篩選，同步更新標籤輸入框顯示。 */
const handleTagChipClick = (tag: string): void => {
  const next = (queryParams.tag ?? '') === tag ? '' : tag
  tagInput.value = next
  handleTagFilter(next)
}

const handleAction = (): void => {
  void router.push({ name: 'NoteCreate' })
}
</script>

<template>
  <div class="space-y-6 pb-10">
    <BasePageHeader
      title="個人筆記"
      subtitle="捕捉靈感，整理思緒"
      icon="/images/note/note.png"
      theme="purple"
      layout="center"
    />

    <BaseListToolbar
      :keyword="queryParams.keyword ?? ''"
      placeholder="關鍵字搜尋..."
      :show-view-mode="false"
      @update:keyword="queryParams.keyword = $event"
      @search="handleSearch"
    >
      <template #search-append>
        <input
          v-model="tagInput"
          type="text"
          aria-label="標籤篩選"
          placeholder="標籤"
          maxlength="50"
          class="w-20 bg-transparent border-none outline-none text-sm text-gray-700 dark:text-gray-200 placeholder-gray-400 px-2"
          @keyup.enter="handleTagFilter(tagInput)"
          @blur="handleTagFilter(tagInput)"
        />
      </template>

      <template #bottom>
        <div class="flex flex-col gap-3">
          <div class="flex justify-center">
            <el-radio-group
              :model-value="queryParams.visibility ?? ''"
              aria-label="筆記可見性篩選"
              size="small"
              class="flex flex-wrap justify-center gap-y-2"
              @update:model-value="
                (value) =>
                  handleVisibilityFilter((value || undefined) as NoteVisibilityState | undefined)
              "
            >
              <el-radio-button
                v-for="option in NOTE_VISIBILITY_FILTER_OPTIONS"
                :key="option.value ?? 'all'"
                :value="option.value ?? ''"
              >
                {{ option.label }}
              </el-radio-button>
            </el-radio-group>
          </div>

          <div
            v-if="noteTagShortcuts.length > 0"
            class="flex gap-2 overflow-x-auto pb-1 no-scrollbar"
          >
            <button
              v-for="tag in noteTagShortcuts"
              :key="tag"
              type="button"
              @click="handleTagChipClick(tag)"
              class="px-4 py-1.5 rounded-full text-xs font-bold transition-all whitespace-nowrap border active:scale-95"
              :class="
                (queryParams.tag ?? '') === tag
                  ? 'bg-indigo-600 text-white border-indigo-600 shadow-lg shadow-indigo-500/30'
                  : 'bg-white/80 dark:bg-zinc-800 text-gray-500 border-gray-200 dark:border-zinc-700 hover:border-indigo-300'
              "
            >
              #{{ tag }}
            </button>
          </div>
        </div>
      </template>
    </BaseListToolbar>

    <div class="relative min-h-100">
      <BaseLoading :active="isLoading" />

      <BaseEmptyState
        v-if="!isLoading && loadError"
        title="載入失敗"
        description="筆記暫時無法載入，請檢查網路後再試一次"
        action-label="重新載入"
        @action="fetchNotes"
      />
      <BaseEmptyState
        v-else-if="!isLoading && notes.length === 0"
        title="還沒有任何筆記"
        description="點擊上方按鈕開始撰寫你的第一則靈感"
        action-label="立即撰寫第一則筆記"
        @action="handleAction"
      />
      <ul v-else class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-6">
        <li v-for="note in notes" :key="note.id">
          <NoteCard
            :note="note"
            :to="{ name: 'NoteDetail', params: { id: note.id } }"
            @delete="handleDelete"
          />
        </li>
      </ul>

      <div class="mt-10 flex justify-center">
        <BasePagination
          :total="total"
          :page-size="queryParams.per_page || 12"
          v-model:current-page="queryParams.page!"
          @change="fetchNotes"
        />
      </div>
    </div>

    <button type="button" aria-label="新增筆記" @click="handleAction()" class="app-fab-glass">
      <el-icon><i-ep-plus /></el-icon>
    </button>
  </div>
</template>
