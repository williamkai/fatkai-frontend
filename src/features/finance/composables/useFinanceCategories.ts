import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { financeCategoryAPI } from '../api'
import {
  createCategory as createLocalCategory,
  deleteCategory as deleteLocalCategory,
  hasReferences as localCategoryHasReferences,
  listCategories as listLocalCategories,
  updateCategory as updateLocalCategory,
} from '../offline/categoryRepository'
import { localIdFromClientUuid } from '@/core/offline/localId'
import type { FinanceCategoryMirrorRecord } from '../offline/types'
import type {
  CategoryItem,
  CategoryQueryParams,
  CreateCategoryData,
  UpdateCategoryData,
} from '../types'
import { useFinanceAccessMode } from './useFinanceAccessMode'

export interface UseFinanceCategoriesOptions {
  /** 為 true 時於 onMounted 自動拉列表；嵌入頁（僅需既有分類做顯示）應維持預設 false 避免掛載即打 API */
  fetchListOnMount?: boolean
}

export interface UseFinanceCategoriesReturn {
  allCategories: Ref<CategoryItem[]>
  incomeCategories: ComputedRef<CategoryItem[]>
  expenseCategories: ComputedRef<CategoryItem[]>
  isLoading: Ref<boolean>
  fetchCategories: () => Promise<void>
  createCategory: (data: CreateCategoryData) => Promise<boolean>
  updateCategory: (id: number, data: UpdateCategoryData) => Promise<boolean>
  deleteCategory: (id: number) => Promise<boolean>
}

function mirrorToItem(record: FinanceCategoryMirrorRecord): CategoryItem {
  return {
    id: localIdFromClientUuid(record.clientUuid),
    name: record.name,
    category_type: record.categoryType,
    icon: record.icon,
    color: record.color,
    sort_order: 0,
    is_system: record.isSystem,
    parent_id: null,
    parent: null,
    created_at: '',
    updated_at: '',
  }
}

async function resolveClientUuid(id: number): Promise<string | null> {
  const records = await listLocalCategories()
  return (
    records.find((record) => localIdFromClientUuid(record.clientUuid) === id)?.clientUuid ?? null
  )
}

export function useFinanceCategories(
  options?: UseFinanceCategoriesOptions,
): UseFinanceCategoriesReturn {
  const accessMode = useFinanceAccessMode()

  const localCategories = ref<CategoryItem[]>([])
  const isLocalLoading = ref(false)
  const refreshLocal = async (): Promise<void> => {
    isLocalLoading.value = true
    try {
      const records = await listLocalCategories()
      localCategories.value = records.map((record) => mirrorToItem(record))
    } finally {
      isLocalLoading.value = false
    }
  }

  const {
    list: onlineCategories,
    isLoading: onlineLoading,
    fetchData: onlineFetch,
  } = useBaseList<CategoryItem, CategoryQueryParams>(financeCategoryAPI, { page: 1, per_page: 100 })

  const allCategories = computed(() =>
    accessMode.isLocalOnly.value ? localCategories.value : onlineCategories.value,
  )
  const isLoading = computed(() =>
    accessMode.isLocalOnly.value ? isLocalLoading.value : onlineLoading.value,
  )

  const incomeCategories = computed(() =>
    allCategories.value.filter((c) => c.category_type === 'income'),
  )
  const expenseCategories = computed(() =>
    allCategories.value.filter((c) => c.category_type === 'expense'),
  )

  const fetchCategories = async (): Promise<void> => {
    if (accessMode.isLocalOnly.value) {
      await refreshLocal()
      return
    }
    await onlineFetch()
  }

  const createCategory = async (data: CreateCategoryData): Promise<boolean> => {
    if (accessMode.isLocalOnly.value) {
      await createLocalCategory({
        name: data.name,
        categoryType: data.category_type,
        icon: data.icon ?? null,
        color: data.color ?? null,
      })
      await refreshLocal()
      ElMessage.success('分類新增成功（本機儲存，未同步）')
      return true
    }

    try {
      const response = await financeCategoryAPI.create(data)
      if (!response.result) {
        ElMessage.error(response.message || '分類新增失敗')
        return false
      }
      ElMessage.success('分類新增成功')
      return true
    } catch (error: unknown) {
      showComposableApiErrorToast(error, '分類新增失敗')
      return false
    }
  }

  const updateCategory = async (id: number, data: UpdateCategoryData): Promise<boolean> => {
    if (accessMode.isLocalOnly.value) {
      const clientUuid = await resolveClientUuid(id)
      if (!clientUuid) {
        ElMessage.error('找不到該分類')
        return false
      }
      await updateLocalCategory(clientUuid, {
        name: data.name,
        icon: data.icon,
        color: data.color,
      })
      await refreshLocal()
      ElMessage.success('分類更新成功（本機儲存，未同步）')
      return true
    }

    try {
      const response = await financeCategoryAPI.update(id, data)
      if (!response.result) {
        ElMessage.error(response.message || '分類更新失敗')
        return false
      }
      ElMessage.success('分類更新成功')
      return true
    } catch (error: unknown) {
      showComposableApiErrorToast(error, '分類更新失敗')
      return false
    }
  }

  const deleteCategory = async (id: number): Promise<boolean> => {
    if (accessMode.isLocalOnly.value) {
      const clientUuid = await resolveClientUuid(id)
      if (!clientUuid) {
        ElMessage.error('找不到該分類')
        return false
      }
      if (await localCategoryHasReferences(clientUuid)) {
        ElMessage.error('此分類仍被使用（交易或預算），無法刪除')
        return false
      }
      await deleteLocalCategory(clientUuid)
      ElMessage.success('分類刪除成功（本機儲存，未同步）')
      await refreshLocal()
      return true
    }

    try {
      const response = await financeCategoryAPI.delete(id)
      if (!response.result) {
        ElMessage.error(response.message || '分類刪除失敗')
        return false
      }
      ElMessage.success('分類刪除成功')
      await fetchCategories()
      return true
    } catch (error: unknown) {
      showComposableApiErrorToast(error, '分類刪除失敗')
      return false
    }
  }

  if (options?.fetchListOnMount) {
    onMounted(() => {
      void fetchCategories()
    })
  }

  return {
    allCategories,
    incomeCategories,
    expenseCategories,
    isLoading,
    fetchCategories,
    createCategory,
    updateCategory,
    deleteCategory,
  }
}
