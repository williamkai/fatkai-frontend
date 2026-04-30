/**
 * _template — scaffold for feature composables.
 *
 * Rules:
 *   - onMounted lives here, NOT in the view.
 *   - Use useBaseList for list + pagination + delete.
 *   - Own all ElMessage feedback; components only emit.
 *   - Declare an explicit return type interface.
 */
import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { templateAPI } from '../api'
import type { CreateTemplateData, TemplateItem, TemplateQueryParams, UpdateTemplateData } from '../types'

export interface UseTemplateListOptions {
  /** Set true to fetch on mount (use for standalone pages, false for embedded drawers). */
  fetchListOnMount?: boolean
}

export interface UseTemplateListReturn {
  isLoading: ReturnType<typeof ref<boolean>>
  list: ReturnType<typeof ref<TemplateItem[]>>
  totalItems: ReturnType<typeof ref<number>>
  queryParams: TemplateQueryParams
  fetchItems: () => Promise<void>
  handleSearch: () => void
  changePage: (page: number) => void
  createItem: (data: CreateTemplateData) => Promise<boolean>
  updateItem: (id: number, data: UpdateTemplateData) => Promise<boolean>
  handleDelete: (id: number) => void
}

export function useTemplateList(options?: UseTemplateListOptions): UseTemplateListReturn {
  const {
    isLoading,
    list,
    total: totalItems,
    queryParams,
    fetchData: fetchItems,
    handleSearch,
    changePage,
    handleDelete: baseDelete,
  } = useBaseList<TemplateItem, TemplateQueryParams>(templateAPI, {
    page: 1,
    per_page: 12,
    keyword: '',
  })

  const createItem = async (data: CreateTemplateData): Promise<boolean> => {
    try {
      await templateAPI.create(data)
      ElMessage.success('新增成功')
      await fetchItems()
      return true
    } catch (error: unknown) {
      showComposableApiErrorToast(error, '新增失敗')
      return false
    }
  }

  const updateItem = async (id: number, data: UpdateTemplateData): Promise<boolean> => {
    try {
      await templateAPI.update(id, data)
      ElMessage.success('更新成功')
      await fetchItems()
      return true
    } catch (error: unknown) {
      showComposableApiErrorToast(error, '更新失敗')
      return false
    }
  }

  const handleDelete = (id: number): void => {
    baseDelete(id, '確定要刪除嗎？', (err: unknown) => {
      showComposableApiErrorToast(err, '刪除失敗，請稍後再試')
    })
  }

  if (options?.fetchListOnMount) {
    onMounted(() => { void fetchItems() })
  }

  return {
    isLoading,
    list,
    totalItems,
    queryParams,
    fetchItems,
    handleSearch,
    changePage,
    createItem,
    updateItem,
    handleDelete,
  }
}

