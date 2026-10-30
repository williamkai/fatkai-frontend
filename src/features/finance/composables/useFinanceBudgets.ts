import { useLocalMirrorLiveQuery } from '@/offline/mirror/useLocalMirrorLiveQuery'

import { offlineDb } from '@/offline/storage/db'
import { confirmAndDelete } from '@/core/ui/confirmDelete'
import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { financeBudgetAPI } from '../api'
import {
  computeSummary,
  createBudget as createLocalBudget,
  deleteBudget as deleteLocalBudget,
  getByLocalId as getLocalBudgetByLocalId,
  mirrorTable as budgetMirrorTable,
  removeRecord as removeLocalBudget,
  updateBudget as updateLocalBudget,
  upsertFromServer,
} from '../offline/budgetRepository'
import {
  getByClientUuid as getLocalCategory,
  getByLocalId as getLocalCategoryByLocalId,
  ensureSeeded as ensureLocalCategoriesSeeded,
  listCategories as listLocalCategories,
} from '../offline/categoryRepository'
import { toBudgetMirrorRecord } from '../offline/pullSync'
import { writeMirrorAfterRemoteSuccess } from '@/offline/mirror/mirrorWriteFeedback'
import { applyOnlineResponse, beginOnlineMutation } from '@/offline/mirror/onlineMutation'
import { localIdFromClientUuid } from '@/offline/storage/localId'
import type {
  FinanceBudgetMirrorRecord,
  FinanceCategoryMirrorRecord,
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
  loadError: Ref<boolean>
  isSummaryLoading: Ref<boolean>
  fetchData: () => Promise<void>
  fetchSummaries: () => Promise<void>
  createBudget: (data: CreateBudgetData) => Promise<boolean>
  updateBudget: (id: number, data: UpdateBudgetData) => Promise<boolean>
  handleDelete: (id: number) => Promise<void>
}

async function resolveCategoryClientUuid(categoryId: number): Promise<string | null> {
  return (await getLocalCategoryByLocalId(categoryId))?.clientUuid ?? null
}

/** BudgetItem.id 是本機合成負數 id（見 mirrorToItem）時，反查回本地鏡像那筆完整記錄 */
async function resolveBudgetRecord(id: number): Promise<FinanceBudgetMirrorRecord | null> {
  return (await getLocalBudgetByLocalId(id)) ?? null
}

async function resolveClientUuid(id: number): Promise<string | null> {
  return (await resolveBudgetRecord(id))?.clientUuid ?? null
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

/** 鏡像模式（已同步但仍讀本機）下，畫面的分類 id 是合成 id；打 API 前要換回伺服器 id。
 *  分類尚未推送（沒有 serverId）時擲出錯誤，呼叫端擋下不送。 */
async function toServerBudgetItems<T extends { category_id: number }>(
  items: T[] | undefined,
): Promise<T[] | undefined> {
  if (!items) return undefined
  const resolved: T[] = []
  for (const item of items) {
    const category = await getLocalCategoryByLocalId(item.category_id)
    if (category?.serverId == null) {
      throw new Error('預算的分類尚未完成同步，請稍後再試')
    }
    resolved.push({ ...item, category_id: category.serverId })
  }
  return resolved
}

async function mirrorToItem(
  record: FinanceBudgetMirrorRecord,
  categories?: FinanceCategoryMirrorRecord[],
): Promise<BudgetItem> {
  const categoriesByClientUuid = categories
    ? new Map(categories.map((category) => [category.clientUuid, category]))
    : null
  const items: BudgetItemRead[] = []
  for (const item of record.items) {
    const category = categoriesByClientUuid
      ? categoriesByClientUuid.get(item.categoryClientUuid)
      : await getLocalCategory(item.categoryClientUuid)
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
    client_uuid: record.clientUuid,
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
  categories?: FinanceCategoryMirrorRecord[],
): Promise<BudgetSummaryRead> {
  const resolvedCategories = categories ?? (await listLocalCategories())
  const categoriesByClientUuid = new Map(
    resolvedCategories.map((category) => [category.clientUuid, category]),
  )
  const spend = computeSummary(record, transactions, resolvedCategories)
  const spendByCategoryClientUuid = new Map(spend.items.map((s) => [s.categoryClientUuid, s]))

  const budgetItems: BudgetItemRead[] = []
  const summaryItems: BudgetSummaryRead['items'] = []
  for (const item of record.items) {
    const category = categoriesByClientUuid.get(item.categoryClientUuid)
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
    client_uuid: record.clientUuid,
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

  // 本地優先讀取：shouldReadLocalMirror 為 true 時（Local-Only 或已同步 + 本地鏡像偏好開啟）訂閱
  // 本地鏡像，畫面永遠反映最新狀態，見 useFinanceAccounts.ts／useFinanceCategories.ts 的同一套設計。
  // 預算清單／摘要都要額外解析 items 對應的分類，摘要還要合併交易資料才能算出花費，所以訂閱時用
  // 同一個 liveQuery 一併查詢 budget／transaction／category 三張表，任一張表有異動都會重新觸發；分類
  // 只列舉一次再供所有預算共用，避免每個摘要各自觸發種子檢查與整表讀取。轉換過程是非同步，用
  // gen 計數器避免非同步結果依序落地時互相覆蓋（比照其他模組處理 API race 的 fetchGen 手法）。
  const mirrorList = ref<BudgetItem[]>([])
  const mirrorSummaries = ref<BudgetSummaryRead[]>([])
  const isMirrorReady = ref(false)
  const mirrorGuard = useAsyncGuard()

  useLocalMirrorLiveQuery({
    enabled: accessMode.shouldReadLocalMirror,
    // liveQuery 的 querier 只能讀不能寫（Dexie 會丟 ReadOnlyError），所以種子分類放在訂閱前，
    // 種子寫入完成後表格變動會讓 liveQuery 自動重發
    onSubscribe: () => void ensureLocalCategoriesSeeded(),
    query: async () => {
      const budgets = await offlineDb.financeBudgetMirror.toArray()
      const transactions = await offlineDb.financeTransactionMirror.toArray()
      const categories = await offlineDb.financeCategoryMirror.toArray()
      // 已同步過的紀錄刪除時只標記 pending_delete（見 budgetRepository.ts::deleteBudget、
      // transactionRepository.ts::deleteTransaction），真正的刪除要等推送成功才發生；畫面清單與
      // 花費統計都要排除掉，不然「刪除」看起來成功了但預算/花費金額還是把它算進去。
      return {
        budgets: budgets.filter((b) => b.syncStatus !== 'pending_delete'),
        transactions: transactions.filter((tx) => tx.syncStatus !== 'pending_delete'),
        categories,
      }
    },
    next: ({ budgets, transactions, categories }) => {
      void mirrorGuard
        .run(async () => {
          const list = await Promise.all(budgets.map((b) => mirrorToItem(b, categories)))
          const summaries = await Promise.all(
            budgets
              .filter((b) => b.isActive)
              .map((b) => mirrorToSummary(b, transactions, categories)),
          )
          return { list, summaries }
        })
        .then((result) => {
          if (!result.ok) return
          mirrorList.value = result.value.list
          mirrorSummaries.value = result.value.summaries
          isMirrorReady.value = true
        })
    },
    errorMessage: '[finance] 讀取預算本地鏡像失敗',
    // 頁面開著時切回線上：原本掛載即拉列表的頁面補抓線上資料（摘要由 watch(list) 觸發）
    onDisabled: () => {
      if (options?.fetchListOnMount === true) void fetchData()
    },
  })

  const {
    list: onlineList,
    isLoading: onlineLoading,
    loadError: onlineLoadError,
    fetchData: onlineFetch,
  } = useBaseList<BudgetItem, BudgetQueryParams>(
    { ...financeBudgetAPI, list: financeBudgetAPI.listAll },
    { page: 1, per_page: 100 },
  )

  const onlineSummaries = ref<BudgetSummaryRead[]>([])
  const isOnlineSummaryLoading = ref(false)
  const summaryGuard = useAsyncGuard()

  const fetchOnlineSummaries = async (): Promise<void> => {
    isOnlineSummaryLoading.value = true
    try {
      const result = await summaryGuard.run(() => financeBudgetAPI.listActiveSummaries())
      if (!result.ok) return
      if (result.value.result) onlineSummaries.value = result.value.data
      isOnlineSummaryLoading.value = false
    } catch (error: unknown) {
      showComposableApiErrorToast(error, '預算摘要載入失敗')
      isOnlineSummaryLoading.value = false
    }
  }

  const list = computed(() =>
    accessMode.shouldReadLocalMirror.value ? mirrorList.value : onlineList.value,
  )
  // 本地鏡像讀取不打 API，無載入失敗狀態
  const loadError = computed(() =>
    accessMode.shouldReadLocalMirror.value ? false : onlineLoadError.value,
  )
  const isLoading = computed(() =>
    accessMode.shouldReadLocalMirror.value ? !isMirrorReady.value : onlineLoading.value,
  )
  const summaries = computed(() =>
    accessMode.shouldReadLocalMirror.value ? mirrorSummaries.value : onlineSummaries.value,
  )
  const isSummaryLoading = computed(() =>
    accessMode.shouldReadLocalMirror.value ? !isMirrorReady.value : isOnlineSummaryLoading.value,
  )

  const fetchData = async (): Promise<void> => {
    if (accessMode.shouldReadLocalMirror.value) return // liveQuery 已經是即時反應式，沒有東西要手動拉
    await onlineFetch()
  }

  const fetchSummaries = async (): Promise<void> => {
    if (accessMode.shouldReadLocalMirror.value) return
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
        ElMessage.success('預算新增成功（本機儲存，未同步）')
        return true
      } catch (error) {
        ElMessage.error(error instanceof Error ? error.message : '預算新增失敗')
        return false
      }
    }

    let payload = data
    if (accessMode.shouldReadLocalMirror.value) {
      try {
        payload = { ...data, items: (await toServerBudgetItems(data.items)) ?? data.items }
      } catch (error) {
        ElMessage.error(error instanceof Error ? error.message : '預算新增失敗')
        return false
      }
    }

    try {
      const response = await financeBudgetAPI.create(payload)
      if (!response.result || !response.data) {
        ElMessage.error(response.message || '預算新增失敗')
        return false
      }
      ElMessage.success('預算新增成功')
      if (accessMode.shouldReadLocalMirror.value) {
        await writeMirrorAfterRemoteSuccess(async () =>
          upsertFromServer(await toBudgetMirrorRecord(response.data)),
        )
      } else {
        await fetchData()
      }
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
        ElMessage.success('預算更新成功（本機儲存，未同步）')
        return true
      } catch (error) {
        ElMessage.error(error instanceof Error ? error.message : '預算更新失敗')
        return false
      }
    }

    // 已同步但仍讀本機鏡像（PWA standalone 等）時，list 給的是合成 id，打 API 前要換回真正的伺服器 id；
    // 純線上（不讀本機鏡像）時 id 本來就是真正的伺服器 id，不用換。
    let serverId = id
    if (accessMode.shouldReadLocalMirror.value) {
      const record = await resolveBudgetRecord(id)
      if (record?.serverId == null) {
        ElMessage.error('找不到該預算或尚未完成同步，請稍後再試')
        return false
      }
      serverId = record.serverId
    }

    let payload = data
    if (accessMode.shouldReadLocalMirror.value && data.items !== undefined) {
      try {
        payload = { ...data, items: await toServerBudgetItems(data.items) }
      } catch (error) {
        ElMessage.error(error instanceof Error ? error.message : '預算更新失敗')
        return false
      }
    }

    // 請求送出前領版本憑證：回應比使用者後續操作晚到時不會蓋掉較新的狀態
    const mutation = accessMode.shouldReadLocalMirror.value
      ? await beginOnlineMutation(budgetMirrorTable, await resolveClientUuid(id))
      : null
    try {
      const response = await financeBudgetAPI.update(serverId, payload)
      if (!response.result || !response.data) {
        ElMessage.error(response.message || '預算更新失敗')
        return false
      }
      ElMessage.success('預算更新成功')
      if (accessMode.shouldReadLocalMirror.value) {
        await writeMirrorAfterRemoteSuccess(async () =>
          applyOnlineResponse(
            budgetMirrorTable,
            mutation,
            await toBudgetMirrorRecord(response.data),
          ),
        )
      } else {
        await fetchData()
      }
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
        },
      )
      return
    }

    let serverId = id
    let clientUuidForRemoval: string | null = null
    if (accessMode.shouldReadLocalMirror.value) {
      const record = await resolveBudgetRecord(id)
      if (record?.serverId == null) {
        ElMessage.error('找不到該預算或尚未完成同步，請稍後再試')
        return
      }
      serverId = record.serverId
      clientUuidForRemoval = record.clientUuid
    }

    await confirmAndDelete(
      async () => {
        const response = await financeBudgetAPI.delete(serverId)
        if (!response.result) {
          ElMessage.error(response.message || '刪除失敗')
          return false
        }
        if (clientUuidForRemoval) {
          await writeMirrorAfterRemoteSuccess(() => removeLocalBudget(clientUuidForRemoval))
        }
        await fetchData()
      },
      {
        message: '確定要刪除此預算嗎？',
        onError: (err) => showComposableApiErrorToast(err, '刪除失敗'),
      },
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
    loadError,
    isSummaryLoading,
    fetchData,
    fetchSummaries,
    createBudget,
    updateBudget,
    handleDelete,
  }
}
