import { showComposableApiErrorToast } from '@/core/ui/appErrorFeedback'
import { confirmAndDelete } from '@/core/ui/confirmDelete'
import { financeAccountAPI } from '../api'
import type { AccountItem, CreateAccountData, UpdateAccountData } from '../types'

export interface UseFinanceAccountsOptions {
  fetchListOnMount?: boolean
}

export interface UseFinanceAccountsReturn {
  list: Ref<AccountItem[]>
  isLoading: Ref<boolean>
  fetchData: () => Promise<void>
  createAccount: (data: CreateAccountData) => Promise<boolean>
  updateAccount: (id: number, data: UpdateAccountData) => Promise<boolean>
  handleDelete: (id: number) => Promise<void>
}

export function useFinanceAccounts(options?: UseFinanceAccountsOptions): UseFinanceAccountsReturn {
  const list = ref<AccountItem[]>([])
  const isLoading = ref(false)

  const fetchData = async () => {
    isLoading.value = true
    try {
      const res = await financeAccountAPI.list()
      if (res.result) list.value = res.data.items
    } catch (error: unknown) {
      showComposableApiErrorToast(error, '帳戶載入失敗')
    } finally {
      isLoading.value = false
    }
  }

  const createAccount = async (data: CreateAccountData): Promise<boolean> => {
    try {
      await financeAccountAPI.create(data)
      ElMessage.success('帳戶新增成功')
      await fetchData()
      return true
    } catch (error: unknown) {
      showComposableApiErrorToast(error, '帳戶新增失敗')
      return false
    }
  }

  const updateAccount = async (id: number, data: UpdateAccountData): Promise<boolean> => {
    try {
      await financeAccountAPI.update(id, data)
      ElMessage.success('帳戶更新成功')
      await fetchData()
      return true
    } catch (error: unknown) {
      showComposableApiErrorToast(error, '帳戶更新失敗')
      return false
    }
  }

  const handleDelete = async (id: number) => {
    await confirmAndDelete(
      async () => {
        await financeAccountAPI.delete(id)
      },
      {
        message: '確定要封存此帳戶嗎？封存後將自列表隱藏，歷史交易仍會保留；之後可建立同名新帳戶。',
        title: '封存帳戶',
        successMessage: '帳戶已封存',
        afterSuccess: () => fetchData(),
        onError: (err) => showComposableApiErrorToast(err, '封存失敗'),
      },
    )
  }

  if (options?.fetchListOnMount === true) {
    onMounted(() => fetchData())
  }

  return { list, isLoading, fetchData, createAccount, updateAccount, handleDelete }
}
