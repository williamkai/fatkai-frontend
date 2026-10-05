import type { Ref } from 'vue'

import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { trainingTemplateAPI } from '../api'
import type { EditableContent } from '../types'
import {
  emptyEditableContent,
  hasUnavailableExercise,
  isEmptyContent,
  toContentInput,
  toEditableContent,
} from '../utils/trainingContent'

export interface UseTemplateFormReturn {
  content: Ref<EditableContent>
  editingId: Ref<number | null>
  isLoadingDetail: Ref<boolean>
  isSaving: Ref<boolean>
  startCreate: () => void
  startEdit: (id: number) => Promise<boolean>
  save: () => Promise<boolean>
}

/** 模板新增／編輯：修改以 expected_version 比對，其他裝置已改過時後端回 409。 */
export function useTemplateForm(): UseTemplateFormReturn {
  const content = ref<EditableContent>(emptyEditableContent())
  const editingId = ref<number | null>(null)
  const version = ref<number | null>(null)
  const isLoadingDetail = ref(false)
  const isSaving = ref(false)

  const startCreate = (): void => {
    content.value = emptyEditableContent()
    editingId.value = null
    version.value = null
  }

  const startEdit = async (id: number): Promise<boolean> => {
    isLoadingDetail.value = true
    try {
      const res = await trainingTemplateAPI.getById(id)
      if (!res.result) {
        ElMessage.error(res.message || '載入模板失敗')
        return false
      }
      content.value = toEditableContent(res.data)
      editingId.value = res.data.id
      version.value = res.data.version
      return true
    } catch (error) {
      showComposableApiErrorToast(error, '載入模板失敗')
      return false
    } finally {
      isLoadingDetail.value = false
    }
  }

  const validate = (): boolean => {
    if (isEmptyContent(content.value)) {
      ElMessage.warning('請至少填寫標題或加入一個動作')
      return false
    }
    if (hasUnavailableExercise(content.value)) {
      ElMessage.warning('有動作已無法使用，請先移除再儲存')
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
          ? await trainingTemplateAPI.create(input)
          : await trainingTemplateAPI.update(editingId.value, {
              ...input,
              expected_version: version.value ?? 1,
            })
      if (!res.result) {
        ElMessage.error(res.message || '儲存模板失敗')
        return false
      }
      ElMessage.success(editingId.value === null ? '已建立模板' : '已儲存模板')
      return true
    } catch (error) {
      showComposableApiErrorToast(error, '儲存模板失敗')
      return false
    } finally {
      isSaving.value = false
    }
  }

  return { content, editingId, isLoadingDetail, isSaving, startCreate, startEdit, save }
}
