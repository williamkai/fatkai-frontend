<script setup lang="ts">
import { WEEKDAY_SHORT_LABEL } from '../constants'
import { useStudentProgram, WEEKDAYS } from '../composables/useStudentProgram'
import { useTemplateContentLoader } from '../composables/useTemplateContentLoader'
import { emptyEditableContent, isEmptyContent } from '../utils/trainingContent'

const props = defineProps<{
  relationshipId: number
}>()

const {
  program,
  days,
  isLoading,
  isSaving,
  loadFailed,
  isDirty,
  fetchProgram,
  setDayContent,
  save,
  removeProgram,
} = useStudentProgram(props.relationshipId)
const { loadTemplateContent } = useTemplateContentLoader()

const selectedWeekday = ref<number>(1)
const showTemplatePicker = ref(false)

const handleTemplateSelect = async (templateId: number): Promise<void> => {
  // 載入模板期間使用者可能切換星期；內容要套在點選當下的那一天
  const weekday = selectedWeekday.value
  const content = await loadTemplateContent(templateId)
  if (content) setDayContent(weekday, content)
}

const clearDay = (): void => {
  setDayContent(selectedWeekday.value, emptyEditableContent())
}
</script>

<template>
  <div class="space-y-4" data-test="student-program-panel">
    <BaseEmptyState
      v-if="loadFailed && !isLoading"
      title="載入失敗"
      description="暫時無法取得每週課表，請稍後重試"
      action-label="重新載入"
      @action="fetchProgram"
    />

    <div v-else v-loading="isLoading" class="coaching-editor space-y-5 min-h-24">
      <p class="text-xs text-gray-500 dark:text-gray-400">
        <template v-if="program">週一到週日每天一格，沒有內容的星期是休息日。</template>
        <template v-else>這位學員還沒有每週課表；安排好至少一天後儲存即建立。</template>
      </p>

      <div class="grid grid-cols-7 gap-1">
        <button
          v-for="weekday in WEEKDAYS"
          :key="weekday"
          type="button"
          data-test="program-weekday"
          :class="[
            'rounded-xl border py-3 text-center transition-colors focus-visible:outline-2 focus-visible:outline-indigo-500',
            weekday === selectedWeekday
              ? 'border-indigo-600 bg-indigo-600 text-white shadow-sm dark:border-indigo-500 dark:bg-indigo-500'
              : 'border-gray-200 bg-white text-gray-600 hover:border-indigo-300 dark:border-zinc-700 dark:bg-zinc-900 dark:text-zinc-300 dark:hover:border-indigo-500',
          ]"
          :aria-pressed="weekday === selectedWeekday"
          :aria-label="`週${WEEKDAY_SHORT_LABEL[weekday]}`"
          @click="selectedWeekday = weekday"
        >
          <span class="block text-sm font-bold">{{ WEEKDAY_SHORT_LABEL[weekday] }}</span>
          <span class="block text-[10px] opacity-80">
            {{ isEmptyContent(days[weekday]!) ? '休息' : '有安排' }}
          </span>
        </button>
      </div>

      <h3 class="px-1 text-sm font-bold text-gray-800 dark:text-zinc-100">
        週{{ WEEKDAY_SHORT_LABEL[selectedWeekday] }}的訓練安排
      </h3>

      <TrainingContentEditor v-model="days[selectedWeekday]!">
        <template #actions>
          <div class="flex flex-wrap gap-2">
            <el-button
              size="small"
              round
              data-test="program-template"
              @click="showTemplatePicker = true"
            >
              從模板複製
            </el-button>
            <el-button size="small" round data-test="program-clear" @click="clearDay">
              改為休息
            </el-button>
          </div>
        </template>
      </TrainingContentEditor>

      <div
        class="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-gray-200 bg-white p-4 dark:border-zinc-700 dark:bg-zinc-900"
      >
        <el-button
          v-if="program"
          type="danger"
          plain
          round
          size="small"
          data-test="program-delete"
          @click="removeProgram"
        >
          刪除課表
        </el-button>
        <span v-else></span>
        <el-button
          type="primary"
          round
          data-test="program-save"
          :loading="isSaving"
          :disabled="!isDirty"
          @click="save"
        >
          儲存課表
        </el-button>
      </div>
    </div>

    <TemplatePickerDialog v-model:visible="showTemplatePicker" @select="handleTemplateSelect" />
  </div>
</template>
