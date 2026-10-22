<script setup lang="ts">
import { PUBLIC_ARTICLE_TAGS } from '../constants/publicArticleTags'

const router = useRouter()
const route = useRoute()

/** 從網址帶入固定標籤（例如導覽頁連到 /articles?tag=xxx），只在進頁當下讀取一次作為初始篩選 */
const initialTag = typeof route.query.tag === 'string' ? route.query.tag : undefined

const {
  isLoading,
  loadError,
  notes,
  total,
  queryParams,
  handleSearch,
  handleTagFilter,
  changePage,
  fetchNotes,
} = usePublicNoteList({
  tag: initialTag,
})

const tagInput = ref(queryParams.tag ?? '')

/** 標籤快篩按鈕：沿用首頁同一份編輯清單，讓使用者不用手打就能查到有貼這些標籤的公開文章 */
const TAG_FILTER_CHIPS: readonly { tag: string; label: string }[] = [
  { tag: '', label: '全部' },
  ...PUBLIC_ARTICLE_TAGS.map(({ tag, label }) => ({ tag, label })),
]

/** 已在同一標籤時略過重送請求；公開讀取有共用 IP 限流（後端 public_note_read bucket），避免快速連點浪費額度 */
const handleChipClick = (tag: string): void => {
  if ((queryParams.tag ?? '') === tag) return
  tagInput.value = tag
  handleTagFilter(tag)
  void router.replace(tag ? { name: 'PublicNoteList', query: { tag } } : { name: 'PublicNoteList' })
}

const clearTagFilter = (): void => handleChipClick('')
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

      <template #bottom>
        <div
          class="bg-white dark:bg-zinc-800 p-1.5 rounded-2xl shadow-sm border border-gray-100 dark:border-zinc-700 flex items-center gap-2 overflow-hidden"
        >
          <div class="flex-1 flex flex-wrap justify-center gap-1.5">
            <button
              v-for="chip in TAG_FILTER_CHIPS"
              :key="chip.label"
              type="button"
              class="px-3 py-1.5 rounded-xl text-xs font-bold transition-all whitespace-nowrap border active:scale-95"
              :class="
                (queryParams.tag ?? '') === chip.tag
                  ? 'bg-purple-600 text-white border-purple-600 shadow-md shadow-purple-500/20'
                  : 'bg-gray-50 dark:bg-zinc-900/50 text-gray-600 dark:text-gray-300 border-transparent hover:bg-gray-100 dark:hover:bg-zinc-700'
              "
              @click="handleChipClick(chip.tag)"
            >
              {{ chip.label }}
            </button>
          </div>
        </div>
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

      <BaseLoadError v-if="!isLoading && loadError" @retry="fetchNotes" />
      <BaseEmptyState
        v-else-if="!isLoading && notes.length === 0"
        title="尚無公開文章"
        description="目前還沒有人分享公開筆記"
      />

      <ul v-else class="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
        <li v-for="note in notes" :key="note.id">
          <NoteCard
            hide-guide-tags
            :note="note"
            :to="{ name: 'PublicNoteDetail', params: { id: note.id } }"
            :show-delete="false"
          />
        </li>
      </ul>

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
