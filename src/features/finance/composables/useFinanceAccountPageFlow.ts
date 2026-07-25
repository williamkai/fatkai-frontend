import type { ComputedRef, Ref } from 'vue'

import type { AccountPartitionSubmitPayload } from '../components/AccountPartitionDialog.vue'
import type { AccountItem, CreateAccountData, UpdateAccountData } from '../types'
import {
  buildBookableAccountOptions,
  filterBookableAccounts,
  filterRootAccounts,
  getChildAccounts,
  sumFamilyBalancesByNature,
  type AccountSelectOption,
} from '../utils/accountHierarchy'
import { useFinanceAccounts } from './useFinanceAccounts'
import { useFinancePrivacy } from './useFinancePrivacy'

export interface UseFinanceAccountPageFlowReturn {
  list: Ref<AccountItem[]>
  isLoading: Ref<boolean>
  amountHidden: Ref<boolean>
  toggleAmountHidden: () => void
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
    fetchData,
    createAccount,
    createChildAccountWithTransfer,
    updateAccount,
    closeAccount,
  } = useFinanceAccounts({ fetchListOnMount: true })
  const { amountHidden, toggleAmountHidden, maskAmount } = useFinancePrivacy()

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

  const openCreate = (): void => {
    editingItem.value = null
    showDialog.value = true
  }

  const openEdit = (item: AccountItem): void => {
    editingItem.value = item
    showDialog.value = true
  }

  const openPartition = (parent: AccountItem): void => {
    parentForPartition.value = parent
    showPartitionDialog.value = true
  }

  const handleAccountSubmit = async (
    data: CreateAccountData | UpdateAccountData,
    id?: number,
  ): Promise<void> => {
    if (isSubmitting.value) return

    isSubmitting.value = true
    try {
      let success = false
      if (id !== undefined) {
        success = await updateAccount(id, data as UpdateAccountData)
      } else {
        success = await createAccount(data as CreateAccountData)
      }
      if (success) {
        await fetchData()
        showDialog.value = false
        editingItem.value = null
      }
    } finally {
      isSubmitting.value = false
    }
  }

  const handlePartitionSubmit = async (data: AccountPartitionSubmitPayload): Promise<void> => {
    if (!parentForPartition.value || isPartitionSubmitting.value) return

    isPartitionSubmitting.value = true
    try {
      const success = await createChildAccountWithTransfer({
        parent: parentForPartition.value,
        name: data.name,
        note: data.note,
        allocateAmount: data.allocateAmount,
      })
      if (success) {
        await fetchData()
        showPartitionDialog.value = false
        parentForPartition.value = null
      }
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
    closingItem.value = item
    closeTransferTargetId.value = null
    showCloseDialog.value = true
  }

  const submitClose = async (): Promise<void> => {
    if (!closingItem.value || isCloseSubmitting.value) return

    isCloseSubmitting.value = true
    try {
      const target =
        !isClosingChild.value && closeTransferTargetId.value != null
          ? closeTransferTargetId.value
          : undefined
      const success = await closeAccount(closingItem.value.id, target)
      if (success) {
        showCloseDialog.value = false
        closingItem.value = null
        closeTransferTargetId.value = null
      }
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
  const netWorth = computed(() => totalAssets.value - totalLiabilities.value)

  return {
    list,
    isLoading,
    amountHidden,
    toggleAmountHidden,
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
