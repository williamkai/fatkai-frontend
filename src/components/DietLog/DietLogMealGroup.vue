<script setup lang="ts">
import { ref } from 'vue'
import type { DietLogItem } from '@/api/diet-log'
import { Plus, Delete, Edit, Check } from '@element-plus/icons-vue'

defineProps<{
  title: string
  items: DietLogItem[]
  icon: string
  color: string
  loading: boolean
}>()

const emit = defineEmits<{
  (e: 'add'): void
  (e: 'delete', id: number): void
  (e: 'update', id: number, servingCount: number): void
}>()

// 控制編輯狀態
const editingId = ref<number | null>(null)
const tempServing = ref<number>(1)

const startEdit = (item: DietLogItem) => {
  editingId.value = item.id
  tempServing.value = item.serving_count
}

const confirmEdit = () => {
  if (editingId.value !== null) {
    emit('update', editingId.value, tempServing.value)
    editingId.value = null
  }
}
</script>

<template>
  <div class="space-y-3">
    <div class="flex justify-between items-center px-1">
      <h3 class="font-bold text-gray-800 dark:text-gray-100 flex items-center gap-3 text-lg">
        <div :class="`w-8 h-8 rounded-xl ${color} bg-opacity-20 flex items-center justify-center text-lg`">
          {{ icon }}
        </div>
        {{ title }}
      </h3>

      <div class="flex items-center gap-3">
        <div v-if="items.length > 0" class="text-xs font-bold text-gray-400 hidden sm:block">
          共 {{ Math.round(items.reduce((sum, i) => sum + i.record_info.nutrients.calories, 0)) }} kcal
        </div>

        <button
          @click="emit('add')"
          class="text-xs font-bold text-indigo-600 bg-indigo-50 dark:bg-indigo-900/30 dark:text-indigo-400 px-2 py-1.5 rounded-lg hover:bg-indigo-100 transition-colors flex items-center gap-1"
        >
          <el-icon><Plus /></el-icon>
          <span class="hidden sm:inline">紀錄</span>
        </button>
      </div>
    </div>

    <div
      v-if="items.length > 0"
      class="bg-white dark:bg-zinc-800 rounded-2xl border border-gray-100 dark:border-zinc-700 overflow-hidden shadow-sm"
    >
      <div
        v-for="item in items"
        :key="item.id"
        class="group relative p-4 flex justify-between items-center border-b border-gray-50 dark:border-zinc-700/50 last:border-none hover:bg-gray-50 dark:hover:bg-zinc-700/30 transition-colors"
      >
        <div class="flex items-center gap-4 relative z-10 flex-1 min-w-0">
          <div :class="`w-1 h-8 rounded-full ${color.replace('bg-', 'bg-')}`"></div>

          <div class="min-w-0">
            <p class="font-bold text-gray-800 dark:text-gray-100 text-base truncate pr-2">
              {{ item.record_info.food_name }}
            </p>

            <div v-if="editingId === item.id" class="flex items-center gap-2 mt-1" @click.stop>
              <el-input-number
                v-model="tempServing"
                :min="0.1"
                :step="0.5"
                :precision="1"
                size="small"
                class="!w-[100px]"
              />
              <button
                @click="confirmEdit"
                class="p-1 bg-green-100 text-green-600 rounded-md hover:bg-green-200"
              >
                <el-icon><Check /></el-icon>
              </button>
            </div>

            <div v-else class="flex items-center gap-2 text-xs text-gray-400 mt-1 cursor-pointer hover:text-indigo-500 transition-colors" @click="startEdit(item)">
              <span class="bg-gray-100 dark:bg-zinc-700 px-1.5 py-0.5 rounded text-[10px] tracking-wide uppercase">
                {{ item.record_info.brand || 'GENERIC' }}
              </span>
              <span>× {{ item.serving_count }} (點擊修改)</span>
            </div>
          </div>
        </div>

        <div class="flex items-center gap-3 relative z-10 pl-2">
          <div class="text-right">
            <span class="block font-black text-gray-700 dark:text-gray-200 text-lg leading-none">
              {{ Math.round(item.record_info.nutrients.calories) }}
            </span>
            <span class="text-[10px] text-gray-400 uppercase font-bold tracking-wider">kcal</span>
          </div>

          <div class="flex items-center gap-1 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity">
            <button
              @click="startEdit(item)"
              class="p-1.5 text-gray-400 hover:text-indigo-600 hover:bg-indigo-50 dark:hover:bg-zinc-700 rounded-lg transition-colors"
              title="編輯"
            >
              <el-icon><Edit /></el-icon>
            </button>
            <button
              @click="emit('delete', item.id)"
              class="p-1.5 text-gray-400 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors"
              title="刪除"
            >
              <el-icon><Delete /></el-icon>
            </button>
          </div>
        </div>
      </div>
    </div>

    <div
      v-else
      @click="emit('add')"
      class="h-20 border-2 border-dashed border-gray-100 dark:border-zinc-800 rounded-2xl flex flex-col items-center justify-center text-gray-400 text-sm cursor-pointer hover:border-indigo-200 hover:text-indigo-400 hover:bg-indigo-50/30 transition-all gap-1 group"
    >
      <el-icon class="text-xl group-hover:scale-110 transition-transform"><Plus /></el-icon>
      <span class="text-xs">紀錄{{ title }}</span>
    </div>
  </div>
</template>
