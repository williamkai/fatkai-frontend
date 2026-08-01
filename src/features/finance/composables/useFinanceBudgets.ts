import { confirmAndDelete } from '@/core/ui/confirmDelete'
import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { financeBudgetAPI } from '../api'
import {
  computeSummary,
  createBudget as createLocalBudget,
  deleteBudget as deleteLocalBudget,
  listBudgets as listLocalBudgets,
  updateBudget as updateLocalBudget,
} from '../offline/budgetRepository'
import {
  getByClientUuid as getLocalCategory,
  listCategories as listLocalCategories,
} from '../offline/categoryRepository'
import { localIdFromClientUuid } from '@/core/offline/localId'
import { listTransactions as listLocalTransactions } from '../offline/transactionRepository'
import type {
  FinanceBudgetMirrorRecord,
  FinanceTransactionMirrorRecord,
  OfflineBudgetItemInput,
} from '../offline/types'
import type {
  BudgetItem,
  BudgetItemCreate,
  BudgetItemRead,
  BudgetQueryParams,
  BudgetSummaryRead,
  CategoryBriefRead,
  CreateBudgetData,
  UpdateBudgetData,
} from '../types'
import { useFinanceAccessMode } from './useFinanceAccessMode'

export interface UseFinanceBudgetsOptions {
  fetchListOnMount?: boolean
}

export interface UseFinanceBudgetsReturn {
  list: Ref<BudgetItem[]>
  summaries: Ref<BudgetSummaryRead[]>
  isLoading: Ref<boolean>
  isSummaryLoading: Ref<boolean>
  fetchData: () => Promise<void>
  fetchSummaries: () => Promise<void>
  createBudget: (data: CreateBudgetData) => Promise<boolean>
  updateBudget: (id: number, data: UpdateBudgetData) => Promise<boolean>
  handleDelete: (id: number) => Promise<void>
}

async function resolveCategoryClientUuid(categoryId: number): Promise<string | null> {
  const records = await listLocalCategories()
  return records.find((r) => localIdFromClientUuid(r.clientUuid) === categoryId)?.clientUuid ?? null
}

async function resolveClientUuid(id: number): Promise<string | null> {
  const records = await listLocalBudgets()
  return records.find((r) => localIdFromClientUuid(r.clientUuid) === id)?.clientUuid ?? null
}

async function resolveBudgetItems(
  items: BudgetItemCreate[] | undefined,
): Promise<OfflineBudgetItemInput[]> {
  if (!items) return []
  const resolved: OfflineBudgetItemInput[] = []
  for (const item of items) {
    const categoryClientUuid = await resolveCategoryClientUuid(item.category_id)
    if (!categoryClientUuid) throw new Error(`找不到分類 ID ${item.category_id}`)
    resolved.push({ categoryClientUuid, limitAmount: Number(item.limit_amount) })
  }
  return resolved
}

async function mirrorToItem(record: FinanceBudgetMirrorRecord): Promise<BudgetItem> {
  const items: BudgetItemRead[] = []
  for (const item of record.items) {
    const category = await getLocalCategory(item.categoryClientUuid)
    if (!category) continue
    const categoryId = localIdFromClientUuid(category.clientUuid)
    items.push({
      id: categoryId,
      category_id: categoryId,
      category: { id: categoryId, name: category.name, icon: category.icon, color: category.color },
      limit_amount: item.limitAmount,
    })
  }
  return {
    id: localIdFromClientUuid(record.clientUuid),
    name: record.name,
    period_type: record.periodType,
    billing_start_day: record.billingStartDay,
    total_limit_amount: record.totalLimitAmount,
    is_active: record.isActive,
    items,
    created_at: '',
    updated_at: '',
  }
}

/**
 * 比照後端 _build_summary：跟 mirrorToItem 各自獨立走一輪 record.items，避免 spend 與 category 的對齊問題。
 * export 供 useFinanceDashboard.ts 重用——這段涉及期間計算/分攤加總的業務邏輯，不是單純欄位轉換，
 * 不適合像 accounts/transactions 那樣各自複製一份 inline mapping。
 */
export async function mirrorToSummary(
  record: FinanceBudgetMirrorRecord,
  transactions: FinanceTransactionMirrorRecord[],
): Promise<BudgetSummaryRead> {
  const spend = computeSummary(record, transactions)
  const spendByCategoryClientUuid = new Map(spend.items.map((s) => [s.categoryClientUuid, s]))

  const budgetItems: BudgetItemRead[] = []
  const summaryItems: BudgetSummaryRead['items'] = []
  for (const item of record.items) {
    const category = await getLocalCategory(item.categoryClientUuid)
    if (!category) continue
    const categoryId = localIdFromClientUuid(category.clientUuid)
    const categoryBrief: CategoryBriefRead = {
      id: categoryId,
      name: category.name,
      icon: category.icon,
      color: category.color,
    }
    budgetItems.push({
      id: categoryId,
      category_id: categoryId,
      category: categoryBrief,
      limit_amount: item.limitAmount,
    })

    const s = spendByCategoryClientUuid.get(item.categoryClientUuid)
    if (s) {
      summaryItems.push({
        category_id: categoryId,
        category: categoryBrief,
        limit_amount: s.limitAmount,
        spent_amount: s.spentAmount,
        remaining_amount: s.remainingAmount,
        is_over_budget: s.isOverBudget,
      })
    }
  }

  const budget: BudgetItem = {
    id: localIdFromClientUuid(record.clientUuid),
    name: record.name,
    period_type: record.periodType,
    billing_start_day: record.billingStartDay,
    total_limit_amount: record.totalLimitAmount,
    is_active: record.isActive,
    items: budgetItems,
    created_at: '',
    updated_at: '',
  }

  return {
    budget,
    period_start: spend.periodStart,
    period_end: spend.periodEnd,
    total_limit: spend.totalLimit,
    total_spent: spend.totalSpent,
    total_remaining: spend.totalRemaining,
    is_over_total: spend.isOverTotal,
    items: summaryItems,
  }
}

export function useFinanceBudgets(options?: UseFinanceBudgetsOptions): UseFinanceBudgetsReturn {
  const accessMode = useFinanceAccessMode()

  const localList = ref<BudgetItem[]>([])
  const isLocalLoading = ref(false)
  const refreshLocal = async (): Promise<void> => {
    isLocalLoading.value = true
    try {
      const records = await listLocalBudgets()
      localList.value = await Promise.all(records.map((r) => mirrorToItem(r)))
    } finally {
      isLocalLoading.value = false
    }
  }

  const localSummaries = ref<BudgetSummaryRead[]>([])
  const isLocalSummaryLoading = ref(false)
  const refreshLocalSummaries = async (): Promise<void> => {
    isLocalSummaryLoading.value = true
    try {
      const records = await listLocalBudgets()
      const transactions = await listLocalTransactions()
      const active = records.filter((r) => r.isActive)
      localSummaries.value = await Promise.all(active.map((r) => mirrorToSummary(r, transactions)))
    } finally {
      isLocalSummaryLoading.value = false
    }
  }

  const {
    list: onlineList,
    isLoading: onlineLoading,
    fetchData: onlineFetch,
    handleDelete: onlineHandleDelete,
  } = useBaseList<BudgetItem, BudgetQueryParams>(financeBudgetAPI, { page: 1, per_page: 100 })

  const onlineSummaries = ref<BudgetSummaryRead[]>([])
  const isOnlineSummaryLoading = ref(false)
  let summaryVersion = 0

  const fetchOnlineSummaries = async (): Promise<void> => {
    const currentVersion = ++summaryVersion
    isOnlineSummaryLoading.value = true
    try {
      const res = await financeBudgetAPI.listActiveSummaries()
      if (currentVersion !== summaryVersion) return
      if (res.result) onlineSummaries.value = res.data
    } catch (error: unknown) {
      if (currentVersion !== summaryVersion) return
      showComposableApiErrorToast(error, '預算摘要載入失敗')
    } finally {
      if (currentVersion === summaryVersion) {
        isOnlineSummaryLoading.value = false
      }
    }
  }

  const list = computed(() => (accessMode.isLocalOnly.value ? localList.value : onlineList.value))
  const isLoading = computed(() =>
    accessMode.isLocalOnly.value ? isLocalLoading.value : onlineLoading.value,
  )
  const summaries = computed(() =>
    accessMode.isLocalOnly.value ? localSummaries.value : onlineSummaries.value,
  )
  const isSummaryLoading = computed(() =>
    accessMode.isLocalOnly.value ? isLocalSummaryLoading.value : isOnlineSummaryLoading.value,
  )

  const fetchData = async (): Promise<void> => {
    if (accessMode.isLocalOnly.value) {
      await refreshLocal()
      return
    }
    await onlineFetch()
  }

  const fetchSummaries = async (): Promise<void> => {
    if (accessMode.isLocalOnly.value) {
      await refreshLocalSummaries()
      return
    }
    await fetchOnlineSummaries()
  }

  const createBudget = async (data: CreateBudgetData): Promise<boolean> => {
    if (accessMode.isLocalOnly.value) {
      try {
        const items = await resolveBudgetItems(data.items)
        await createLocalBudget({
          name: data.name,
          periodType: data.period_type ?? 'monthly',
          billingStartDay: data.billing_start_day ?? 1,
          totalLimitAmount:
            data.total_limit_amount != null ? Number(data.total_limit_amount) : null,
          isActive: data.is_active ?? true,
          items,
        })
        await refreshLocal()
        ElMessage.success('預算新增成功（本機儲存，未同步）')
        return true
      } catch (error) {
        ElMessage.error(error instanceof Error ? error.message : '預算新增失敗')
        return false
      }
    }

    try {
      const response = await financeBudgetAPI.create(data)
      if (!response.result) {
        ElMessage.error(response.message || '預算新增失敗')
        return false
      }
      ElMessage.success('預算新增成功')
      await fetchData()
      return true
    } catch (error: unknown) {
      showComposableApiErrorToast(error, '預算新增失敗')
      return false
    }
  }

  const updateBudget = async (id: number, data: UpdateBudgetData): Promise<boolean> => {
    if (accessMode.isLocalOnly.value) {
      const clientUuid = await resolveClientUuid(id)
      if (!clientUuid) {
        ElMessage.error('找不到該預算')
        return false
      }
      try {
        const items = data.items !== undefined ? await resolveBudgetItems(data.items) : undefined
        await updateLocalBudget(clientUuid, {
          name: data.name,
          billingStartDay: data.billing_start_day,
          totalLimitAmount:
            data.total_limit_amount !== undefined
              ? data.total_limit_amount != null
                ? Number(data.total_limit_amount)
                : null
              : undefined,
          isActive: data.is_active,
          items,
        })
        await refreshLocal()
        ElMessage.success('預算更新成功（本機儲存，未同步）')
        return true
      } catch (error) {
        ElMessage.error(error instanceof Error ? error.message : '預算更新失敗')
        return false
      }
    }

    try {
      const response = await financeBudgetAPI.update(id, data)
      if (!response.result) {
        ElMessage.error(response.message || '預算更新失敗')
        return false
      }
      ElMessage.success('預算更新成功')
      await fetchData()
      return true
    } catch (error: unknown) {
      showComposableApiErrorToast(error, '預算更新失敗')
      return false
    }
  }

  const handleDelete = async (id: number): Promise<void> => {
    if (accessMode.isLocalOnly.value) {
      const clientUuid = await resolveClientUuid(id)
      if (!clientUuid) return
      await confirmAndDelete(
        async () => {
          await deleteLocalBudget(clientUuid)
        },
        {
          message: '確定要刪除此預算嗎？（本機儲存，未同步）',
          successMessage: '刪除成功',
          afterSuccess: () => refreshLocal(),
        },
      )
      return
    }

    await onlineHandleDelete(id, '確定要刪除此預算嗎？', (err) =>
      showComposableApiErrorToast(err, '刪除失敗'),
    )
  }

  if (options?.fetchListOnMount === true) {
    onMounted(async () => {
      await fetchData()
      // fetchSummaries 由 watch(list) 統一觸發，避免掛載時呼叫兩次
    })

    watch(list, async () => {
      await fetchSummaries()
    })
  }

  return {
    list,
    summaries,
    isLoading,
    isSummaryLoading,
    fetchData,
    fetchSummaries,
    createBudget,
    updateBudget,
    handleDelete,
  }
}
