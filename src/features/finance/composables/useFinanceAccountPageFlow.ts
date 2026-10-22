import { roundHalfUp } from '@/core/utils/numeric'
import type { ComputedRef, Ref } from 'vue'

import type {
  AccountItem,
  AccountPartitionSubmitPayload,
  CreateAccountData,
  UpdateAccountData,
} from '../types'
import {
  buildBookableAccountOptions,
  filterBookableAccounts,
  filterRootAccounts,
  getChildAccounts,
  sumFamilyBalancesByNature,
  type AccountSelectOption,
} from '../utils/accountHierarchy'
import { showUnexpectedErrorToast } from '@/core/ui/appErrorFeedback'
import { useFinanceAccounts } from './useFinanceAccounts'
import { useFinancePrivacy } from './useFinancePrivacy'

export interface UseFinanceAccountPageFlowReturn {
  list: Ref<AccountItem[]>
  isLoading: Ref<boolean>
  loadError: Ref<boolean>
  fetchData: () => Promise<void>
  amountHidden: Ref<boolean>
  maskAmount: (formatted: string) => string
  showDialog: Ref<boolean>
  showPartitionDialog: Ref<boolean>
  showCloseDialog: Ref<boolean>
  editingItem: Ref<AccountItem | null>
  parentForPartition: Ref<AccountItem | null>
  closingItem: Ref<AccountItem | null>
  closeTransferTargetId: Ref<number | null>
  isSubmitting: Ref<boolean>
  isPartitionSubmitting: Ref<boolean>
  isCloseSubmitting: Ref<boolean>
  openCreate: () => void
  openEdit: (item: AccountItem) => void
  openPartition: (parent: AccountItem) => void
  openClose: (item: AccountItem) => void
  handleAccountSubmit: (data: CreateAccountData | UpdateAccountData, id?: number) => Promise<void>
  handlePartitionSubmit: (data: AccountPartitionSubmitPayload) => Promise<void>
  submitClose: () => Promise<void>
  closeTargetOptions: ComputedRef<AccountSelectOption[]>
  closingBalance: ComputedRef<number>
  isClosingChild: ComputedRef<boolean>
  isClosingLiability: ComputedRef<boolean>
  closingParentName: ComputedRef<string | null>
  showOptionalTransfer: ComputedRef<boolean>
  rootAssetAccounts: ComputedRef<AccountItem[]>
  rootLiabilityAccounts: ComputedRef<AccountItem[]>
  getChildren: (parentId: number) => AccountItem[]
  totalAssets: ComputedRef<number>
  totalLiabilities: ComputedRef<number>
  netWorth: ComputedRef<number>
}

export function useFinanceAccountPageFlow(): UseFinanceAccountPageFlowReturn {
  const {
    list,
    isLoading,
    loadError,
    fetchData,
    createAccount,
    createChildAccountWithTransfer,
    updateAccount,
    closeAccount,
  } = useFinanceAccounts({ fetchListOnMount: true })
  const { amountHidden, maskAmount } = useFinancePrivacy()

  const showDialog = ref(false)
  const showPartitionDialog = ref(false)
  const showCloseDialog = ref(false)
  const editingItem = ref<AccountItem | null>(null)
  const parentForPartition = ref<AccountItem | null>(null)
  const closingItem = ref<AccountItem | null>(null)
  const closeTransferTargetId = ref<number | null>(null)
  const isSubmitting = ref(false)
  const isPartitionSubmitting = ref(false)
  const isCloseSubmitting = ref(false)

  // 每次開啟／關閉對話框都算一個新的「世代」：送出等待期間使用者若關閉並重開（甚至對別的帳戶開新表單），
  // 舊請求的成功 handler 不能關掉新對話框或清掉使用者剛輸入的內容（M-014）。flush: 'sync' 讓送出當下
  // 擷取的世代已包含剛剛的開關動作。
  let accountDialogGeneration = 0
  let partitionDialogGeneration = 0
  let closeDialogGeneration = 0
  watch(showDialog, () => (accountDialogGeneration += 1), { flush: 'sync' })
  watch(showPartitionDialog, () => (partitionDialogGeneration += 1), { flush: 'sync' })
  watch(showCloseDialog, () => (closeDialogGeneration += 1), { flush: 'sync' })

  const openCreate = (): void => {
    accountDialogGeneration += 1
    editingItem.value = null
    showDialog.value = true
  }

  const openEdit = (item: AccountItem): void => {
    accountDialogGeneration += 1
    editingItem.value = item
    showDialog.value = true
  }

  const openPartition = (parent: AccountItem): void => {
    partitionDialogGeneration += 1
    parentForPartition.value = parent
    showPartitionDialog.value = true
  }

  const handleAccountSubmit = async (
    data: CreateAccountData | UpdateAccountData,
    id?: number,
  ): Promise<void> => {
    if (isSubmitting.value) return

    isSubmitting.value = true
    const generation = accountDialogGeneration
    try {
      let success = false
      if (id !== undefined) {
        success = await updateAccount(id, data as UpdateAccountData)
      } else {
        success = await createAccount(data as CreateAccountData)
      }
      if (success) {
        await fetchData()
        if (generation !== accountDialogGeneration) return
        showDialog.value = false
        editingItem.value = null
      }
    } catch (error) {
      // 本機儲存（IndexedDB）reject 等非預期錯誤：顯示失敗並保留 Dialog 供重試（L-011）
      showUnexpectedErrorToast(error, '帳戶儲存失敗')
    } finally {
      isSubmitting.value = false
    }
  }

  const handlePartitionSubmit = async (data: AccountPartitionSubmitPayload): Promise<void> => {
    if (!parentForPartition.value || isPartitionSubmitting.value) return

    isPartitionSubmitting.value = true
    const generation = partitionDialogGeneration
    try {
      const success = await createChildAccountWithTransfer({
        parent: parentForPartition.value,
        name: data.name,
        note: data.note,
        allocateAmount: data.allocateAmount,
      })
      if (success) {
        await fetchData()
        if (generation !== partitionDialogGeneration) return
        showPartitionDialog.value = false
        parentForPartition.value = null
      }
    } catch (error) {
      showUnexpectedErrorToast(error, '分割子帳失敗')
    } finally {
      isPartitionSubmitting.value = false
    }
  }

  const closeTargetOptions = computed(() => {
    if (!closingItem.value) return []
    const options = buildBookableAccountOptions(list.value).filter(
      (opt) => opt.id !== closingItem.value?.id,
    )
    if (closingItem.value.account_nature === 'liability') {
      const liabilityIds = new Set(
        filterBookableAccounts(list.value)
          .filter((a) => a.account_nature === 'liability')
          .map((a) => a.id),
      )
      return options.filter((opt) => liabilityIds.has(opt.id))
    }
    return options
  })

  const closingBalance = computed(() => Number(closingItem.value?.current_balance ?? 0))
  const isClosingChild = computed(() => closingItem.value?.parent_id != null)
  const isClosingLiability = computed(() => closingItem.value?.account_nature === 'liability')
  const closingParentName = computed(() => {
    const parentId = closingItem.value?.parent_id
    if (parentId == null) return null
    return list.value.find((a) => a.id === parentId)?.name ?? null
  })
  const showOptionalTransfer = computed(() => !isClosingChild.value && closingBalance.value > 0)

  const openClose = (item: AccountItem): void => {
    closeDialogGeneration += 1
    closingItem.value = item
    closeTransferTargetId.value = null
    showCloseDialog.value = true
  }

  const submitClose = async (): Promise<void> => {
    if (!closingItem.value || isCloseSubmitting.value) return

    isCloseSubmitting.value = true
    const generation = closeDialogGeneration
    try {
      const target =
        !isClosingChild.value && closeTransferTargetId.value != null
          ? closeTransferTargetId.value
          : undefined
      const success = await closeAccount(closingItem.value.id, target)
      if (success) {
        if (generation !== closeDialogGeneration) return
        showCloseDialog.value = false
        closingItem.value = null
        closeTransferTargetId.value = null
      }
    } catch (error) {
      showUnexpectedErrorToast(error, '結束封存失敗')
    } finally {
      isCloseSubmitting.value = false
    }
  }

  const rootAssetAccounts = computed(() =>
    filterRootAccounts(list.value).filter((a) => a.account_nature === 'asset'),
  )
  const rootLiabilityAccounts = computed(() =>
    filterRootAccounts(list.value).filter((a) => a.account_nature === 'liability'),
  )

  const getChildren = (parentId: number): AccountItem[] => getChildAccounts(list.value, parentId)

  const totalAssets = computed(() => sumFamilyBalancesByNature(list.value, 'asset'))
  const totalLiabilities = computed(() => sumFamilyBalancesByNature(list.value, 'liability'))
  const netWorth = computed(() => roundHalfUp(totalAssets.value - totalLiabilities.value, 2))

  return {
    list,
    isLoading,
    loadError,
    fetchData,
    amountHidden,
    maskAmount,
    showDialog,
    showPartitionDialog,
    showCloseDialog,
    editingItem,
    parentForPartition,
    closingItem,
    closeTransferTargetId,
    isSubmitting,
    isPartitionSubmitting,
    isCloseSubmitting,
    openCreate,
    openEdit,
    openPartition,
    openClose,
    handleAccountSubmit,
    handlePartitionSubmit,
    submitClose,
    closeTargetOptions,
    closingBalance,
    isClosingChild,
    isClosingLiability,
    closingParentName,
    showOptionalTransfer,
    rootAssetAccounts,
    rootLiabilityAccounts,
    getChildren,
    totalAssets,
    totalLiabilities,
    netWorth,
  }
}
