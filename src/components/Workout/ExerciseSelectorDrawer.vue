<script setup lang="ts">
import { ref, watch } from 'vue'
import { Search, Plus } from '@element-plus/icons-vue'
import { useExerciseList } from '@/composables/useExerciseList'
import type { ExerciseItem } from '@/api/exercise'
import ExerciseFormDialog from '@/components/Exercise/ExerciseFormDialog.vue'

const props = defineProps<{
  visible: boolean
}>()

const emit = defineEmits<{
  (e: 'update:visible', val: boolean): void
  (e: 'select', item: ExerciseItem): void
}>()

// 使用 Composable
const { exerciseList, queryParams, fetchExercises } = useExerciseList()
const showCreateDialog = ref(false)

// 監聽開啟，自動抓資料
watch(
  () => props.visible,
  (val) => {
    if (val) {
      fetchExercises()
    }
  },
)

const handleSelect = (ex: ExerciseItem) => {
  emit('select', ex)
  // 選擇後是否關閉視窗？通常可以保持開啟讓使用者連選，或是關閉
  // 這裡我們先不關閉，讓父層決定
}

const handleCreateSuccess = () => {
  fetchExercises()
}

const close = () => {
  emit('update:visible', false)
}
</script>

<template>
  <el-drawer
    :model-value="visible"
    @update:model-value="close"
    title="選擇動作"
    direction="btt"
    size="80%"
    append-to-body
    class="!rounded-t-3xl"
  >
    <div class="flex flex-col h-full">
      <div class="px-4 pb-2">
        <div class="relative">
          <el-icon class="absolute left-3 top-3 text-gray-400"><Search /></el-icon>
          <input
            v-model="queryParams.keyword"
            type="text"
            placeholder="搜尋動作..."
            class="w-full bg-gray-100 dark:bg-zinc-800 py-2.5 pl-10 pr-4 rounded-xl outline-none focus:ring-2 focus:ring-indigo-500 dark:text-white"
          />
        </div>
      </div>

      <div class="flex-1 overflow-y-auto p-4 space-y-2">
        <div
          v-for="ex in exerciseList"
          :key="ex.id"
          @click="handleSelect(ex)"
          class="p-3 bg-white dark:bg-zinc-900 border border-gray-100 dark:border-zinc-800 rounded-xl flex justify-between items-center cursor-pointer hover:border-indigo-500 transition-all"
        >
          <div>
            <div class="font-bold text-gray-800 dark:text-white">{{ ex.name }}</div>
            <div class="text-xs text-gray-400">{{ ex.part }} · {{ ex.type }}</div>
          </div>
          <el-icon class="text-indigo-500"><Plus /></el-icon>
        </div>

        <div v-if="exerciseList.length === 0" class="text-center py-8 text-gray-400">
          <p>找不到動作？</p>
          <button @click="showCreateDialog = true" class="text-indigo-500 font-bold mt-2">
            建立新動作
          </button>
        </div>
      </div>
    </div>

    <ExerciseFormDialog
      v-model="showCreateDialog"
      :edit-data="null"
      @success="handleCreateSuccess"
    />
  </el-drawer>
</template>
