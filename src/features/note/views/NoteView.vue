<script setup lang="ts">
import BaseCard from '@/components/Base/BaseCard.vue'
import BaseLoading from '@/components/Base/BaseLoading.vue'
import BasePagination from '@/components/Base/BasePagination.vue'
import PageHeader from '@/components/Base/PageHeader.vue'
import { Delete, Plus, Search } from '@element-plus/icons-vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { onMounted, reactive, ref } from 'vue'
import { noteAPI } from '../api'
import VditorEditor from '../components/VditorEditor.vue'
import type { NoteQueryParams, NoteRead } from '../types'

// --- 狀態管理 ---
const notes = ref<NoteRead[]>([])
const total = ref(0)
const isLoading = ref(false)
const isSaving = ref(false)

const queryParams = reactive<NoteQueryParams>({
  page: 1,
  per_page: 10,
  keyword: '',
})

// 當前正在編輯的筆記狀態
const currentNote = reactive({
  id: 0,
  title: '',
  content: '',
  tags: '',
})

// --- 邏輯處理 ---
const fetchNotes = async () => {
  isLoading.value = true
  try {
    const res = await noteAPI.list(queryParams)
    if (res.result) {
      notes.value = res.data.items
      total.value = res.data.total
    }
  } catch (error) {
    console.error(error)
  } finally {
    isLoading.value = false
  }
}

const handleCreate = () => {
  currentNote.id = 0
  currentNote.title = ''
  currentNote.content = ''
  currentNote.tags = ''
}

const handleEdit = (note: NoteRead) => {
  currentNote.id = note.id
  currentNote.title = note.title
  currentNote.content = note.content
  currentNote.tags = note.tags || ''
  // 捲動到編輯區域 (如果是手機版)
  window.scrollTo({ top: 0, behavior: 'smooth' })
}

const handleSave = async () => {
  if (!currentNote.title || !currentNote.content) {
    ElMessage.warning('請填寫標題與內容')
    return
  }

  isSaving.value = true
  try {
    if (currentNote.id === 0) {
      await noteAPI.create({
        title: currentNote.title,
        content: currentNote.content,
        tags: currentNote.tags,
      })
      ElMessage.success('筆記建立成功')
    } else {
      await noteAPI.update(currentNote.id, {
        title: currentNote.title,
        content: currentNote.content,
        tags: currentNote.tags,
      })
      ElMessage.success('筆記更新成功')
    }
    fetchNotes()
    handleCreate() // 儲存後清空
  } catch (error) {
    console.error(error)
  } finally {
    isSaving.value = false
  }
}

const handleDelete = async (note: NoteRead) => {
  try {
    await ElMessageBox.confirm(`確定要刪除「${note.title}」嗎？`, '警告', { type: 'warning' })
    await noteAPI.delete(note.id)
    ElMessage.success('刪除成功')
    fetchNotes()
    if (currentNote.id === note.id) handleCreate()
  } catch (e) {
    console.error(e)
  }
}

onMounted(() => {
  fetchNotes()
})
</script>

<template>
  <div class="space-y-6">
    <PageHeader
      title="個人筆記"
      subtitle="紀錄學習靈感與生活點滴"
      icon="📝"
      theme="indigo"
      layout="center"
    />

    <div class="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <div class="lg:col-span-8 order-2 lg:order-1">
        <BaseCard class="h-full">
          <div class="space-y-4">
            <div class="flex items-center justify-between gap-4">
              <el-input
                v-model="currentNote.title"
                placeholder="請輸入筆記標題..."
                class="title-input"
              />
              <button
                @click="handleSave"
                :disabled="isSaving"
                class="px-6 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-bold rounded-xl transition-all disabled:opacity-50"
              >
                {{ isSaving ? '儲存中...' : '儲存筆記' }}
              </button>
            </div>

            <VditorEditor v-model="currentNote.content" />

            <div class="pt-2">
              <el-input
                v-model="currentNote.tags"
                placeholder="標籤 (用逗號分隔，例如：Vue, FastAPI)"
                size="small"
              >
                <template #prefix>#</template>
              </el-input>
            </div>
          </div>
        </BaseCard>
      </div>

      <div class="lg:col-span-4 order-1 lg:order-2 space-y-4">
        <BaseCard>
          <div class="flex flex-col gap-4">
            <div class="flex items-center justify-between">
              <h3 class="font-bold text-gray-800 dark:text-white">筆記列表</h3>
              <button
                @click="handleCreate"
                class="p-2 text-indigo-600 hover:bg-indigo-50 dark:hover:bg-indigo-900/30 rounded-lg transition-colors"
              >
                <el-icon><Plus /></el-icon>
              </button>
            </div>

            <el-input
              v-model="queryParams.keyword"
              placeholder="搜尋筆记..."
              @keyup.enter="fetchNotes"
            >
              <template #prefix
                ><el-icon><Search /></el-icon
              ></template>
            </el-input>

            <div class="relative min-h-[300px]">
              <BaseLoading :active="isLoading" theme="indigo" />

              <div v-if="notes.length === 0" class="py-10 text-center text-gray-400">
                尚未建立筆記
              </div>

              <div class="space-y-3">
                <div
                  v-for="note in notes"
                  :key="note.id"
                  @click="handleEdit(note)"
                  :class="[
                    'p-4 rounded-2xl border transition-all cursor-pointer group',
                    currentNote.id === note.id
                      ? 'border-indigo-500 bg-indigo-50/50 dark:bg-indigo-900/20'
                      : 'border-transparent hover:bg-gray-50 dark:hover:bg-zinc-800',
                  ]"
                >
                  <div class="flex justify-between items-start">
                    <div class="flex-1 min-w-0">
                      <p class="font-bold text-gray-900 dark:text-white truncate">
                        {{ note.title }}
                      </p>
                      <p class="text-xs text-gray-400 mt-1">{{ note.updated_at.split('T')[0] }}</p>
                    </div>
                    <button
                      @click.stop="handleDelete(note)"
                      class="opacity-0 group-hover:opacity-100 p-1.5 text-gray-400 hover:text-red-500 transition-all"
                    >
                      <el-icon><Delete /></el-icon>
                    </button>
                  </div>
                </div>
              </div>

              <BasePagination
                :total="total"
                :page-size="queryParams.per_page ?? 10"
                :current-page="queryParams.page ?? 1"
                @change="fetchNotes"
                theme="indigo"
                class="mt-4"
              />
            </div>
          </div>
        </BaseCard>
      </div>
    </div>
  </div>
</template>

<style scoped>
.title-input :deep(.el-input__wrapper) {
  box-shadow: none;
  background-color: transparent;
  padding: 0;
}
.title-input :deep(.el-input__inner) {
  font-size: 1.5rem;
  font-weight: 800;
  color: var(--text-primary);
}
</style>
