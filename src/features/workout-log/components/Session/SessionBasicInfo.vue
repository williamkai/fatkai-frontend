<script setup lang="ts">
import type { RestAlertMode } from '../../composables/useRestAlertPreference'

const title = defineModel<string>('title', { required: true })
const note = defineModel<string>('note')
const defaultRest = defineModel<number>('defaultRest', { default: 90 })
const restAlertMode = defineModel<RestAlertMode>('restAlertMode', { default: 'both' })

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

const REST_ALERT_OPTIONS: { value: RestAlertMode; label: string }[] = [
  { value: 'vibrate', label: '振動' },
  { value: 'sound', label: '嗶聲' },
  { value: 'both', label: '兩者' },
  { value: 'off', label: '關閉' },
]

/** 與 Element Plus 日期／時間選擇器同步：元件清空時為 undefined，對外仍維持字串 */
const datePickerModel = computed({
  get: () => (date.value ? date.value : undefined),
  set: (v: string | undefined) => {
    date.value = v ?? ''
  },
})
const startTimePickerModel = computed({
  get: () => (startTime.value ? startTime.value : undefined),
  set: (v: string | undefined) => {
    startTime.value = v ?? ''
  },
})
const endTimePickerModel = computed({
  get: () => (endTime.value ? endTime.value : undefined),
  set: (v: string | undefined) => {
    endTime.value = v ?? ''
  },
})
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
        <el-icon><i-ep-edit-pen /></el-icon> 補登/調整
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
        <el-icon><i-ep-setting /></el-icon>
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

    <div class="bg-gray-50 dark:bg-zinc-800 p-3 rounded-xl space-y-2">
      <div class="flex items-center gap-2 text-gray-500 dark:text-gray-400">
        <el-icon><i-ep-bell /></el-icon>
        <span class="text-xs font-bold">組休結束提醒</span>
      </div>
      <div class="grid grid-cols-4 gap-1.5">
        <button
          v-for="opt in REST_ALERT_OPTIONS"
          :key="opt.value"
          type="button"
          @click="restAlertMode = opt.value"
          class="py-1.5 rounded-lg text-[10px] font-bold border transition-all active:scale-95"
          :class="
            restAlertMode === opt.value
              ? 'bg-indigo-600 text-white border-indigo-600'
              : 'bg-white dark:bg-zinc-900 text-gray-400 border-gray-100 dark:border-zinc-700'
          "
        >
          {{ opt.label }}
        </button>
      </div>
      <p v-if="restAlertMode === 'off'" class="text-[10px] leading-relaxed text-gray-400 px-0.5">
        關閉提醒時，組休結束僅會收起計時列，請留意畫面變化。
      </p>
    </div>

    <div
      v-if="mode !== 'live'"
      class="space-y-2 pt-2 border-t border-gray-50 dark:border-zinc-800 animate-fade-in"
    >
      <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div class="sm:col-span-2">
          <label class="text-xs text-gray-400 font-bold ml-1">日期</label>
          <el-date-picker
            v-model="datePickerModel"
            type="date"
            value-format="YYYY-MM-DD"
            placeholder="選擇日期"
            class="session-datetime-field w-full!"
          />
        </div>
        <div class="min-w-0">
          <label class="text-xs text-gray-400 font-bold ml-1">開始時間（24 小時制）</label>
          <el-time-picker
            v-model="startTimePickerModel"
            format="HH:mm"
            value-format="HH:mm"
            placeholder="開始"
            class="session-datetime-field w-full!"
          />
        </div>
        <div class="min-w-0">
          <label class="text-xs text-gray-400 font-bold ml-1">結束時間（24 小時制）</label>
          <el-time-picker
            v-model="endTimePickerModel"
            format="HH:mm"
            value-format="HH:mm"
            placeholder="結束"
            class="session-datetime-field w-full!"
          />
        </div>
      </div>
      <p class="text-[11px] leading-relaxed text-gray-500 dark:text-gray-500 px-0.5">
        若結束時間的鐘面早於開始時間（例如 23:00 → 00:30），結束時間會自動帶入<strong
          class="font-bold text-gray-600 dark:text-gray-400"
          >隔天</strong
        >的日期。
      </p>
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
@reference '../../../../assets/main.css';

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

/* 與原本原生 input 區塊風格對齊（淺色） */
.session-datetime-field :deep(.el-input__wrapper) {
  @apply rounded-xl bg-gray-50 shadow-none;
}
.session-datetime-field :deep(.el-input__inner) {
  @apply text-sm font-bold text-gray-900;
}

/*
 * 深色：僅此元件內含 .session-datetime-field 的 el-date-editor／el-time-picker。
 * EP 摺疊框用 --el-fill-color-blank，Tailwind dark:bg 常被變數蓋過，改在 .dark 下覆寫變數。
 * （展開面板仍由 main.css 的 .dark .el-popper / .el-picker-panel 處理，此處不重複。）
 */
:global(.dark) .session-datetime-field {
  --el-fill-color-blank: #27272a;
  --el-input-bg-color: #27272a;
  --el-border-color: #3f3f46;
  --el-border-color-hover: #52525b;
  --el-text-color-regular: #e4e4e7;
  --el-text-color-placeholder: #71717a;
  --el-input-icon-color: #a1a1aa;
}
:global(.dark) .session-datetime-field :deep(.el-input__inner) {
  @apply text-white;
}
</style>
