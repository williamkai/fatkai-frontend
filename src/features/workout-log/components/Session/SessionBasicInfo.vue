<script setup lang="ts">
import { EditPen, Setting } from '@element-plus/icons-vue'

// 這裡使用 v-model 的多重綁定功能
const title = defineModel<string>('title', { required: true })
const note = defineModel<string>('note')
const defaultRest = defineModel<number>('defaultRest', { default: 90 })

// 手動模式的時間資料
const date = defineModel<string>('date')
const startTime = defineModel<string>('startTime')
const endTime = defineModel<string>('endTime')

defineProps<{
  mode: 'live' | 'manual' | 'edit'
}>()

const emit = defineEmits<{
  (e: 'toggleMode'): void
}>()

const TITLE_PRESETS = ['胸部訓練', '背部訓練', '腿部訓練', '肩部訓練', '手臂訓練', '核心/有氧']
</script>

<template>
  <div
    class="bg-white dark:bg-zinc-900 p-4 rounded-2xl border border-gray-100 dark:border-zinc-800 space-y-3 relative"
  >
    <div v-if="mode === 'live'" class="absolute right-4 top-4">
      <button
        @click="emit('toggleMode')"
        class="text-xs text-indigo-500 bg-indigo-50 dark:bg-indigo-900/30 px-2 py-1 rounded-lg font-bold flex items-center gap-1 hover:bg-indigo-100 transition-colors"
      >
        <el-icon><EditPen /></el-icon> 補登/調整
      </button>
    </div>

    <div>
      <label class="text-xs text-gray-400 font-bold ml-1">標題</label>
      <input
        v-model="title"
        type="text"
        class="w-full text-xl font-black bg-transparent border-none outline-none placeholder-gray-300 dark:text-white mb-2"
        placeholder="輸入訓練標題..."
      />
      <div class="flex gap-2 overflow-x-auto no-scrollbar pb-1">
        <button
          v-for="preset in TITLE_PRESETS"
          :key="preset"
          type="button"
          @click="title = preset"
          class="shrink-0 px-2.5 py-1 rounded-lg text-[10px] font-bold border transition-all active:scale-95"
          :class="
            title === preset
              ? 'bg-indigo-600 text-white border-indigo-600'
              : 'bg-gray-50 dark:bg-zinc-800 text-gray-400 border-gray-100 dark:border-zinc-700'
          "
        >
          {{ preset }}
        </button>
      </div>
    </div>

    <div class="flex items-center justify-between bg-gray-50 dark:bg-zinc-800 p-3 rounded-xl">
      <div class="flex items-center gap-2 text-gray-500 dark:text-gray-400">
        <el-icon><Setting /></el-icon>
        <span class="text-xs font-bold">預設組休時間</span>
      </div>
      <div class="flex items-center gap-2">
        <button @click="defaultRest = Math.max(30, defaultRest - 10)" class="btn-circle">-</button>
        <span class="text-sm font-black font-mono w-8 text-center dark:text-white"
          >{{ defaultRest }}s</span
        >
        <button @click="defaultRest += 10" class="btn-circle">+</button>
      </div>
    </div>

    <div
      v-if="mode !== 'live'"
      class="grid grid-cols-2 gap-3 pt-2 border-t border-gray-50 dark:border-zinc-800 animate-fade-in"
    >
      <div class="col-span-2">
        <label class="text-xs text-gray-400 font-bold ml-1">日期</label>
        <input
          type="date"
          v-model="date"
          class="w-full bg-gray-50 dark:bg-zinc-800 rounded-xl p-2.5 text-sm font-bold outline-none focus:ring-2 focus:ring-indigo-500/50 dark:text-white"
        />
      </div>
      <div>
        <label class="text-xs text-gray-400 font-bold ml-1">開始時間</label>
        <input
          type="time"
          v-model="startTime"
          class="w-full bg-gray-50 dark:bg-zinc-800 rounded-xl p-2.5 text-sm font-bold outline-none focus:ring-2 focus:ring-indigo-500/50 dark:text-white"
        />
      </div>
      <div>
        <label class="text-xs text-gray-400 font-bold ml-1">結束時間</label>
        <input
          type="time"
          v-model="endTime"
          class="w-full bg-gray-50 dark:bg-zinc-800 rounded-xl p-2.5 text-sm font-bold outline-none focus:ring-2 focus:ring-indigo-500/50 dark:text-white"
        />
      </div>
    </div>

    <div>
      <label class="text-xs text-gray-400 font-bold ml-1">筆記</label>
      <textarea
        v-model="note"
        rows="2"
        class="w-full text-sm bg-gray-50 dark:bg-zinc-800 rounded-xl p-3 border-none outline-none resize-none dark:text-gray-300 mt-1"
        placeholder="寫點筆記... (狀態、心情)"
      ></textarea>
    </div>
  </div>
</template>

<style scoped>
.animate-fade-in {
  animation: fadeIn 0.3s ease-out;
}
@keyframes fadeIn {
  from {
    opacity: 0;
    transform: translateY(-5px);
  }
  to {
    opacity: 1;
    transform: translateY(0);
  }
}
</style>
