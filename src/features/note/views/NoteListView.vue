<script setup lang="ts">
import type { NoteQueryParams } from '../types'

const router = useRouter()
const {
  isLoading,
  notes,
  total,
  queryParams: _queryParams,
  fetchNotes,
  handleSearch,
  handleTagFilter,
  handleDelete,
} = useNoteList({ fetchListOnMount: true })

// 2. 強制轉型，消除可選屬性帶來的 undefined 型別報錯
const queryParams = _queryParams as Required<NoteQueryParams>

const tagInput = ref(queryParams.tag ?? '')

const goToDetail = (id: number): void => {
  void router.push({ name: 'NoteDetail', params: { id } })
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
      v-model:keyword="queryParams.keyword"
      placeholder="關鍵字搜尋..."
      :show-view-mode="false"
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
    </BaseListToolbar>

    <div class="relative min-h-100">
      <BaseLoading :active="isLoading" />

      <BaseEmptyState
        v-if="!isLoading && notes.length === 0"
        title="還沒有任何筆記"
        description="點擊上方按鈕開始撰寫你的第一則靈感"
        action-label="立即撰寫第一則筆記"
        @action="handleAction"
      />
      <div v-else class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4 gap-6">
        <NoteCard
          v-for="note in notes"
          :key="note.id"
          :note="note"
          @click="goToDetail(note.id)"
          @delete="handleDelete"
        />
      </div>

      <div class="mt-10 flex justify-center">
        <BasePagination
          :total="total"
          :page-size="queryParams.per_page"
          v-model:current-page="queryParams.page"
          @change="fetchNotes"
        />
      </div>
    </div>

    <button type="button" aria-label="新增筆記" @click="handleAction()" class="app-fab-glass">
      <el-icon><i-ep-plus /></el-icon>
    </button>
  </div>
</template>
