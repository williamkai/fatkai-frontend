<script setup lang="ts">
import { todayTpeYmd } from '@/core/utils/date'
import type { OverrideSummary } from '../types'
import { WEEKDAY_SHORT_LABEL } from '../constants'
import { useStudentOverrides } from '../composables/useStudentOverrides'
import { WEEKDAYS } from '../composables/useStudentProgram'
import { useTemplateContentLoader } from '../composables/useTemplateContentLoader'

const props = defineProps<{
  relationshipId: number
}>()

const {
  isLoading,
  list,
  total,
  queryParams,
  editingId,
  overrideDate,
  content,
  isLoadingDetail,
  isSaving,
  changePage,
  startCreate,
  startEdit,
  copyFromProgramDay,
  save,
  deleteOverride,
} = useStudentOverrides(props.relationshipId)
const { loadTemplateContent } = useTemplateContentLoader()

const drawerVisible = ref(false)
const showTemplatePicker = ref(false)
const programWeekday = ref<number | null>(null)

// 只能設在今天以後（後端同樣驗證，這裡先擋掉選不到）
const disabledDate = (date: Date): boolean => {
  const ymd = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
  return ymd < todayTpeYmd()
}

const openCreate = (): void => {
  startCreate()
  programWeekday.value = null
  drawerVisible.value = true
}

const openEdit = async (summary: OverrideSummary): Promise<void> => {
  programWeekday.value = null
  drawerVisible.value = true
  if (!(await startEdit(summary))) drawerVisible.value = false
}

const handleTemplateSelect = async (templateId: number): Promise<void> => {
  const loaded = await loadTemplateContent(templateId)
  if (loaded) content.value = loaded
}

const handleProgramDay = async (weekday: number | null): Promise<void> => {
  if (weekday !== null) await copyFromProgramDay(weekday)
}

const handleSave = async (): Promise<void> => {
  if (await save()) drawerVisible.value = false
}
</script>

<template>
  <div class="space-y-4" data-test="student-override-panel">
    <div class="flex items-center justify-between gap-3">
      <p class="text-xs text-gray-500 dark:text-gray-400">
        特別安排會整天取代週期計畫的那一天；學員會看到你寫的備註。
      </p>
      <el-button type="primary" round size="small" data-test="override-create" @click="openCreate">
        新增
      </el-button>
    </div>

    <div class="relative min-h-24">
      <BaseLoading :active="isLoading" text="讀取中..." theme="orange" />

      <p v-if="!isLoading && list.length === 0" class="text-center text-sm text-gray-400 py-6">
        今天以後沒有特別安排
      </p>

      <div v-else class="space-y-3">
        <BaseCard v-for="item in list" :key="item.id" data-test="override-card">
          <div class="flex items-center justify-between gap-3">
            <button type="button" class="min-w-0 text-left" @click="openEdit(item)">
              <p class="font-bold dark:text-white">{{ item.override_date }}</p>
              <p class="text-xs text-gray-500 dark:text-gray-400 truncate">
                {{ item.title || '特別安排' }} · {{ item.set_count }} 組
              </p>
              <p v-if="item.note" class="text-xs text-gray-400 truncate">{{ item.note }}</p>
            </button>
            <el-button
              size="small"
              round
              type="danger"
              plain
              data-test="override-delete"
              @click="deleteOverride(item)"
            >
              刪除
            </el-button>
          </div>
        </BaseCard>
      </div>

      <div v-if="total > (queryParams.per_page ?? 10)" class="flex justify-center pt-6">
        <el-pagination
          layout="prev, pager, next"
          small
          background
          :total="total"
          :page-size="queryParams.per_page"
          :current-page="queryParams.page"
          @current-change="changePage"
        />
      </div>
    </div>

    <el-drawer
      v-model="drawerVisible"
      :title="editingId === null ? '新增特別安排' : '編輯特別安排'"
      direction="rtl"
      size="100%"
      append-to-body
      class="w-full! md:w-125!"
    >
      <div v-loading="isLoadingDetail" class="space-y-4 pb-20">
        <el-date-picker
          v-model="overrideDate"
          type="date"
          value-format="YYYY-MM-DD"
          :clearable="false"
          :disabled-date="disabledDate"
          placeholder="選擇日期（今天以後）"
          class="w-full!"
          data-test="override-date"
        />
        <TrainingContentEditor v-model="content">
          <template #actions>
            <div class="flex flex-wrap gap-2">
              <el-button
                size="small"
                round
                data-test="override-template"
                @click="showTemplatePicker = true"
              >
                從模板複製
              </el-button>
              <el-select
                v-model="programWeekday"
                size="small"
                placeholder="從週期計畫複製"
                clearable
                class="w-40!"
                @change="handleProgramDay"
              >
                <el-option
                  v-for="weekday in WEEKDAYS"
                  :key="weekday"
                  :label="`週${WEEKDAY_SHORT_LABEL[weekday]}`"
                  :value="weekday"
                />
              </el-select>
            </div>
          </template>
        </TrainingContentEditor>
      </div>
      <template #footer>
        <el-button round @click="drawerVisible = false">取消</el-button>
        <el-button
          type="primary"
          round
          data-test="override-save"
          :loading="isSaving"
          @click="handleSave"
        >
          儲存
        </el-button>
      </template>
    </el-drawer>

    <TemplatePickerDialog v-model:visible="showTemplatePicker" @select="handleTemplateSelect" />
  </div>
</template>
