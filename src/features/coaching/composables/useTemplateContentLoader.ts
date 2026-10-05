import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { trainingTemplateAPI } from '../api'
import type { EditableContent } from '../types'
import { toEditableContent } from '../utils/trainingContent'

export interface UseTemplateContentLoaderReturn {
  /** 取得模板內容並轉成編輯狀態（複製快照：之後模板的修改或刪除不影響已複製的內容） */
  loadTemplateContent: (templateId: number) => Promise<EditableContent | null>
}

export function useTemplateContentLoader(): UseTemplateContentLoaderReturn {
  const loadTemplateContent = async (templateId: number): Promise<EditableContent | null> => {
    try {
      const res = await trainingTemplateAPI.getById(templateId)
      if (!res.result) {
        ElMessage.error(res.message || '載入模板失敗')
        return null
      }
      return toEditableContent(res.data)
    } catch (error) {
      showComposableApiErrorToast(error, '載入模板失敗')
      return null
    }
  }

  return { loadTemplateContent }
}
