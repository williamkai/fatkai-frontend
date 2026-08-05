<script setup lang="ts">
const router = useRouter()
const route = useRoute()

/** 從網址帶入固定標籤（例如導覽頁連到 /articles?tag=xxx），只在進頁當下讀取一次作為初始篩選 */
const initialTag = typeof route.query.tag === 'string' ? route.query.tag : undefined

const { isLoading, notes, total, queryParams, handleSearch, handleTagFilter, changePage } =
  usePublicNoteList({
    tag: initialTag,
  })

const tagInput = ref(queryParams.tag ?? '')

const goToDetail = (id: number): void => {
  void router.push({ name: 'PublicNoteDetail', params: { id } })
}

const clearTagFilter = (): void => {
  tagInput.value = ''
  handleTagFilter('')
  void router.replace({ name: 'PublicNoteList' })
}
</script>

<template>
  <div class="space-y-6 pb-10 max-w-6xl mx-auto">
    <BasePageHeader
      title="公開文章"
      subtitle="探索社群分享的筆記與靈感"
      icon="/images/note/blogging.png"
      theme="purple"
      layout="center"
    />

    <BaseListToolbar
      :keyword="queryParams.keyword ?? ''"
      placeholder="搜尋公開文章..."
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
    </BaseListToolbar>

    <div
      v-if="queryParams.tag"
      class="flex items-center gap-2 text-sm text-gray-500 dark:text-zinc-400"
    >
      <span>篩選標籤：#{{ queryParams.tag }}</span>
      <button
        type="button"
        class="text-purple-600 dark:text-purple-400 hover:underline"
        @click="clearTagFilter"
      >
        清除篩選
      </button>
    </div>

    <div class="relative min-h-100">
      <BaseLoading :active="isLoading" />

      <BaseEmptyState
        v-if="!isLoading && notes.length === 0"
        title="尚無公開文章"
        description="目前還沒有人分享公開筆記"
      />

      <div v-else class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
        <NoteCard
          v-for="note in notes"
          :key="note.id"
          :note="note"
          :show-delete="false"
          @click="goToDetail(note.id)"
        />
      </div>

      <div class="flex justify-center mt-8">
        <BasePagination
          :total="total"
          :page-size="queryParams.per_page || 12"
          v-model:current-page="queryParams.page!"
          @change="changePage"
        />
      </div>
    </div>
  </div>
</template>
