import type { Ref } from 'vue'

import { confirmAndDelete } from '@/core/ui/confirmDelete'
import { trainingTemplateAPI } from '../api'
import type { TemplateQueryParams, TemplateSummary } from '../types'

export interface UseTrainingTemplatesReturn {
  isLoading: Ref<boolean>
  loadError: Ref<boolean>
  list: Ref<TemplateSummary[]>
  total: Ref<number>
  queryParams: TemplateQueryParams
  fetchData: () => Promise<void>
  handleSearch: () => void
  changePage: (page: number) => void
  deleteTemplate: (template: TemplateSummary) => Promise<boolean>
}

/**
 * 教練的模板庫列表。模板只有擁有者可見，內容是複製快照的來源，
 * 因此刪除不會影響已複製到學員計畫或指定日期安排的內容。
 */
export function useTrainingTemplates(options?: {
  /** 選擇器等情境需要在開啟時才載入 */
  autoFetch?: boolean
}): UseTrainingTemplatesReturn {
  const { isLoading, loadError, list, total, queryParams, fetchData, handleSearch, changePage } =
    useBaseList<TemplateSummary, TemplateQueryParams>(trainingTemplateAPI, {
      page: 1,
      per_page: 10,
      keyword: '',
    })

  const deleteTemplate = (template: TemplateSummary): Promise<boolean> =>
    confirmAndDelete(
      async () => {
        await trainingTemplateAPI.delete(template.id)
      },
      {
        message: `確定要刪除模板「${template.title || '未命名模板'}」嗎？已複製到學員課表的內容不受影響。`,
        successMessage: '已刪除模板',
        errorFallback: '刪除模板失敗',
        afterSuccess: fetchData,
      },
    )

  if (options?.autoFetch !== false) onMounted(() => void fetchData())

  return {
    isLoading,
    loadError,
    list,
    total,
    queryParams,
    fetchData,
    handleSearch,
    changePage,
    deleteTemplate,
  }
}
