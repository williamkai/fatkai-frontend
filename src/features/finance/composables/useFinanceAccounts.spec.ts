import 'fake-indexeddb/auto'

import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { defineComponent, h, reactive, ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { SystemModuleCode } from '@/core/types'
import { useAuthStore } from '@/stores/auth'
import { useSyncSettingsStore } from '@/stores/syncSettings'
import type { AccountItem } from '../types'
import { createAccountPayload, createFinanceAccount } from '../test/fixtures'
import { useFinanceAccounts, type UseFinanceAccountsReturn } from './useFinanceAccounts'

const mocks = vi.hoisted(() => ({
  close: vi.fn(),
  create: vi.fn(),
  error: vi.fn(),
  fetchData: vi.fn(),
  partition: vi.fn(),
  showComposableApiErrorToast: vi.fn(),
  success: vi.fn(),
  update: vi.fn(),
  useBaseList: vi.fn(),
}))

vi.mock('@/core/offline/useLocalMirrorPreference', () => ({
  useLocalMirrorPreference: () => ({ shouldUseLocalMirror: { value: false } }),
}))

vi.mock('@/composables/useBaseList', () => ({
  useBaseList: mocks.useBaseList,
}))

vi.mock('../api', () => ({
  financeAccountAPI: {
    close: mocks.close,
    create: mocks.create,
    delete: vi.fn(),
    list: vi.fn(),
    partition: mocks.partition,
    update: mocks.update,
  },
}))

vi.mock('@/core/ui/appErrorFeedback', () => ({
  showComposableApiErrorToast: mocks.showComposableApiErrorToast,
}))

vi.mock('element-plus', () => ({
  ElMessage: {
    error: mocks.error,
    success: mocks.success,
  },
}))

interface MountedFinanceAccounts {
  state: UseFinanceAccountsReturn
  unmount: () => void
}

function mountFinanceAccounts(
  accounts: AccountItem[] = [createFinanceAccount()],
  fetchListOnMount = false,
): MountedFinanceAccounts {
  mocks.useBaseList.mockReturnValue({
    fetchData: mocks.fetchData,
    isLoading: ref(false),
    list: ref(accounts),
    queryParams: reactive({ page: 1, per_page: 100 }),
  })
  let captured: UseFinanceAccountsReturn | null = null
  const wrapper = mount(
    defineComponent({
      setup() {
        captured = useFinanceAccounts({ fetchListOnMount })
        return () => h('div')
      },
    }),
  )
  if (!captured) throw new Error('Finance Accounts composable was not created')
  return {
    state: captured,
    unmount: () => wrapper.unmount(),
  }
}

describe('useFinanceAccounts', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    setActivePinia(createPinia())
    // 這份測試專門測「已同步」路徑（既有 useBaseList 行為）；Local-Only 分支另有 offline/ 底下的測試覆蓋。
    useAuthStore().loginSuccess({
      user: {
        id: 1,
        user_uuid: 'u-1',
        username: 'demo',
        role_name: 'user',
        nickname: null,
        gender: 'M',
        active_modules: [SystemModuleCode.FINANCE],
      },
    } as never)
    useSyncSettingsStore().setSyncEnabled(SystemModuleCode.FINANCE, true)
    mocks.close.mockResolvedValue({ result: true, data: undefined })
    mocks.create.mockResolvedValue({ result: true, data: createFinanceAccount() })
    mocks.fetchData.mockResolvedValue(undefined)
    mocks.partition.mockResolvedValue({ result: true, data: createFinanceAccount() })
    mocks.update.mockResolvedValue({ result: true, data: createFinanceAccount() })
  })

  it('只在明確啟用 fetchListOnMount 時自動載入，並建立 leaf／bookable 清單', async () => {
    const accounts = [
      createFinanceAccount({ id: 1, is_leaf: false }),
      createFinanceAccount({ id: 2, parent_id: 1, is_leaf: true }),
      createFinanceAccount({ id: 3, is_bookable: false }),
    ]
    const { state, unmount } = mountFinanceAccounts(accounts, true)
    await flushPromises()

    expect(mocks.fetchData).toHaveBeenCalledTimes(1)
    expect(state.leafAccounts.value.map((account) => account.id)).toEqual([2])
    expect(state.bookableAccounts.value.map((account) => account.id)).toEqual([1, 2])
    unmount()
  })

  it('新增與更新成功時回傳 true 並由 composable 顯示單一成功訊息', async () => {
    const { state, unmount } = mountFinanceAccounts()
    const createPayload = createAccountPayload()

    await expect(state.createAccount(createPayload)).resolves.toBe(true)
    await expect(state.updateAccount(1, { name: '主要帳戶' })).resolves.toBe(true)

    expect(mocks.create).toHaveBeenCalledWith(createPayload)
    expect(mocks.update).toHaveBeenCalledWith(1, { name: '主要帳戶' })
    expect(mocks.success).toHaveBeenNthCalledWith(1, '帳戶新增成功')
    expect(mocks.success).toHaveBeenNthCalledWith(2, '帳戶更新成功')
    expect(mocks.fetchData).not.toHaveBeenCalled()
    unmount()
  })

  it('新增或更新失敗時回傳 false 並保留各自 fallback', async () => {
    const createError = new Error('Create failed')
    const updateError = new Error('Update failed')
    mocks.create.mockRejectedValueOnce(createError)
    mocks.update.mockRejectedValueOnce(updateError)
    const { state, unmount } = mountFinanceAccounts()

    await expect(state.createAccount(createAccountPayload())).resolves.toBe(false)
    await expect(state.updateAccount(1, { note: '重試資料' })).resolves.toBe(false)

    expect(mocks.showComposableApiErrorToast).toHaveBeenNthCalledWith(
      1,
      createError,
      '帳戶新增失敗',
    )
    expect(mocks.showComposableApiErrorToast).toHaveBeenNthCalledWith(
      2,
      updateError,
      '帳戶更新失敗',
    )
    unmount()
  })

  it.each([
    ['5000', '5000', '子帳建立並撥款成功'],
    ['0', undefined, '子帳建立成功'],
    ['invalid', undefined, '子帳建立成功'],
  ] as const)(
    '子帳 allocateAmount=%s 時只傳送有效正數撥款',
    async (allocateAmount, expectedAllocate, message) => {
      const parent = createFinanceAccount({ id: 7, is_leaf: false })
      const { state, unmount } = mountFinanceAccounts([parent])

      await expect(
        state.createChildAccountWithTransfer({
          parent,
          name: '旅遊基金',
          note: '日本',
          allocateAmount,
        }),
      ).resolves.toBe(true)

      expect(mocks.partition).toHaveBeenCalledWith(7, {
        name: '旅遊基金',
        note: '日本',
        allocate_amount: expectedAllocate,
      })
      expect(mocks.success).toHaveBeenCalledWith(message)
      unmount()
    },
  )

  it('封存成功後刷新帳戶，並傳送可選轉移目標', async () => {
    const { state, unmount } = mountFinanceAccounts()

    await expect(state.closeAccount(1, 2)).resolves.toBe(true)

    expect(mocks.close).toHaveBeenCalledWith(1, {
      transfer_to_account_id: 2,
    })
    expect(mocks.success).toHaveBeenCalledWith('帳戶已結束並封存')
    expect(mocks.fetchData).toHaveBeenCalledTimes(1)
    unmount()
  })

  it('封存失敗時不刷新且可由呼叫端重試', async () => {
    const error = new Error('Close failed')
    mocks.close.mockRejectedValueOnce(error)
    const { state, unmount } = mountFinanceAccounts()

    await expect(state.closeAccount(1)).resolves.toBe(false)

    expect(mocks.fetchData).not.toHaveBeenCalled()
    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(error, '結束封存失敗')
    unmount()
  })

  it('四種帳戶 mutation 的 result=false 均回傳 false，不刷新且不誤報成功', async () => {
    const failed = { result: false, message: '帳戶規則拒絕', data: null }
    mocks.create.mockResolvedValueOnce(failed)
    mocks.partition.mockResolvedValueOnce(failed)
    mocks.update.mockResolvedValueOnce(failed)
    mocks.close.mockResolvedValueOnce(failed)
    const parent = createFinanceAccount({ id: 7, is_leaf: false })
    const { state, unmount } = mountFinanceAccounts([parent])

    await expect(state.createAccount(createAccountPayload())).resolves.toBe(false)
    await expect(state.createChildAccountWithTransfer({ parent, name: '子帳戶' })).resolves.toBe(
      false,
    )
    await expect(state.updateAccount(7, { name: '新名稱' })).resolves.toBe(false)
    await expect(state.closeAccount(7)).resolves.toBe(false)

    expect(mocks.error).toHaveBeenCalledTimes(4)
    expect(mocks.error).toHaveBeenCalledWith('帳戶規則拒絕')
    expect(mocks.fetchData).not.toHaveBeenCalled()
    expect(mocks.success).not.toHaveBeenCalled()
    unmount()
  })
})
