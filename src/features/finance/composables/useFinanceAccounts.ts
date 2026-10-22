import { roundHalfUp } from '@/core/utils/numeric'
import { useLocalMirrorLiveQuery } from '@/offline/mirror/useLocalMirrorLiveQuery'

import { offlineDb } from '@/offline/storage/db'
import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { financeAccountAPI } from '../api'
import {
  closeAccount as closeLocalAccount,
  createAccount as createLocalAccount,
  getByLocalId as getLocalAccountByLocalId,
  mirrorTable as accountMirrorTable,
  nameExists as localNameExists,
  reactivateAccount as reactivateLocalAccount,
  setBalance,
  setClosedFromServer,
  updateAccount as updateLocalAccount,
  upsertFromServer,
} from '../offline/accountRepository'
import { deleteGoalsLinkedToAccount as deleteLocalGoalsLinkedToAccount } from '../offline/goalRepository'
import { syncGoalFromServer, toMirrorRecord } from '../offline/pullSync'
import { writeMirrorAfterRemoteSuccess } from '@/offline/mirror/mirrorWriteFeedback'
import { applyOnlineResponse, beginOnlineMutation } from '@/offline/mirror/onlineMutation'
import { localIdFromClientUuid } from '@/offline/storage/localId'
import type { FinanceAccountMirrorRecord } from '../offline/types'
import type {
  AccountItem,
  AccountQueryParams,
  CreateAccountData,
  UpdateAccountData,
} from '../types'
import { parseFinanceAmount } from '../utils/positiveAmountValidator'
import { filterBookableAccounts, filterLeafAccounts } from '../utils/accountHierarchy'
import { useFinanceAccessMode } from './useFinanceAccessMode'

export interface UseFinanceAccountsOptions {
  fetchListOnMount?: boolean
}

export interface CreateChildAccountWithTransferData {
  parent: AccountItem
  name: string
  note?: string
  /** 可選；> 0 時於同一原子請求內撥款 */
  allocateAmount?: string
}

export interface UseFinanceAccountsReturn {
  list: Ref<AccountItem[]>
  leafAccounts: ComputedRef<AccountItem[]>
  bookableAccounts: ComputedRef<AccountItem[]>
  isLoading: Ref<boolean>
  loadError: Ref<boolean>
  fetchData: () => Promise<void>
  createAccount: (data: CreateAccountData) => Promise<boolean>
  createChildAccountWithTransfer: (data: CreateChildAccountWithTransferData) => Promise<boolean>
  updateAccount: (id: number, data: UpdateAccountData) => Promise<boolean>
  closeAccount: (id: number, transferToAccountId?: number) => Promise<boolean>
  reactivateAccount: (id: number) => Promise<boolean>
}

/** Local-Only 帳戶沒有真的 server id，畫面 id 用 clientUuid 雜湊出的穩定負數合成 id 頂替 */
export function mirrorAccountToItem(
  record: FinanceAccountMirrorRecord,
  activeRecords: FinanceAccountMirrorRecord[] = [],
): AccountItem {
  const id = localIdFromClientUuid(record.clientUuid)
  // 階層由同一批鏡像推導（M-015）：同步模式拉回的子帳保留 parentServerId，父帳才不會被當成葉子
  // 而讓 leaf 選單（目標綁定）誤收父帳、family_balance 漏算子帳。Local-Only 帳戶沒有階層，天然是平的。
  const childRecords =
    record.serverId == null
      ? []
      : activeRecords.filter((child) => child.parentServerId === record.serverId)
  const parentRecord =
    record.parentServerId == null
      ? undefined
      : activeRecords.find((candidate) => candidate.serverId === record.parentServerId)
  const childrenBalanceSum = childRecords.reduce(
    (sum, child) => roundHalfUp(sum + child.currentBalance, 2),
    0,
  )
  return {
    id,
    client_uuid: record.clientUuid,
    name: record.name,
    account_type: record.accountType,
    account_nature: record.accountNature,
    currency: record.currency,
    initial_balance: record.initialBalance,
    current_balance: record.currentBalance,
    note: record.note,
    credit_card_settings: record.creditCardSettings
      ? {
          id,
          credit_limit: record.creditCardSettings.creditLimit,
          billing_day: record.creditCardSettings.billingDay,
          payment_due_day: record.creditCardSettings.paymentDueDay,
          default_payment_account_id: null,
        }
      : null,
    parent_id: parentRecord ? localIdFromClientUuid(parentRecord.clientUuid) : null,
    is_leaf: childRecords.length === 0,
    is_bookable: !record.isClosed,
    children_balance_sum: childrenBalanceSum,
    family_balance: roundHalfUp(record.currentBalance + childrenBalanceSum, 2),
    children: childRecords.map((child) => ({
      id: localIdFromClientUuid(child.clientUuid),
      name: child.name,
      account_type: child.accountType,
      currency: child.currency,
    })),
    created_at: '',
    updated_at: '',
  }
}

/** AccountItem.id 是本機合成負數 id（見 mirrorAccountToItem）時，反查回本地鏡像那筆完整記錄 */
async function resolveAccountRecord(id: number): Promise<FinanceAccountMirrorRecord | null> {
  return (await getLocalAccountByLocalId(id)) ?? null
}

async function resolveClientUuid(id: number): Promise<string | null> {
  return (await resolveAccountRecord(id))?.clientUuid ?? null
}

/** 已同步但仍讀本機鏡像（shouldReadLocalMirror）時，list 給的 id 是合成 id，打 API 前要換回真正
 *  的伺服器 id；還沒推送過（serverId 為 null）就回傳 null，呼叫端要擋下不能打 API。 */
async function resolveServerId(id: number): Promise<number | null> {
  return (await resolveAccountRecord(id))?.serverId ?? null
}

/** 分割成功後把新子帳寫進鏡像，並以伺服器回傳的父帳餘額更新（撥款會改變父帳餘額）。
 *  寫入失敗有回饋但不影響分割結果；父帳餘額抓取失敗時下次 pull 會補上（M-015）。 */
async function mirrorPartitionResult(
  child: AccountItem | undefined,
  parentServerId: number,
  parentLocalId: number,
): Promise<void> {
  if (child) {
    await writeMirrorAfterRemoteSuccess(() =>
      applyOnlineResponse(accountMirrorTable, null, toMirrorRecord(child)),
    )
  }
  try {
    const parentResponse = await financeAccountAPI.getById(parentServerId)
    const parent = parentResponse.data
    if (!parentResponse.result || !parent) return
    const clientUuid = await resolveClientUuid(parentLocalId)
    if (clientUuid) {
      await writeMirrorAfterRemoteSuccess(() => setBalance(clientUuid, parent.current_balance))
    }
  } catch (refreshError) {
    console.warn('[useFinanceAccounts] 分割後更新父帳餘額失敗，稍後背景同步會補上', refreshError)
  }
}

/** 解析 Local-Only 信用額度：空值回傳 null、格式不合回傳 undefined、合法值正規化至 2 位小數 */
function parseLocalCreditLimit(value: string | null | undefined): number | null | undefined {
  if (value === null || value === undefined || String(value).trim() === '') return null
  const parsed = parseFinanceAmount(value)
  return parsed === null ? undefined : roundHalfUp(parsed, 2)
}

export function useFinanceAccounts(options?: UseFinanceAccountsOptions): UseFinanceAccountsReturn {
  const accessMode = useFinanceAccessMode()

  // 本地優先讀取：shouldReadLocalMirror 為 true 時訂閱本地鏡像，畫面永遠反映最新狀態，不用手動
  // refetch——涵蓋 local_only_forced／local_only_by_choice（純本機）跟 synced + PWA standalone
  // （已同步但仍讀本機鏡像）三種情況，跟「寫入要不要打線上 API」（accessMode.isLocalOnly）是
  // 兩個獨立判斷，見 useDietLog.ts 的同一套設計。
  const mirrorRecords = ref<FinanceAccountMirrorRecord[]>([])

  useLocalMirrorLiveQuery({
    enabled: accessMode.shouldReadLocalMirror,
    query: () => offlineDb.financeAccountMirror.toArray(),
    next: (records) => {
      mirrorRecords.value = records
    },
    errorMessage: '[finance] 讀取帳戶本地鏡像失敗',
    // 頁面開著時切回線上：原本掛載即拉列表的頁面補抓線上資料
    onDisabled: () => {
      if (options?.fetchListOnMount === true) void fetchData()
    },
  })

  // 已封存的帳戶不列入畫面顯示：對齊線上模式（後端一般 list/get 端點本來就過濾掉已封存帳戶，
  // 只有 PWA mirror sync 端點才回傳），也符合封存對話框自己的文案「封存後帳戶會從列表隱藏」
  // （見 M-08 code review）。父子關係只在未封存的帳戶之間推導（M-015）。
  const localList = computed(() => {
    const active = mirrorRecords.value.filter((record) => !record.isClosed)
    return active.map((record) => mirrorAccountToItem(record, active))
  })

  const {
    list: onlineList,
    isLoading: onlineLoading,
    loadError: onlineLoadError,
    fetchData: onlineFetch,
  } = useBaseList<AccountItem, AccountQueryParams>(
    { ...financeAccountAPI, list: financeAccountAPI.listAll },
    { page: 1, per_page: 100 },
  )

  const list = computed(() =>
    accessMode.shouldReadLocalMirror.value ? localList.value : onlineList.value,
  )
  // 本地鏡像讀取不打 API，無載入失敗狀態
  const loadError = computed(() =>
    accessMode.shouldReadLocalMirror.value ? false : onlineLoadError.value,
  )
  const isLoading = computed(() =>
    accessMode.shouldReadLocalMirror.value ? false : onlineLoading.value,
  )

  const leafAccounts = computed(() => filterLeafAccounts(list.value))
  const bookableAccounts = computed(() => filterBookableAccounts(list.value))

  const fetchData = async (): Promise<void> => {
    if (accessMode.shouldReadLocalMirror.value) return // liveQuery 已經是即時反應式，沒有東西要手動拉
    await onlineFetch()
  }

  const createAccount = async (data: CreateAccountData): Promise<boolean> => {
    if (accessMode.isLocalOnly.value) {
      if (await localNameExists(data.name)) {
        ElMessage.error(`已有名稱為「${data.name}」的帳戶`)
        return false
      }
      const initialBalance = parseFinanceAmount(data.initial_balance ?? '0', {
        allowNegative: false,
      })
      const creditLimit = parseLocalCreditLimit(data.credit_card_settings?.credit_limit)
      if (initialBalance === null || creditLimit === undefined) {
        ElMessage.error('金額格式不正確（最多 2 位小數，不可含逗號）')
        return false
      }
      await createLocalAccount({
        name: data.name,
        accountType: data.account_type,
        accountNature: data.account_nature ?? 'asset',
        currency: data.currency ?? 'TWD',
        initialBalance: roundHalfUp(initialBalance, 2),
        note: data.note ?? null,
        creditCardSettings: data.credit_card_settings
          ? {
              creditLimit,
              billingDay: data.credit_card_settings.billing_day ?? null,
              paymentDueDay: data.credit_card_settings.payment_due_day ?? null,
            }
          : null,
      })
      ElMessage.success('帳戶新增成功（本機儲存，未同步）')
      return true
    }

    try {
      const response = await financeAccountAPI.create(data)
      if (!response.result || !response.data) {
        ElMessage.error(response.message || '帳戶新增失敗')
        return false
      }
      ElMessage.success('帳戶新增成功')
      // create API 回應本身就是權威資料，本地優先讀取模式下直接映射寫入本機鏡像，
      // 不用再多打一次 /sync 整批拉回來。
      if (accessMode.shouldReadLocalMirror.value) {
        await writeMirrorAfterRemoteSuccess(() => upsertFromServer(toMirrorRecord(response.data)))
      }
      return true
    } catch (error: unknown) {
      showComposableApiErrorToast(error, '帳戶新增失敗')
      return false
    }
  }

  const createChildAccountWithTransfer = async (
    data: CreateChildAccountWithTransferData,
  ): Promise<boolean> => {
    if (accessMode.isLocalOnly.value) {
      ElMessage.warning('本機模式尚不支援子帳戶分割，請先於設定頁開啟同步')
      return false
    }
    // 鏡像模式下 parent.id 是合成 id，要換回伺服器 id；尚未同步就不能打 API（M-010）
    let parentServerId = data.parent.id
    if (accessMode.shouldReadLocalMirror.value) {
      const resolvedParent = await resolveServerId(data.parent.id)
      if (resolvedParent == null) {
        ElMessage.error('找不到該帳戶或尚未完成同步，請稍後再試')
        return false
      }
      parentServerId = resolvedParent
    }
    try {
      const allocateNum = Number(data.allocateAmount ?? '0')
      const hasAllocate = !Number.isNaN(allocateNum) && allocateNum > 0
      const response = await financeAccountAPI.partition(parentServerId, {
        name: data.name,
        note: data.note,
        allocate_amount: hasAllocate ? data.allocateAmount : undefined,
      })
      if (!response.result) {
        ElMessage.error(response.message || '子帳分割失敗')
        return false
      }
      ElMessage.success(hasAllocate ? '子帳建立並撥款成功' : '子帳建立成功')
      if (accessMode.shouldReadLocalMirror.value) {
        await mirrorPartitionResult(response.data, parentServerId, data.parent.id)
      }
      return true
    } catch (error: unknown) {
      showComposableApiErrorToast(error, '子帳分割失敗')
      return false
    }
  }

  const updateAccount = async (id: number, data: UpdateAccountData): Promise<boolean> => {
    if (accessMode.isLocalOnly.value) {
      const clientUuid = await resolveClientUuid(id)
      if (!clientUuid) {
        ElMessage.error('找不到該帳戶')
        return false
      }
      const creditLimit = parseLocalCreditLimit(data.credit_card_settings?.credit_limit)
      if (creditLimit === undefined) {
        ElMessage.error('金額格式不正確（最多 2 位小數，不可含逗號）')
        return false
      }
      await updateLocalAccount(clientUuid, {
        name: data.name,
        note: data.note,
        creditCardSettings:
          data.credit_card_settings === null
            ? null
            : data.credit_card_settings
              ? {
                  creditLimit,
                  billingDay: data.credit_card_settings.billing_day ?? null,
                  paymentDueDay: data.credit_card_settings.payment_due_day ?? null,
                }
              : undefined,
      })
      ElMessage.success('帳戶更新成功（本機儲存，未同步）')
      return true
    }

    // 已同步但仍讀本機鏡像（PWA standalone 等）時，list 給的是合成 id，打 API 前要換回真正的伺服器 id；
    // 純線上（不讀本機鏡像）時 id 本來就是真正的伺服器 id，不用換。
    let serverId = id
    if (accessMode.shouldReadLocalMirror.value) {
      const resolved = await resolveServerId(id)
      if (resolved == null) {
        ElMessage.error('找不到該帳戶或尚未完成同步，請稍後再試')
        return false
      }
      serverId = resolved
    }

    // 請求送出前領版本憑證：回應比使用者後續操作晚到時不會蓋掉較新的狀態（M-013、M-014）
    const mutation = accessMode.shouldReadLocalMirror.value
      ? await beginOnlineMutation(accountMirrorTable, await resolveClientUuid(id))
      : null
    try {
      const response = await financeAccountAPI.update(serverId, data)
      if (!response.result || !response.data) {
        ElMessage.error(response.message || '帳戶更新失敗')
        return false
      }
      ElMessage.success('帳戶更新成功')
      if (accessMode.shouldReadLocalMirror.value) {
        const record = toMirrorRecord(response.data)
        await writeMirrorAfterRemoteSuccess(() =>
          applyOnlineResponse(accountMirrorTable, mutation, record),
        )
      }
      return true
    } catch (error: unknown) {
      showComposableApiErrorToast(error, '帳戶更新失敗')
      return false
    }
  }

  const closeAccount = async (id: number, transferToAccountId?: number): Promise<boolean> => {
    if (accessMode.isLocalOnly.value) {
      const clientUuid = await resolveClientUuid(id)
      if (!clientUuid) {
        ElMessage.error('找不到該帳戶')
        return false
      }
      // 比照 createChildAccountWithTransfer：後端封存轉帳依帳戶性質有不同方向規則（資產可選填轉出、
      // 負債只能整併到另一個負債帳戶），v1 Local-Only 尚未實作對應的餘額移轉邏輯；與其悄悄不轉帳卻
      // 顯示成功（見 H-02 code review），先明確告知不支援，避免使用者誤以為餘額已經轉移。
      if (transferToAccountId != null) {
        ElMessage.warning(
          '本機模式尚不支援封存時轉帳，請先於設定頁開啟同步，或先手動轉出餘額再封存',
        )
        return false
      }
      // 封存帳戶與連動移除目標必須同成同敗：分開寫入時，封存已寫入而目標清理 reject，
      // 帳戶會從清單消失、目標卻殘留（L-011）
      await offlineDb.transaction(
        'rw',
        offlineDb.financeAccountMirror,
        offlineDb.financeGoalMirror,
        async () => {
          await closeLocalAccount(clientUuid)
          // 比照後端 CloseFinanceAccountUseCase：關閉帳戶要連動移除掛在該帳戶下的未封存目標
          await deleteLocalGoalsLinkedToAccount(clientUuid)
        },
      )
      ElMessage.success('帳戶已結束並封存（本機儲存，未同步）')
      return true
    }

    let serverId = id
    if (accessMode.shouldReadLocalMirror.value) {
      const resolved = await resolveServerId(id)
      if (resolved == null) {
        ElMessage.error('找不到該帳戶或尚未完成同步，請稍後再試')
        return false
      }
      serverId = resolved
    }
    // 轉入帳戶同樣是畫面的合成 id，要換回伺服器 id；尚未同步就不能打 API（M-010）
    let serverTransferToId = transferToAccountId
    if (accessMode.shouldReadLocalMirror.value && transferToAccountId != null) {
      const resolvedTarget = await resolveServerId(transferToAccountId)
      if (resolvedTarget == null) {
        ElMessage.error('轉入帳戶尚未完成同步，請稍後再試')
        return false
      }
      serverTransferToId = resolvedTarget
    }

    // 封存也領版本憑證：使本帳戶「較早送出、尚未回應」的更新請求的回應被判為過期，
    // 不會在封存成功後把 isClosed 寫回 false（M-014）
    if (accessMode.shouldReadLocalMirror.value) {
      await beginOnlineMutation(accountMirrorTable, await resolveClientUuid(id))
    }
    try {
      const response = await financeAccountAPI.close(serverId, {
        transfer_to_account_id: serverTransferToId,
      })
      if (!response.result) {
        ElMessage.error(response.message || '結束封存失敗')
        return false
      }
      ElMessage.success('帳戶已結束並封存')
      if (accessMode.shouldReadLocalMirror.value) {
        await writeMirrorAfterRemoteSuccess(async () => {
          const clientUuid = await resolveClientUuid(id)
          if (clientUuid) await setClosedFromServer(clientUuid, true)
        })
        // 後端關帳會連動軟刪綁定此帳戶的 active／completed Goal（回傳 deleted_at tombstone）；
        // 立刻拉一次 Goal，避免舊目標留在清單直到下次背景 pull（L-085）。失敗不影響關帳結果。
        try {
          await syncGoalFromServer()
        } catch (syncError) {
          console.warn('[useFinanceAccounts] 關帳後同步 Goal 失敗，稍後背景同步會補上', syncError)
        }
      }
      await fetchData()
      return true
    } catch (error: unknown) {
      showComposableApiErrorToast(error, '結束封存失敗')
      return false
    }
  }

  const reactivateAccount = async (id: number): Promise<boolean> => {
    if (accessMode.isLocalOnly.value) {
      const clientUuid = await resolveClientUuid(id)
      if (!clientUuid) {
        ElMessage.error('找不到該帳戶')
        return false
      }
      try {
        await reactivateLocalAccount(clientUuid)
      } catch (error) {
        ElMessage.error(error instanceof Error ? error.message : '帳戶重新啟用失敗')
        return false
      }
      ElMessage.success('帳戶已重新啟用（本機儲存，未同步）')
      return true
    }

    let serverId = id
    if (accessMode.shouldReadLocalMirror.value) {
      const resolved = await resolveServerId(id)
      if (resolved == null) {
        ElMessage.error('找不到該帳戶或尚未完成同步，請稍後再試')
        return false
      }
      serverId = resolved
    }

    const mutation = accessMode.shouldReadLocalMirror.value
      ? await beginOnlineMutation(accountMirrorTable, await resolveClientUuid(id))
      : null
    try {
      const response = await financeAccountAPI.reactivate(serverId)
      if (!response.result) {
        ElMessage.error(response.message || '帳戶重新啟用失敗')
        return false
      }
      ElMessage.success('帳戶已重新啟用')
      if (accessMode.shouldReadLocalMirror.value && response.data) {
        const record = toMirrorRecord(response.data)
        await writeMirrorAfterRemoteSuccess(() =>
          applyOnlineResponse(accountMirrorTable, mutation, record),
        )
      }
      await fetchData()
      return true
    } catch (error: unknown) {
      showComposableApiErrorToast(error, '帳戶重新啟用失敗')
      return false
    }
  }

  if (options?.fetchListOnMount === true) {
    onMounted(() => fetchData())
  }

  return {
    list,
    leafAccounts,
    bookableAccounts,
    isLoading,
    loadError,
    fetchData,
    createAccount,
    createChildAccountWithTransfer,
    updateAccount,
    closeAccount,
    reactivateAccount,
  }
}
