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
  const content = await loadTemplateContent(templateId)
  if (content) setDayContent(selectedWeekday.value, content)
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
      description="暫時無法取得週期計畫，請稍後重試"
      action-label="重新載入"
      @action="fetchProgram"
    />

    <div v-else v-loading="isLoading" class="space-y-4 min-h-24">
      <p class="text-xs text-gray-500 dark:text-gray-400">
        <template v-if="program">週一到週日每天一格，沒有內容的星期是休息日。</template>
        <template v-else>這位學員還沒有週期計畫；安排好至少一天後儲存即建立。</template>
      </p>

      <div class="grid grid-cols-7 gap-1">
        <button
          v-for="weekday in WEEKDAYS"
          :key="weekday"
          type="button"
          data-test="program-weekday"
          :class="[
            'rounded-xl py-2 text-center transition-colors',
            weekday === selectedWeekday
              ? 'bg-orange-500 text-white'
              : 'bg-gray-100 dark:bg-zinc-800 text-gray-600 dark:text-gray-300',
          ]"
          @click="selectedWeekday = weekday"
        >
          <span class="block text-sm font-bold">{{ WEEKDAY_SHORT_LABEL[weekday] }}</span>
          <span class="block text-[10px] opacity-80">
            {{ isEmptyContent(days[weekday]!) ? '休息' : '有安排' }}
          </span>
        </button>
      </div>

      <TrainingContentEditor v-model="days[selectedWeekday]!">
        <template #actions>
          <div class="flex gap-2">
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

      <div class="flex items-center justify-between pt-2">
        <el-button
          v-if="program"
          type="danger"
          plain
          round
          size="small"
          data-test="program-delete"
          @click="removeProgram"
        >
          刪除計畫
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
          儲存計畫
        </el-button>
      </div>
    </div>

    <TemplatePickerDialog v-model:visible="showTemplatePicker" @select="handleTemplateSelect" />
  </div>
</template>
