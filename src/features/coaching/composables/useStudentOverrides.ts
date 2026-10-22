import type { Ref } from 'vue'

import { AppError } from '@/core/http/errors'
import { confirmAndDelete } from '@/core/ui/confirmDelete'
import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { todayTpeYmd } from '@/core/utils/date'
import { trainingOverrideAPI, trainingProgramAPI } from '../api'
import type { EditableContent, OverrideQueryParams, OverrideSummary } from '../types'
import {
  emptyEditableContent,
  hasUnavailableExercise,
  isEmptyContent,
  toContentInput,
  toEditableContent,
} from '../utils/trainingContent'

export interface UseStudentOverridesReturn {
  isLoading: Ref<boolean>
  loadError: Ref<boolean>
  fetchData: () => Promise<void>
  list: Ref<OverrideSummary[]>
  total: Ref<number>
  queryParams: OverrideQueryParams
  /** 正在編輯的指定日期安排 id；新增為 null */
  editingId: Ref<number | null>
  overrideDate: Ref<string>
  content: Ref<EditableContent>
  isLoadingDetail: Ref<boolean>
  isSaving: Ref<boolean>
  changePage: (page: number) => void
  startCreate: () => void
  startEdit: (summary: OverrideSummary) => Promise<boolean>
  /** 複製每週課表某一天的內容到編輯器（快照；那天休息則為空內容） */
  copyFromProgramDay: (weekday: number) => Promise<boolean>
  save: () => Promise<boolean>
  deleteOverride: (summary: OverrideSummary) => Promise<boolean>
}

/**
 * 某段關係的指定日期安排：某個臺北曆日、整天取代每週課表（不是加在後面），只能設在今天以後。
 * 日期、備註由教練說明為何指定日期安排，學員端會顯示。
 */
export function useStudentOverrides(relationshipId: number): UseStudentOverridesReturn {
  const { isLoading, loadError, list, total, queryParams, fetchData, changePage } = useBaseList<
    OverrideSummary,
    OverrideQueryParams
  >(
    { list: (params) => trainingOverrideAPI.list(relationshipId, params) },
    { page: 1, per_page: 10, from_date: todayTpeYmd() },
  )

  const editingId = ref<number | null>(null)
  const overrideDate = ref(todayTpeYmd())
  const content = ref<EditableContent>(emptyEditableContent())
  const isLoadingDetail = ref(false)
  const isSaving = ref(false)

  const startCreate = (): void => {
    editingId.value = null
    overrideDate.value = todayTpeYmd()
    content.value = emptyEditableContent()
  }

  const startEdit = async (summary: OverrideSummary): Promise<boolean> => {
    isLoadingDetail.value = true
    try {
      const res = await trainingOverrideAPI.getById(summary.id)
      if (!res.result) {
        ElMessage.error(res.message || '載入指定日期安排失敗')
        return false
      }
      editingId.value = res.data.id
      overrideDate.value = res.data.override_date
      content.value = toEditableContent(res.data)
      return true
    } catch (error) {
      showComposableApiErrorToast(error, '載入指定日期安排失敗')
      return false
    } finally {
      isLoadingDetail.value = false
    }
  }

  const copyFromProgramDay = async (weekday: number): Promise<boolean> => {
    try {
      const res = await trainingProgramAPI.get(relationshipId)
      if (!res.result) {
        ElMessage.error(res.message || '載入每週課表失敗')
        return false
      }
      const day = res.data.days.find((d) => d.weekday === weekday)
      content.value = day ? toEditableContent(day) : emptyEditableContent()
      return true
    } catch (error) {
      if (error instanceof AppError && error.code === 'RES_NOT_FOUND') {
        ElMessage.warning('這位學員還沒有每週課表')
        return false
      }
      showComposableApiErrorToast(error, '載入每週課表失敗')
      return false
    }
  }

  const validate = (): boolean => {
    if (overrideDate.value < todayTpeYmd()) {
      ElMessage.warning('指定日期安排的日期必須是今天以後')
      return false
    }
    if (hasUnavailableExercise(content.value)) {
      ElMessage.warning('有動作已無法使用，請先移除再儲存')
      return false
    }
    if (isEmptyContent(content.value)) {
      ElMessage.warning('請填寫備註或加入動作；若要整天休息，請在備註說明')
      return false
    }
    return true
  }

  const save = async (): Promise<boolean> => {
    if (isSaving.value || !validate()) return false
    isSaving.value = true
    try {
      const input = toContentInput(content.value)
      const res =
        editingId.value === null
          ? await trainingOverrideAPI.create(relationshipId, {
              override_date: overrideDate.value,
              content: input,
            })
          : await trainingOverrideAPI.update(editingId.value, {
              override_date: overrideDate.value,
              content: input,
            })
      if (!res.result) {
        ElMessage.error(res.message || '儲存指定日期安排失敗')
        return false
      }
      ElMessage.success('已儲存指定日期安排')
      await fetchData()
      return true
    } catch (error) {
      showComposableApiErrorToast(error, '儲存指定日期安排失敗')
      return false
    } finally {
      isSaving.value = false
    }
  }

  const deleteOverride = (summary: OverrideSummary): Promise<boolean> =>
    confirmAndDelete(
      async () => {
        await trainingOverrideAPI.delete(summary.id)
      },
      {
        message: `刪除後 ${summary.override_date} 會回到每週課表的安排。確定要刪除嗎？`,
        successMessage: '已刪除指定日期安排',
        errorFallback: '刪除指定日期安排失敗',
        afterSuccess: fetchData,
      },
    )

  onMounted(() => void fetchData())

  return {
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
  }
}
