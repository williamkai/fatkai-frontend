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
  loadError,
  fetchData,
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
        指定日期安排會整天取代每週課表的那一天；學員會看到你寫的備註。
      </p>
      <el-button type="primary" round size="small" data-test="override-create" @click="openCreate">
        新增
      </el-button>
    </div>

    <div class="relative min-h-24">
      <BaseLoading :active="isLoading" text="讀取中..." theme="orange" />

      <BaseLoadError v-if="!isLoading && loadError" @retry="fetchData" />
      <p v-else-if="!isLoading && list.length === 0" class="text-center text-sm text-gray-400 py-6">
        今天以後沒有指定日期安排
      </p>

      <div v-else class="space-y-3">
        <BaseCard
          v-for="item in list"
          :key="item.id"
          data-test="override-card"
          class="coaching-action-card group"
        >
          <div class="flex items-center justify-between gap-3">
            <div class="min-w-0 flex-1 text-left">
              <p class="font-bold dark:text-white">{{ item.override_date }}</p>
              <p class="text-xs text-gray-500 dark:text-gray-400 truncate">
                {{ item.title || '指定日期安排' }} · {{ item.set_count }} 組
              </p>
              <p v-if="item.note" class="text-xs text-gray-500 dark:text-gray-400 truncate">
                {{ item.note }}
              </p>
            </div>
            <BaseCardActions
              class="coaching-card-actions shrink-0"
              data-test="override-actions"
              @edit="openEdit(item)"
              @delete="deleteOverride(item)"
            />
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
      :title="editingId === null ? '新增指定日期安排' : '編輯指定日期安排'"
      direction="rtl"
      size="100%"
      append-to-body
      class="coaching-drawer w-full! sm:w-150!"
    >
      <div v-loading="isLoadingDetail" class="space-y-5">
        <p class="text-sm leading-relaxed text-gray-500 dark:text-zinc-400">
          為指定日期安排訓練，當天會以這份內容取代每週課表。
        </p>
        <label
          class="block space-y-2 rounded-2xl border border-gray-200 bg-white p-4 dark:border-zinc-700 dark:bg-zinc-900"
        >
          <span class="block text-xs font-medium text-gray-600 dark:text-zinc-300">訓練日期</span>
          <el-date-picker
            v-model="overrideDate"
            aria-label="訓練日期"
            type="date"
            value-format="YYYY-MM-DD"
            :clearable="false"
            :disabled-date="disabledDate"
            placeholder="選擇日期（今天以後）"
            class="w-full!"
            data-test="override-date"
          />
        </label>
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
                placeholder="從每週課表複製"
                clearable
                class="w-full! sm:w-48!"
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
          :disabled="isLoadingDetail"
          @click="handleSave"
        >
          儲存
        </el-button>
      </template>
    </el-drawer>

    <TemplatePickerDialog v-model:visible="showTemplatePicker" @select="handleTemplateSelect" />
  </div>
</template>
