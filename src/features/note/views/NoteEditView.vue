<script setup lang="ts">
import { NOTE_VISIBILITY_OPTIONS } from '../constants/noteVisibility'

const {
  isEditMode,
  isLoading,
  isReady,
  isSaving,
  isUploadPending,
  form,
  setUploadPending,
  handleSave,
  goBack,
} = useNoteEditFlow()
</script>

<template>
  <div class="max-w-7xl mx-auto pb-24 lg:pb-12 space-y-6">
    <div
      class="flex items-center justify-between sticky top-0 bg-gray-50/80 dark:bg-zinc-950/80 backdrop-blur-md z-40 py-4 px-2"
    >
      <button
        type="button"
        :disabled="isSaving || isUploadPending"
        class="text-gray-400 hover:text-gray-600 font-bold flex items-center gap-1 transition-colors disabled:cursor-not-allowed disabled:opacity-50"
        @click="goBack"
      >
        <el-icon>
          <i-ep-close />
        </el-icon>
        放棄更改
      </button>

      <div class="flex items-center gap-4">
        <span v-if="isUploadPending" class="text-xs text-indigo-500 animate-pulse font-bold">
          圖片上傳中...
        </span>
        <span v-else-if="isSaving" class="text-xs text-indigo-500 animate-pulse font-bold">
          同步中...
        </span>

        <button
          type="button"
          :disabled="isSaving || isUploadPending"
          class="px-8 py-2.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-black rounded-2xl shadow-xl shadow-indigo-500/30 transition-all active:scale-95"
          @click="handleSave"
        >
          {{ isEditMode ? '儲存更新' : '發佈靈感' }}
        </button>
      </div>
    </div>

    <BaseLoading :active="isLoading" />

    <div v-if="isReady" class="space-y-6 animate-fade-in px-2">
      <div class="title-container">
        <label for="note-title" class="sr-only">筆記標題</label>

        <el-input
          id="note-title"
          v-model="form.title"
          name="title"
          placeholder="在此輸入震撼人心的標題..."
          class="huge-title-input"
          autofocus
        />
      </div>

      <BaseCard class="p-2! border-none! shadow-none!">
        <VditorEditor v-model="form.content" @upload-pending-change="setUploadPending" />
      </BaseCard>

      <div class="app-card rounded-3xl p-6 flex items-center gap-4">
        <div
          class="w-12 h-12 rounded-2xl bg-emerald-50 dark:bg-emerald-900/30 flex items-center justify-center text-emerald-600 shrink-0"
          aria-hidden="true"
        >
          <el-icon :size="20">
            <i-ep-view />
          </el-icon>
        </div>

        <div class="flex-1 min-w-0">
          <p class="block text-[10px] font-black app-text-muted uppercase tracking-widest mb-1">
            可見性
          </p>

          <el-radio-group
            v-model="form.visibility"
            name="visibility"
            aria-label="筆記可見性"
            class="flex flex-wrap gap-3"
          >
            <el-radio
              v-for="opt in NOTE_VISIBILITY_OPTIONS"
              :key="opt.value"
              :value="opt.value"
              border
            >
              {{ opt.label }}
            </el-radio>
          </el-radio-group>

          <p class="text-xs app-text-muted mt-2">公開筆記之後可出現在全站文章列表（功能開發中）</p>
        </div>
      </div>

      <div class="app-card rounded-3xl p-6 flex items-center gap-4">
        <div
          class="w-12 h-12 rounded-2xl bg-indigo-50 dark:bg-indigo-900/30 flex items-center justify-center text-indigo-500 shrink-0"
          aria-hidden="true"
        >
          <el-icon :size="20">
            <i-ep-edit-pen />
          </el-icon>
        </div>

        <div class="flex-1 min-w-0">
          <label
            for="note-tags"
            class="block text-[10px] font-black app-text-muted uppercase tracking-widest mb-1"
          >
            Tags（以逗號分隔）
          </label>

          <el-input
            id="note-tags"
            v-model="form.tags"
            name="tags"
            class="note-tags-input"
            placeholder="例如: 想法, 專案開發, 讀書心得"
            variant="plain"
          />
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>
.huge-title-input :deep(.el-input__inner) {
  font-size: 3.5rem;
  font-weight: 900;
  height: auto;
  line-height: 1.1;
  padding: 0;
  color: var(--el-text-color-primary);
}

.huge-title-input :deep(.el-input__wrapper) {
  background: transparent !important;
  box-shadow: none !important;
  padding: 0;
}

@media (max-width: 768px) {
  .huge-title-input :deep(.el-input__inner) {
    font-size: 2.2rem;
  }
}

/* Tags：plain 輸入框跟隨 :root / .dark 的 --text-*（Element 預設未跟 html.dark） */
.note-tags-input :deep(.el-input__wrapper) {
  background-color: transparent !important;
  box-shadow: none !important;
  padding-left: 0;
  padding-right: 0;
}

.note-tags-input :deep(.el-input__inner) {
  color: var(--text-primary);
}

.note-tags-input :deep(.el-input__inner::placeholder) {
  color: var(--text-secondary);
}
</style>
