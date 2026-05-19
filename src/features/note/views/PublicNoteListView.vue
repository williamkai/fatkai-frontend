<script setup lang="ts">
import type { NotePublicQueryParams, NotePublicRead, NoteRead } from '../types'

const router = useRouter()
const {
  isLoading,
  notes,
  total,
  queryParams: _queryParams,
  handleSearch,
  changePage,
} = usePublicNoteList()

const queryParams = _queryParams as Required<NotePublicQueryParams>

const toCardNote = (note: NotePublicRead): NoteRead => ({
  ...note,
  tags: note.tags ?? [],
  visibility: 'public',
})

const goToDetail = (id: number) => {
  router.push({ name: 'PublicNoteDetail', params: { id } })
}
</script>

<template>
  <div class="space-y-6 pb-10 max-w-6xl mx-auto">
    <BasePageHeader
      title="公開文章"
      subtitle="探索社群分享的筆記與靈感"
      icon="/images/note/note.png"
      theme="purple"
      layout="center"
    />

    <BaseListToolbar
      v-model:keyword="queryParams.keyword"
      placeholder="搜尋公開文章..."
      :show-view-mode="false"
      @search="handleSearch"
    />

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
          :note="toCardNote(note)"
          :show-delete="false"
          @click="goToDetail(note.id)"
        />
      </div>

      <div v-if="total > queryParams.per_page" class="flex justify-center mt-8">
        <el-pagination
          v-model:current-page="queryParams.page"
          :page-size="queryParams.per_page"
          :total="total"
          layout="prev, pager, next"
          @current-change="changePage"
        />
      </div>
    </div>
  </div>
</template>
