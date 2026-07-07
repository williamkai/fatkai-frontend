<script setup lang="ts">
import { SystemModuleCode } from '@/core/types'
import { DIET_SEARCH_KEYWORD_MAX } from '@/features/user/constants/dietSearchKeywords'

const authStore = useAuthStore()
const canEdit = computed(() => authStore.hasModule(SystemModuleCode.DIET_LOG))

const {
  editableKeywords,
  isSaving,
  ensureLoaded,
  loadEditableFromState,
  addEditableKeyword,
  saveDietSearchKeywords,
  clearDietSearchKeywords,
} = useDietSearchKeywordsEditor()

const newKeyword = ref('')

onMounted(async () => {
  await ensureLoaded()
  loadEditableFromState()
})

const addKeyword = (): void => {
  const next = addEditableKeyword(editableKeywords.value, newKeyword.value)
  if (!next) return
  editableKeywords.value = next
  newKeyword.value = ''
}

const removeKeyword = (index: number): void => {
  editableKeywords.value = editableKeywords.value.filter((_, i) => i !== index)
}

const moveKeyword = (index: number, direction: -1 | 1): void => {
  const target = index + direction
  if (target < 0 || target >= editableKeywords.value.length) return
  const next = [...editableKeywords.value]
  const current = next[index]
  const swap = next[target]
  if (current === undefined || swap === undefined) return
  next[index] = swap
  next[target] = current
  editableKeywords.value = next
}

const handleSave = async (): Promise<void> => {
  await saveDietSearchKeywords(editableKeywords.value)
}

const handleReset = async (): Promise<void> => {
  await clearDietSearchKeywords()
}
</script>

<template>
  <div v-if="canEdit" class="pt-4 border-t border-gray-100 dark:border-zinc-700">
    <h3 class="text-sm font-bold text-gray-700 dark:text-gray-200 mb-2 text-center">
      飲食紀錄搜尋捷徑
    </h3>
    <p class="text-xs text-gray-400 text-center mb-4">
      在記錄飲食時可快速點選關鍵字搜尋，最多 {{ DIET_SEARCH_KEYWORD_MAX }} 個
    </p>

    <div class="flex flex-wrap gap-2 mb-4 min-h-8">
      <span
        v-for="(keyword, index) in editableKeywords"
        :key="`${keyword}-${index}`"
        class="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-gray-100 dark:bg-zinc-800 text-sm font-medium text-gray-700 dark:text-gray-200"
      >
        {{ keyword }}
        <button
          type="button"
          class="text-gray-400 hover:text-red-500 transition-colors"
          aria-label="移除"
          @click="removeKeyword(index)"
        >
          <el-icon><i-ep-close /></el-icon>
        </button>
        <button
          type="button"
          class="text-gray-400 hover:text-indigo-500 transition-colors disabled:opacity-30"
          :disabled="index === 0"
          aria-label="上移"
          @click="moveKeyword(index, -1)"
        >
          <el-icon><i-ep-arrow-up /></el-icon>
        </button>
        <button
          type="button"
          class="text-gray-400 hover:text-indigo-500 transition-colors disabled:opacity-30"
          :disabled="index === editableKeywords.length - 1"
          aria-label="下移"
          @click="moveKeyword(index, 1)"
        >
          <el-icon><i-ep-arrow-down /></el-icon>
        </button>
      </span>
    </div>

    <div class="flex gap-2 mb-4">
      <el-input
        v-model="newKeyword"
        maxlength="20"
        placeholder="新增關鍵字（如：雞胸肉）"
        @keyup.enter="addKeyword"
      />
      <button
        type="button"
        class="shrink-0 px-4 py-2 rounded-xl bg-gray-100 dark:bg-zinc-800 text-sm font-bold text-gray-600 dark:text-gray-300 hover:bg-gray-200 dark:hover:bg-zinc-700 transition-colors"
        @click="addKeyword"
      >
        新增
      </button>
    </div>

    <div class="flex flex-wrap justify-center gap-3">
      <button
        type="button"
        :disabled="isSaving"
        class="px-5 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl transition-all disabled:opacity-50"
        @click="handleSave"
      >
        {{ isSaving ? '儲存中...' : '儲存捷徑' }}
      </button>
      <button
        type="button"
        :disabled="isSaving"
        class="px-5 py-2.5 bg-gray-100 dark:bg-zinc-800 text-gray-600 dark:text-gray-300 font-bold rounded-xl hover:bg-gray-200 dark:hover:bg-zinc-700 transition-all disabled:opacity-50"
        @click="handleReset"
      >
        恢復預設
      </button>
    </div>
  </div>
</template>
