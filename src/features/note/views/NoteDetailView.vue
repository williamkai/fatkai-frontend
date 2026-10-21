<script setup lang="ts">
import { formatUtcIsoToTpeDateTime } from '@/core/utils/date'
const {
  note,
  isLoading,
  loadError,
  toc,
  visibilityLabel,
  visibilityBadgeClass,
  visibilityHint,
  goBack,
  goToEdit,
  confirmDelete,
  handleTocJump,
  setRenderedHeadings,
} = useNoteDetailPageFlow()
</script>

<template>
  <div class="max-w-7xl mx-auto pb-24 lg:pb-12">
    <button
      type="button"
      class="mb-6 flex items-center text-sm text-gray-500 transition-colors hover:text-indigo-600 dark:text-gray-400 dark:hover:text-indigo-400"
      @click="goBack"
    >
      <el-icon class="mr-1">
        <i-ep-back />
      </el-icon>
      返回筆記列表
    </button>

    <BaseLoading :active="isLoading" />

    <div
      v-if="loadError && !isLoading"
      class="rounded-2xl border border-gray-100 bg-white px-6 py-12 shadow-sm dark:border-zinc-800 dark:bg-zinc-900"
    >
      <BaseEmptyState title="無法顯示筆記" :description="loadError" />

      <div class="mt-6 flex justify-center">
        <button
          type="button"
          class="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-bold text-white transition-colors hover:bg-indigo-700"
          @click="goBack"
        >
          返回筆記列表
        </button>
      </div>
    </div>

    <div v-else-if="note && !isLoading" class="flex flex-col gap-8 lg:flex-row">
      <article
        class="min-w-0 flex-1 rounded-2xl border border-gray-100 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900 lg:p-10"
      >
        <header class="mb-8 border-b border-gray-100 pb-8 dark:border-zinc-800">
          <h1
            class="mb-4 text-3xl leading-tight font-extrabold text-gray-900 dark:text-white lg:text-4xl"
          >
            {{ note.title }}
          </h1>

          <div class="flex flex-wrap items-center gap-4 text-sm text-gray-500 dark:text-gray-400">
            <span class="rounded-md px-2.5 py-0.5 font-medium" :class="visibilityBadgeClass">
              {{ visibilityLabel }}
            </span>

            <span class="flex items-center">
              <el-icon class="mr-1">
                <i-ep-calendar />
              </el-icon>
              更新於 {{ formatUtcIsoToTpeDateTime(note.updated_at) }}
            </span>

            <div v-if="note.tags" class="flex flex-wrap gap-2">
              <span
                v-for="tag in note.tags"
                :key="tag"
                class="rounded-md bg-indigo-50 px-2.5 py-0.5 font-medium text-indigo-600 dark:bg-indigo-900/30 dark:text-indigo-400"
              >
                #{{ tag.trim() }}
              </span>
            </div>
          </div>

          <p v-if="visibilityHint" class="mt-3 text-xs text-gray-500 dark:text-gray-400">
            {{ visibilityHint }}
          </p>
        </header>

        <VditorPreview :content="note.content" @headings-ready="setRenderedHeadings" />
      </article>

      <aside class="w-full shrink-0 lg:w-62">
        <div class="sticky top-24 space-y-6">
          <NoteDetailSidebar
            :toc="toc"
            @jump="handleTocJump"
            @goback="goBack"
            @edit="goToEdit"
            @delete="confirmDelete"
          />
        </div>
      </aside>
    </div>
  </div>
</template>
