import { useLocalMirrorLiveQuery } from '@/offline/mirror/useLocalMirrorLiveQuery'

import { offlineDb } from '@/offline/storage/db'
import { toTpeCalendarDateYmd } from '@/core/utils/date'
import { confirmAndDelete } from '@/core/ui/confirmDelete'
import { AppError } from '@/core/http/errors'
import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { writeMirrorAfterRemoteSuccess } from '@/offline/mirror/mirrorWriteFeedback'
import { applyOnlineResponse, beginOnlineMutation } from '@/offline/mirror/onlineMutation'
import { financeAccountAPI, financeTransactionAPI } from '../api'
import {
  getByClientUuid as getLocalAccount,
  getByLocalId as getLocalAccountByLocalId,
  reactivateAccount as reactivateLocalAccount,
  setBalance as setLocalAccountBalance,
  upsertFromServer as upsertAccountFromServer,
} from '../offline/accountRepository'
import {
  getByClientUuid as getLocalCategory,
  getByLocalId as getLocalCategoryByLocalId,
} from '../offline/categoryRepository'
import {
  syncFromServer as syncAccountFromServer,
  toMirrorRecord as toAccountMirrorRecord,
  toTransactionMirrorRecord,
} from '../offline/pullSync'
import {
  ArchivedLocalAccountError,
  createTransaction as createLocalTransaction,
  deleteTransaction as deleteLocalTransaction,
  getByLocalId as getLocalTransactionByLocalId,
  mirrorTable as transactionMirrorTable,
  removeRecord as removeLocalTransaction,
  updateTransaction as updateLocalTransaction,
  upsertFromServer as upsertTransactionFromServer,
} from '../offline/transactionRepository'
import { expandCategoryLocalIds } from '../offline/categoryTree'
import { mirrorTransactionsToItems } from '../offline/transactionMapper'
import type {
  FinanceAccountMirrorRecord,
  FinanceCategoryMirrorRecord,
  FinanceTransactionMirrorRecord,
} from '../offline/types'
import type {
  AccountItem,
  CreateTransactionData,
  TransactionItem,
  TransactionQueryParams,
  UpdateTransactionData,
} from '../types'
import { useFinanceAccessMode } from './useFinanceAccessMode'

const ACCOUNT_ARCHIVED_ERROR_CODE = 'FINANCE_ACCOUNT_ARCHIVED'
const LOCAL_PER_PAGE = 20

async function confirmReactivateAccounts(names: string[]): Promise<boolean> {
  try {
    await ElMessageBox.confirm(
      `此操作涉及的帳戶（${names.join('、')}）已封存或不存在。是否嘗試重新啟用相關帳戶後再重試？`,
      '帳戶已封存',
      { confirmButtonText: '重新啟用', cancelButtonText: '取消', type: 'warning' },
    )
    return true
  } catch (error: unknown) {
    if (error === 'cancel' || error === 'close') return false
    showComposableApiErrorToast(error, '確認視窗發生非預期錯誤')
    return false
  }
}

/** 交易涉及的帳戶已封存：引導重新啟用相關帳戶，而非只顯示無法動作的錯誤。
 *  讀本機鏡像時交易上的帳戶 id 是本機合成 id，`toServerId` 負責換回伺服器 id，`onReactivated`
 *  把重新啟用後的帳戶寫回本機鏡像。 */
async function promptReactivateArchivedAccounts(
  transaction: TransactionItem,
  toServerId: (accountId: number) => Promise<number | null>,
  onReactivated: (account: AccountItem) => Promise<void>,
): Promise<void> {
  const candidates = [
    { id: transaction.account_id, name: transaction.account.name },
    ...(transaction.transfer_account_id != null && transaction.transfer_account
      ? [{ id: transaction.transfer_account_id, name: transaction.transfer_account.name }]
      : []),
  ]
  if (!(await confirmReactivateAccounts(candidates.map((c) => c.name)))) return

  const serverIds = (await Promise.all(candidates.map((c) => toServerId(c.id)))).filter(
    (id): id is number => id != null,
  )
  const results = await Promise.allSettled(
    serverIds.map((serverId) => financeAccountAPI.reactivate(serverId)),
  )
  let reactivatedCount = 0
  for (const result of results) {
    if (result.status !== 'fulfilled' || !result.value.result) continue
    reactivatedCount += 1
    if (result.value.data) await onReactivated(result.value.data)
  }

  if (reactivatedCount > 0) {
    ElMessage.success(`已重新啟用 ${reactivatedCount} 個帳戶，請重新嘗試剛才的操作`)
  } else {
    ElMessage.error('找不到需要重新啟用的帳戶，請確認交易資訊')
  }
}

/** Local-Only 版的封存帳戶引導：比照後端 409 → reactivate 流程，確認後在本機重新啟用，由使用者重試原操作。 */
async function promptReactivateLocalArchivedAccounts(
  record: FinanceTransactionMirrorRecord,
): Promise<void> {
  const accountClientUuids = [record.accountClientUuid, record.transferAccountClientUuid].filter(
    (clientUuid): clientUuid is string => clientUuid != null,
  )
  const accounts = await Promise.all(accountClientUuids.map((uuid) => getLocalAccount(uuid)))
  const archived = accounts.filter(
    (account): account is FinanceAccountMirrorRecord => account?.isClosed === true,
  )
  if (archived.length === 0) {
    ElMessage.error('找不到需要重新啟用的帳戶，請確認交易資訊')
    return
  }
  if (!(await confirmReactivateAccounts(archived.map((account) => account.name)))) return

  let reactivatedCount = 0
  for (const account of archived) {
    try {
      await reactivateLocalAccount(account.clientUuid)
      reactivatedCount += 1
    } catch (error) {
      ElMessage.error(error instanceof Error ? error.message : '帳戶重新啟用失敗')
    }
  }
  if (reactivatedCount > 0) {
    ElMessage.success(
      `已重新啟用 ${reactivatedCount} 個帳戶（本機儲存，未同步），請重新嘗試剛才的操作`,
    )
  }
}

async function resolveAccountClientUuid(accountId: number): Promise<string | null> {
  return (await getLocalAccountByLocalId(accountId))?.clientUuid ?? null
}

async function resolveCategoryClientUuid(categoryId: number): Promise<string | null> {
  return (await getLocalCategoryByLocalId(categoryId))?.clientUuid ?? null
}

/** 已同步但仍讀本機鏡像時，表單給的 account_id/category_id 是合成 id，打 API 前要換回真正的
 *  伺服器 id；還沒推送過（serverId 為 null）就回傳 null，呼叫端要擋下不能打 API。 */
async function resolveAccountServerId(accountId: number): Promise<number | null> {
  const clientUuid = await resolveAccountClientUuid(accountId)
  if (!clientUuid) return null
  const account = await getLocalAccount(clientUuid)
  return account?.serverId ?? null
}

async function resolveCategoryServerId(categoryId: number): Promise<number | null> {
  const clientUuid = await resolveCategoryClientUuid(categoryId)
  if (!clientUuid) return null
  const category = await getLocalCategory(clientUuid)
  return category?.serverId ?? null
}

/** TransactionItem.id 是本機合成負數 id（見 mirrorTransactionToItem）時，反查回本地鏡像那筆完整記錄 */
async function resolveTransactionRecord(
  id: number,
): Promise<FinanceTransactionMirrorRecord | null> {
  return (await getLocalTransactionByLocalId(id)) ?? null
}

/** 交易的建立/修改/刪除會連動改變帳戶餘額，但 TransactionItem.account 只有摘要沒有餘額欄位，
 *  直送寫入本地鏡像後要額外打一次帳戶單筆查詢，把最新餘額同步進本地鏡像——這是本檔案唯一需要
 *  多打 API 的例外（其餘模組的直送都完全不需要額外呼叫），因為餘額異動的權威來源只有伺服器。 */
async function refreshAccountBalance(accountId: number): Promise<void> {
  try {
    const res = await financeAccountAPI.getById(accountId)
    if (res.result) {
      const account = toAccountMirrorRecord(res.data)
      // 只更新餘額：整列覆蓋會把本機尚未推送的改名、信用卡設定等編輯蓋掉；
      // 本機鏡像還沒有這個帳戶才整列寫入
      if (await getLocalAccount(account.clientUuid)) {
        await setLocalAccountBalance(account.clientUuid, account.currentBalance)
      } else {
        await upsertAccountFromServer(account)
      }
    } else {
      throw new Error(res.message || '帳戶餘額查詢失敗')
    }
  } catch (error) {
    // 交易本身已成功，不回報失敗；但餘額快照沒刷新要讓使用者知道，並立刻排一次帳戶 pull 修復
    console.warn('[useFinanceTransactions] 帳戶餘額刷新失敗，改以帳戶 pull 修復', error)
    ElMessage.warning('交易已儲存，但帳戶餘額尚未更新，稍後同步後會修正')
    void syncAccountFromServer().catch(() => undefined)
  }
}

export interface UseFinanceTransactionsOptions {
  /** 為 true 時於 onMounted 自動拉列表；嵌入於 Dialog 時設 false */
  fetchListOnMount?: boolean
}

export interface UseFinanceTransactionsReturn {
  list: Ref<TransactionItem[]>
  total: Ref<number>
  isLoading: Ref<boolean>
  loadError: Ref<boolean>
  queryParams: TransactionQueryParams
  fetchData: () => Promise<void>
  handleSearch: () => void
  changePage: (page: number) => void
  handleDelete: (id: number) => Promise<void>
  createTransaction: (data: CreateTransactionData) => Promise<boolean>
  updateTransaction: (id: number, data: UpdateTransactionData) => Promise<boolean>
}

export function useFinanceTransactions(
  options?: UseFinanceTransactionsOptions,
): UseFinanceTransactionsReturn {
  const accessMode = useFinanceAccessMode()

  const localQueryParams = reactive<TransactionQueryParams>({ page: 1, per_page: LOCAL_PER_PAGE })

  // 本地優先讀取：shouldReadLocalMirror 為 true 時（Local-Only 或已同步 + 本地鏡像偏好開啟）訂閱
  // 本地鏡像，畫面永遠反映最新狀態，見 useFinanceAccounts.ts／useFinanceBudgets.ts 的同一套設計。
  // 每筆交易都要解析帳戶／分類，訂閱時用同一個 liveQuery 一併查詢三張表，任一張表有異動都會
  // 重新觸發；轉換過程是非同步，用 gen 計數器避免非同步結果依序落地時互相覆蓋。
  const mirrorRawList = ref<TransactionItem[]>([])
  const mirrorCategoryRecords = ref<FinanceCategoryMirrorRecord[]>([])
  const isMirrorReady = ref(false)
  const mirrorGuard = useAsyncGuard()

  useLocalMirrorLiveQuery({
    enabled: accessMode.shouldReadLocalMirror,
    query: async () => {
      const transactions = await offlineDb.financeTransactionMirror.toArray()
      const accounts = await offlineDb.financeAccountMirror.toArray()
      const categories = await offlineDb.financeCategoryMirror.toArray()
      // 已同步過的紀錄刪除時只標記 pending_delete（見 transactionRepository.ts::deleteTransaction），
      // 真正的刪除要等推送成功才發生；畫面清單要排除掉，不然「刪除」看起來成功了但資料還在。
      return {
        transactions: transactions.filter((tx) => tx.syncStatus !== 'pending_delete'),
        accounts,
        categories,
      }
    },
    next: (records) => {
      mirrorCategoryRecords.value = records.categories
      void mirrorGuard
        .run(async () => {
          return mirrorTransactionsToItems(
            records.transactions,
            records.accounts,
            records.categories,
          )
        })
        .then((result) => {
          if (!result.ok) return
          mirrorRawList.value = result.value
          isMirrorReady.value = true
        })
    },
    errorMessage: '[finance] 讀取交易本地鏡像失敗',
    // 頁面開著時切回線上：原本掛載即拉列表的頁面補抓線上資料
    onDisabled: () => {
      if (options?.fetchListOnMount) void fetchData()
    },
  })

  // 選父分類時一併納入子分類的交易，與後端 GET /finance/transactions 一致
  const mirrorCategoryScope = computed(() =>
    localQueryParams.category_id == null
      ? null
      : localQueryParams.include_child_categories === false
        ? new Set([localQueryParams.category_id])
        : expandCategoryLocalIds(localQueryParams.category_id, mirrorCategoryRecords.value),
  )

  const mirrorFiltered = computed(() =>
    mirrorRawList.value
      .filter(
        (item) =>
          localQueryParams.account_id == null || item.account_id === localQueryParams.account_id,
      )
      .filter(
        (item) =>
          mirrorCategoryScope.value == null ||
          (item.category_id != null && mirrorCategoryScope.value.has(item.category_id)),
      )
      .filter(
        (item) =>
          localQueryParams.transaction_type == null ||
          item.transaction_type === localQueryParams.transaction_type,
      )
      // 比照後端：start_date／end_date 是台北曆日、頭尾都包含，不能直接拿 UTC 時間字串比大小
      .filter(
        (item) =>
          !localQueryParams.start_date ||
          toTpeCalendarDateYmd(item.transaction_at) >= localQueryParams.start_date,
      )
      .filter(
        (item) =>
          !localQueryParams.end_date ||
          toTpeCalendarDateYmd(item.transaction_at) <= localQueryParams.end_date,
      )
      .sort((a, b) => b.transaction_at.localeCompare(a.transaction_at)),
  )

  const mirrorTotal = computed(() => mirrorFiltered.value.length)
  const mirrorList = computed(() => {
    const page = localQueryParams.page ?? 1
    const perPage = localQueryParams.per_page ?? LOCAL_PER_PAGE
    return mirrorFiltered.value.slice((page - 1) * perPage, page * perPage)
  })

  const {
    list: onlineList,
    total: onlineTotal,
    queryParams: onlineQueryParams,
    fetchData: onlineFetch,
    handleSearch: onlineHandleSearch,
    changePage: onlineChangePage,
    isLoading: onlineLoading,
    loadError: onlineLoadError,
  } = useBaseList<TransactionItem, TransactionQueryParams>(financeTransactionAPI, {
    page: 1,
    per_page: 20,
  })

  const list = computed(() =>
    accessMode.shouldReadLocalMirror.value ? mirrorList.value : onlineList.value,
  )
  const total = computed(() =>
    accessMode.shouldReadLocalMirror.value ? mirrorTotal.value : onlineTotal.value,
  )
  // 本地鏡像讀取不打 API，無載入失敗狀態
  const loadError = computed(() =>
    accessMode.shouldReadLocalMirror.value ? false : onlineLoadError.value,
  )
  const isLoading = computed(() =>
    accessMode.shouldReadLocalMirror.value ? !isMirrorReady.value : onlineLoading.value,
  )
  const queryParams = useModeSwitchedReactive(
    () => accessMode.shouldReadLocalMirror.value,
    localQueryParams,
    onlineQueryParams,
  )

  const fetchData = async (): Promise<void> => {
    if (accessMode.shouldReadLocalMirror.value) return // liveQuery 已經是即時反應式，沒有東西要手動拉
    await onlineFetch()
  }

  const handleSearch = (): void => {
    if (accessMode.shouldReadLocalMirror.value) {
      localQueryParams.page = 1
      return
    }
    onlineHandleSearch()
  }

  const changePage = (page: number): void => {
    if (accessMode.shouldReadLocalMirror.value) {
      localQueryParams.page = page
      return
    }
    onlineChangePage(page)
  }

  const toReactivateServerId = async (accountId: number): Promise<number | null> =>
    accessMode.shouldReadLocalMirror.value ? resolveAccountServerId(accountId) : accountId
  const syncReactivatedAccount = async (account: AccountItem): Promise<void> => {
    if (accessMode.shouldReadLocalMirror.value) {
      await writeMirrorAfterRemoteSuccess(() =>
        upsertAccountFromServer(toAccountMirrorRecord(account)),
      )
    }
  }

  const createTransaction = async (data: CreateTransactionData): Promise<boolean> => {
    if (accessMode.isLocalOnly.value) {
      const accountClientUuid = await resolveAccountClientUuid(data.account_id)
      if (!accountClientUuid) {
        ElMessage.error('找不到該帳戶')
        return false
      }
      const categoryClientUuid =
        data.category_id != null ? await resolveCategoryClientUuid(data.category_id) : null
      const transferAccountClientUuid =
        data.transfer_account_id != null
          ? await resolveAccountClientUuid(data.transfer_account_id)
          : null
      try {
        await createLocalTransaction({
          accountClientUuid,
          categoryClientUuid,
          transactionType: data.transaction_type,
          amount: Number(data.amount),
          transactionAt: data.transaction_at,
          merchant: data.merchant ?? null,
          description: data.description ?? null,
          note: data.note ?? null,
          transferAccountClientUuid,
        })
        ElMessage.success('交易新增成功（本機儲存，未同步）')
        return true
      } catch (error) {
        ElMessage.error(error instanceof Error ? error.message : '交易新增失敗')
        return false
      }
    }

    let payload = data
    if (accessMode.shouldReadLocalMirror.value) {
      const accountId = await resolveAccountServerId(data.account_id)
      if (accountId == null) {
        ElMessage.error('找不到該帳戶或尚未完成同步，請稍後再試')
        return false
      }
      let categoryId = data.category_id
      if (data.category_id != null) {
        const resolved = await resolveCategoryServerId(data.category_id)
        if (resolved == null) {
          ElMessage.error('找不到該分類或尚未完成同步，請稍後再試')
          return false
        }
        categoryId = resolved
      }
      let transferAccountId = data.transfer_account_id
      if (data.transfer_account_id != null) {
        const resolved = await resolveAccountServerId(data.transfer_account_id)
        if (resolved == null) {
          ElMessage.error('找不到轉入帳戶或尚未完成同步，請稍後再試')
          return false
        }
        transferAccountId = resolved
      }
      payload = {
        ...data,
        account_id: accountId,
        category_id: categoryId,
        transfer_account_id: transferAccountId,
      }
    }

    try {
      const response = await financeTransactionAPI.create(payload)
      if (!response.result || !response.data) {
        ElMessage.error(response.message || '交易新增失敗')
        return false
      }
      ElMessage.success('交易新增成功')
      if (accessMode.shouldReadLocalMirror.value) {
        await writeMirrorAfterRemoteSuccess(async () => {
          const record = await toTransactionMirrorRecord(response.data)
          if (record) await upsertTransactionFromServer(record)
          await refreshAccountBalance(response.data.account_id)
          if (response.data.transfer_account_id != null) {
            await refreshAccountBalance(response.data.transfer_account_id)
          }
        })
      }
      return true
    } catch (error: unknown) {
      showComposableApiErrorToast(error, '交易新增失敗')
      return false
    }
  }

  const updateTransaction = async (id: number, data: UpdateTransactionData): Promise<boolean> => {
    if (accessMode.isLocalOnly.value) {
      const existing = await getLocalTransactionByLocalId(id)
      if (!existing) {
        ElMessage.error('找不到該交易記錄')
        return false
      }
      const categoryClientUuid =
        data.category_id !== undefined
          ? await resolveCategoryClientUuid(data.category_id)
          : existing.categoryClientUuid
      try {
        await updateLocalTransaction(existing.clientUuid, {
          amount: data.amount !== undefined ? Number(data.amount) : existing.amount,
          transactionAt: data.transaction_at ?? existing.transactionAt,
          merchant: data.merchant !== undefined ? data.merchant : existing.merchant,
          description: data.description !== undefined ? data.description : existing.description,
          note: data.note !== undefined ? data.note : existing.note,
          categoryClientUuid,
        })
        ElMessage.success('交易更新成功（本機儲存，未同步）')
        return true
      } catch (error) {
        if (error instanceof ArchivedLocalAccountError) {
          await promptReactivateLocalArchivedAccounts(existing)
          return false
        }
        ElMessage.error(error instanceof Error ? error.message : '交易更新失敗')
        return false
      }
    }

    // 已同步但仍讀本機鏡像（PWA standalone 等）時，list 給的是合成 id，打 API 前要換回真正的伺服器 id；
    // 純線上（不讀本機鏡像）時 id 本來就是真正的伺服器 id，不用換。category_id 若有傳也要換。
    let serverId = id
    let payload = data
    if (accessMode.shouldReadLocalMirror.value) {
      const record = await resolveTransactionRecord(id)
      if (record?.serverId == null) {
        ElMessage.error('找不到該交易記錄或尚未完成同步，請稍後再試')
        return false
      }
      serverId = record.serverId
      if (data.category_id != null) {
        const resolved = await resolveCategoryServerId(data.category_id)
        if (resolved == null) {
          ElMessage.error('找不到該分類或尚未完成同步，請稍後再試')
          return false
        }
        payload = { ...data, category_id: resolved }
      }
    }

    // 請求送出前領版本憑證：回應比使用者後續操作晚到時不會蓋掉較新的狀態
    const mutation = accessMode.shouldReadLocalMirror.value
      ? await beginOnlineMutation(
          transactionMirrorTable,
          (await resolveTransactionRecord(id))?.clientUuid,
        )
      : null
    try {
      const response = await financeTransactionAPI.update(serverId, payload)
      if (!response.result || !response.data) {
        ElMessage.error(response.message || '交易更新失敗')
        return false
      }
      ElMessage.success('交易更新成功')
      if (accessMode.shouldReadLocalMirror.value) {
        await writeMirrorAfterRemoteSuccess(async () => {
          const record = await toTransactionMirrorRecord(response.data)
          if (record) await applyOnlineResponse(transactionMirrorTable, mutation, record)
          await refreshAccountBalance(response.data.account_id)
          if (response.data.transfer_account_id != null) {
            await refreshAccountBalance(response.data.transfer_account_id)
          }
        })
      }
      return true
    } catch (error: unknown) {
      if (error instanceof AppError && error.code === ACCOUNT_ARCHIVED_ERROR_CODE) {
        const transaction = list.value.find((t) => t.id === id)
        if (transaction) {
          await promptReactivateArchivedAccounts(
            transaction,
            toReactivateServerId,
            syncReactivatedAccount,
          )
          return false
        }
      }
      showComposableApiErrorToast(error, '交易更新失敗')
      return false
    }
  }

  const handleDelete = async (id: number): Promise<void> => {
    if (accessMode.isLocalOnly.value) {
      const existing = await getLocalTransactionByLocalId(id)
      if (!existing) return
      await confirmAndDelete(
        async () => {
          await deleteLocalTransaction(existing.clientUuid)
        },
        {
          message: '確定要刪除此筆交易記錄嗎？（本機儲存，未同步）',
          successMessage: '刪除成功',
          onError: (err) => {
            if (err instanceof ArchivedLocalAccountError) {
              void promptReactivateLocalArchivedAccounts(existing)
              return
            }
            ElMessage.error(err instanceof Error ? err.message : '刪除失敗')
          },
        },
      )
      return
    }

    let serverId = id
    let cleanupRecord: FinanceTransactionMirrorRecord | null = null
    if (accessMode.shouldReadLocalMirror.value) {
      const record = await resolveTransactionRecord(id)
      if (record?.serverId == null) {
        ElMessage.error('找不到該交易記錄或尚未完成同步，請稍後再試')
        return
      }
      serverId = record.serverId
      cleanupRecord = record
    }

    await confirmAndDelete(
      async () => {
        const response = await financeTransactionAPI.delete(serverId)
        if (!response.result) {
          ElMessage.error(response.message || '刪除失敗')
          return false
        }
        if (cleanupRecord) {
          const removed = cleanupRecord
          await writeMirrorAfterRemoteSuccess(async () => {
            await removeLocalTransaction(removed.clientUuid)
            const account = await getLocalAccount(removed.accountClientUuid)
            if (account?.serverId != null) await refreshAccountBalance(account.serverId)
            if (removed.transferAccountClientUuid) {
              const transferAccount = await getLocalAccount(removed.transferAccountClientUuid)
              if (transferAccount?.serverId != null) {
                await refreshAccountBalance(transferAccount.serverId)
              }
            }
          })
        }
        await fetchData()
      },
      {
        message: '確定要刪除此筆交易記錄嗎？',
        onError: (err) => {
          if (err instanceof AppError && err.code === ACCOUNT_ARCHIVED_ERROR_CODE) {
            const transaction = list.value.find((t) => t.id === id)
            if (transaction) {
              void promptReactivateArchivedAccounts(
                transaction,
                toReactivateServerId,
                syncReactivatedAccount,
              )
              return
            }
          }
          showComposableApiErrorToast(err, '刪除失敗')
        },
      },
    )
  }

  if (options?.fetchListOnMount) {
    onMounted(() => fetchData())
  }

  return {
    list,
    total,
    isLoading,
    loadError,
    queryParams,
    fetchData,
    handleSearch,
    changePage,
    handleDelete,
    createTransaction,
    updateTransaction,
  }
}
