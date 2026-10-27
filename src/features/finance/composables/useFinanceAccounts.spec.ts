import 'fake-indexeddb/auto'

import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { defineComponent, h, reactive, ref } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { offlineDb } from '@/offline/storage/db'
import { localIdFromClientUuid } from '@/offline/storage/localId'
import { SystemModuleCode } from '@/core/types'
import { useAuthStore } from '@/stores/auth'
import { useSyncSettingsStore } from '@/stores/syncSettings'
import type { FinanceAccountMirrorRecord } from '../offline/types'
import type { AccountItem } from '../types'
import { createAccountPayload, createFinanceAccount } from '../test/fixtures'
import { useFinanceAccounts, type UseFinanceAccountsReturn } from './useFinanceAccounts'

afterEach(async () => {
  vi.restoreAllMocks()
  await offlineDb.financeAccountMirror.clear()
  await offlineDb.financeGoalMirror.clear()
})

async function waitUntil(predicate: () => boolean, timeoutMs = 2000): Promise<void> {
  const start = Date.now()
  while (!predicate()) {
    if (Date.now() - start > timeoutMs) throw new Error('waitUntil: condition never became true')
    await flushPromises()
  }
}

function accountMirrorRow(
  overrides: Partial<FinanceAccountMirrorRecord> = {},
): FinanceAccountMirrorRecord {
  return {
    clientUuid: 'c-1',
    serverId: 9,
    name: '同步後帳戶',
    accountType: 'bank',
    accountNature: 'asset',
    currency: 'TWD',
    initialBalance: 1000,
    currentBalance: 1000,
    note: null,
    creditCardSettings: null,
    isClosed: false,
    syncStatus: 'synced',
    ...overrides,
  }
}

const mocks = vi.hoisted(() => ({
  syncGoalFromServer: vi.fn(),
  close: vi.fn(),
  create: vi.fn(),
  error: vi.fn(),
  fetchData: vi.fn(),
  getById: vi.fn(),
  partition: vi.fn(),
  reactivate: vi.fn(),
  showComposableApiErrorToast: vi.fn(),
  success: vi.fn(),
  update: vi.fn(),
  useBaseList: vi.fn(),
  warning: vi.fn(),
  // 純物件（非 Vue ref）：mount 前設定初始值即可，見 useLocalMirrorPreference.spec.ts 的同類註解。
  shouldUseLocalMirror: { value: false },
}))

vi.mock('@/offline/mode/useLocalMirrorPreference', () => ({
  useLocalMirrorPreference: () => ({ shouldUseLocalMirror: mocks.shouldUseLocalMirror }),
}))
vi.mock('@/core/device/useIsPwaStandalone', () => ({
  useIsPwaStandalone: () => ({ isPwaStandalone: { value: true } }),
}))

vi.mock('@/composables/useBaseList', () => ({
  useBaseList: mocks.useBaseList,
}))

vi.mock('../api', () => ({
  financeAccountAPI: {
    close: mocks.close,
    create: mocks.create,
    delete: vi.fn(),
    getById: mocks.getById,
    list: vi.fn(),
    partition: mocks.partition,
    reactivate: mocks.reactivate,
    update: mocks.update,
  },
}))

vi.mock('../offline/pullSync', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../offline/pullSync')>()),
  syncGoalFromServer: mocks.syncGoalFromServer,
}))

vi.mock('@/core/ui/appErrorFeedback', () => ({
  showComposableApiErrorToast: mocks.showComposableApiErrorToast,
}))

vi.mock('element-plus', () => ({
  ElMessage: {
    error: mocks.error,
    success: mocks.success,
    warning: mocks.warning,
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
    loadError: ref(false),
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
    // 本地優先讀取偏好（PWA standalone 等）另外在檔案底部的獨立 describe 覆蓋，這裡固定關閉。
    mocks.shouldUseLocalMirror.value = false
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
    mocks.syncGoalFromServer.mockResolvedValue(undefined)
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

describe('useFinanceAccounts（已同步 + 本地優先讀取偏好開啟，例如 PWA standalone）', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    setActivePinia(createPinia())
    mocks.shouldUseLocalMirror.value = true
    await offlineDb.financeAccountMirror.clear()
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
  })

  it('讀取改走本地鏡像 liveQuery，不呼叫 useBaseList 的 fetchData', async () => {
    await offlineDb.financeAccountMirror.put(accountMirrorRow())
    const { state, unmount } = mountFinanceAccounts([], true)

    await waitUntil(() => state.list.value.length > 0)

    expect(state.list.value[0]?.name).toBe('同步後帳戶')
    expect(mocks.fetchData).not.toHaveBeenCalled()
    unmount()
  })

  it('已封存的帳戶不出現在畫面列表，對齊線上模式一般 list 端點的行為', async () => {
    await offlineDb.financeAccountMirror.put(accountMirrorRow({ clientUuid: 'c-open' }))
    await offlineDb.financeAccountMirror.put(
      accountMirrorRow({ clientUuid: 'c-closed', name: '已封存帳戶', isClosed: true }),
    )
    const { state, unmount } = mountFinanceAccounts([], true)

    await waitUntil(() => state.list.value.length > 0)

    expect(state.list.value.map((a) => a.name)).toEqual(['同步後帳戶'])
    unmount()
  })

  it('新增成功後直接把 API 回應寫入本機鏡像，不打額外的重抓/同步 API', async () => {
    mocks.create.mockResolvedValue({
      result: true,
      data: createFinanceAccount({ id: 9, client_uuid: 'server-created-1' }),
    })
    const { state, unmount } = mountFinanceAccounts()

    await expect(state.createAccount(createAccountPayload())).resolves.toBe(true)

    const stored = await offlineDb.financeAccountMirror.get('server-created-1')
    expect(stored?.syncStatus).toBe('synced')
    expect(stored?.serverId).toBe(9)
    expect(mocks.fetchData).not.toHaveBeenCalled()
    unmount()
  })

  it('更新成功後直接把 API 回應寫入本機鏡像', async () => {
    await offlineDb.financeAccountMirror.put(accountMirrorRow({ clientUuid: 'c-9', serverId: 9 }))
    mocks.update.mockResolvedValue({
      result: true,
      data: createFinanceAccount({ id: 9, client_uuid: 'c-9', name: '新名稱' }),
    })
    const { state, unmount } = mountFinanceAccounts()

    // list 給的是 clientUuid 雜湊出的合成 id（見 mirrorToItem），不是真正的伺服器 id 9，
    // updateAccount 內部要先換回 9 才能打 API。
    const localId = localIdFromClientUuid('c-9')
    await expect(state.updateAccount(localId, { name: '新名稱' })).resolves.toBe(true)

    expect(mocks.update).toHaveBeenCalledWith(9, { name: '新名稱' })
    expect((await offlineDb.financeAccountMirror.get('c-9'))?.name).toBe('新名稱')
    unmount()
  })

  it('API 新增成功但本機鏡像寫入 reject：仍回傳成功並提示稍後同步，不讓使用者重送', async () => {
    mocks.create.mockResolvedValue({
      result: true,
      data: createFinanceAccount({ id: 9, client_uuid: 'server-created-2' }),
    })
    vi.spyOn(offlineDb.financeAccountMirror, 'put').mockRejectedValueOnce(
      new Error('QuotaExceeded'),
    )
    vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const { state, unmount } = mountFinanceAccounts()

    await expect(state.createAccount(createAccountPayload())).resolves.toBe(true)

    expect(mocks.warning).toHaveBeenCalledWith('已儲存，但本機資料尚未更新，稍後同步後會顯示')
    expect(mocks.showComposableApiErrorToast).not.toHaveBeenCalled()
    vi.restoreAllMocks()
    unmount()
  })

  describe('線上更新的延遲回應不可蓋掉較新的狀態，也不可讓已刪除的列復活', () => {
    function deferredUpdate(): { resolve: (name: string) => void } {
      let resolveResponse: (value: unknown) => void = () => undefined
      mocks.update.mockReturnValueOnce(
        new Promise((resolve) => {
          resolveResponse = resolve
        }),
      )
      return {
        resolve: (name: string) =>
          resolveResponse({
            result: true,
            data: createFinanceAccount({ id: 9, client_uuid: 'c-9', name }),
          }),
      }
    }

    it('更新回應等待期間這一列被刪除：回應晚到時不會把列寫回鏡像', async () => {
      await offlineDb.financeAccountMirror.put(accountMirrorRow({ clientUuid: 'c-9', serverId: 9 }))
      const response = deferredUpdate()
      const { state, unmount } = mountFinanceAccounts()

      const updating = state.updateAccount(localIdFromClientUuid('c-9'), { name: '舊請求的名稱' })
      await vi.waitFor(() => expect(mocks.update).toHaveBeenCalled())
      await offlineDb.financeAccountMirror.delete('c-9')
      response.resolve('舊請求的名稱')
      await updating

      expect(await offlineDb.financeAccountMirror.get('c-9')).toBeUndefined()
      unmount()
    })

    it('更新請求尚未回應時又送出封存：更新的回應晚到不會把已封存的帳戶寫回成使用中', async () => {
      await offlineDb.financeAccountMirror.put(accountMirrorRow({ clientUuid: 'c-9', serverId: 9 }))
      const response = deferredUpdate()
      mocks.close.mockResolvedValue({ result: true, data: null })
      const { state, unmount } = mountFinanceAccounts()

      const updating = state.updateAccount(localIdFromClientUuid('c-9'), { name: '舊請求的名稱' })
      await vi.waitFor(() => expect(mocks.update).toHaveBeenCalled())
      await state.closeAccount(localIdFromClientUuid('c-9'))
      response.resolve('舊請求的名稱')
      await updating

      expect(await offlineDb.financeAccountMirror.get('c-9')).toMatchObject({ isClosed: true })
      unmount()
    })

    it('兩個更新請求亂序回應：較舊請求的回應不會蓋掉較新請求的結果', async () => {
      await offlineDb.financeAccountMirror.put(accountMirrorRow({ clientUuid: 'c-9', serverId: 9 }))
      const first = deferredUpdate()
      const second = deferredUpdate()
      const { state, unmount } = mountFinanceAccounts()

      const firstUpdate = state.updateAccount(localIdFromClientUuid('c-9'), { name: '第一次' })
      await vi.waitFor(() => expect(mocks.update).toHaveBeenCalledTimes(1))
      const secondUpdate = state.updateAccount(localIdFromClientUuid('c-9'), { name: '第二次' })
      await vi.waitFor(() => expect(mocks.update).toHaveBeenCalledTimes(2))
      second.resolve('第二次')
      await secondUpdate
      first.resolve('第一次')
      await firstUpdate

      expect((await offlineDb.financeAccountMirror.get('c-9'))?.name).toBe('第二次')
      unmount()
    })
  })

  describe('鏡像模式下的合成 id 必須全部換成伺服器 id 才能打 API', () => {
    it('封存並轉移餘額：轉入帳戶的合成 id 也要換回伺服器 id', async () => {
      await offlineDb.financeAccountMirror.put(accountMirrorRow({ clientUuid: 'c-9', serverId: 9 }))
      await offlineDb.financeAccountMirror.put(
        accountMirrorRow({ clientUuid: 'c-12', serverId: 12, name: '轉入帳戶' }),
      )
      mocks.close.mockResolvedValue({ result: true, data: null })
      const { state, unmount } = mountFinanceAccounts()

      await expect(
        state.closeAccount(localIdFromClientUuid('c-9'), localIdFromClientUuid('c-12')),
      ).resolves.toBe(true)

      expect(mocks.close).toHaveBeenCalledWith(9, { transfer_to_account_id: 12 })
      unmount()
    })

    it('鏡像模式關帳成功後立刻拉一次 Goal；拉取失敗不影響關帳結果', async () => {
      await offlineDb.financeAccountMirror.put(accountMirrorRow({ clientUuid: 'c-9', serverId: 9 }))
      mocks.close.mockResolvedValue({ result: true, data: null })
      const { state, unmount } = mountFinanceAccounts()

      await expect(state.closeAccount(localIdFromClientUuid('c-9'))).resolves.toBe(true)
      expect(mocks.syncGoalFromServer).toHaveBeenCalledTimes(1)

      await offlineDb.financeAccountMirror.put(
        accountMirrorRow({ clientUuid: 'c-10', serverId: 10 }),
      )
      mocks.syncGoalFromServer.mockRejectedValueOnce(new Error('goal sync down'))
      await expect(state.closeAccount(localIdFromClientUuid('c-10'))).resolves.toBe(true)
      unmount()
    })

    it('封存轉移的目標帳戶尚未同步（無伺服器 id）：回傳 false 且不打 API', async () => {
      await offlineDb.financeAccountMirror.put(accountMirrorRow({ clientUuid: 'c-9', serverId: 9 }))
      await offlineDb.financeAccountMirror.put(
        accountMirrorRow({ clientUuid: 'c-new', serverId: null, name: '尚未同步' }),
      )
      const { state, unmount } = mountFinanceAccounts()

      await expect(
        state.closeAccount(localIdFromClientUuid('c-9'), localIdFromClientUuid('c-new')),
      ).resolves.toBe(false)

      expect(mocks.close).not.toHaveBeenCalled()
      expect(mocks.error).toHaveBeenCalled()
      unmount()
    })

    it('子帳分割：父帳戶的合成 id 要換回伺服器 id', async () => {
      await offlineDb.financeAccountMirror.put(accountMirrorRow({ clientUuid: 'c-7', serverId: 7 }))
      const parent = createFinanceAccount({ id: localIdFromClientUuid('c-7'), is_leaf: false })
      const { state, unmount } = mountFinanceAccounts()

      await expect(
        state.createChildAccountWithTransfer({
          parent,
          name: '旅遊基金',
          allocateAmount: '0',
        }),
      ).resolves.toBe(true)

      expect(mocks.partition).toHaveBeenCalledWith(7, expect.anything())
      unmount()
    })

    it('分割成功後子帳寫入鏡像、父帳餘額更新，清單立即呈現父子階層', async () => {
      await offlineDb.financeAccountMirror.put(
        accountMirrorRow({ clientUuid: 'c-7', serverId: 7, currentBalance: 1000 }),
      )
      mocks.partition.mockResolvedValue({
        result: true,
        data: createFinanceAccount({
          id: 8,
          client_uuid: 'c-8',
          name: '旅遊基金',
          parent_id: 7,
          current_balance: 300,
        }),
      })
      mocks.getById.mockResolvedValue({
        result: true,
        data: createFinanceAccount({ id: 7, client_uuid: 'c-7', current_balance: 700 }),
      })
      const parentLocalId = localIdFromClientUuid('c-7')
      const { state, unmount } = mountFinanceAccounts([], true)
      await waitUntil(() => state.list.value.length > 0)

      await expect(
        state.createChildAccountWithTransfer({
          parent: createFinanceAccount({ id: parentLocalId }),
          name: '旅遊基金',
          allocateAmount: '300',
        }),
      ).resolves.toBe(true)
      await waitUntil(
        () =>
          state.list.value.length === 2 &&
          state.list.value.find((item) => item.client_uuid === 'c-7')?.current_balance === 700,
      )

      const parent = state.list.value.find((item) => item.client_uuid === 'c-7')
      const child = state.list.value.find((item) => item.client_uuid === 'c-8')
      expect(parent?.is_leaf).toBe(false)
      expect(parent?.current_balance).toBe(700)
      expect(parent?.children_balance_sum).toBe(300)
      expect(parent?.family_balance).toBe(1000)
      expect(parent?.children.map((c) => c.name)).toEqual(['旅遊基金'])
      expect(child?.parent_id).toBe(parentLocalId)
      expect(state.leafAccounts.value.map((item) => item.client_uuid)).toEqual(['c-8'])
      unmount()
    })

    it('已封存的子帳不計入父帳的 children／family_balance，父帳回到葉子', async () => {
      await offlineDb.financeAccountMirror.put(
        accountMirrorRow({ clientUuid: 'c-7', serverId: 7, currentBalance: 500 }),
      )
      await offlineDb.financeAccountMirror.put(
        accountMirrorRow({
          clientUuid: 'c-8',
          serverId: 8,
          parentServerId: 7,
          currentBalance: 300,
          isClosed: true,
        }),
      )
      const { state, unmount } = mountFinanceAccounts([], true)

      await waitUntil(() => state.list.value.length > 0)

      const parent = state.list.value[0]
      expect(state.list.value).toHaveLength(1)
      expect(parent?.is_leaf).toBe(true)
      expect(parent?.family_balance).toBe(500)
      expect(parent?.children).toEqual([])
      unmount()
    })

    it('子帳分割：父帳戶尚未同步（無伺服器 id）：回傳 false 且不打 API', async () => {
      await offlineDb.financeAccountMirror.put(
        accountMirrorRow({ clientUuid: 'c-new', serverId: null }),
      )
      const parent = createFinanceAccount({
        id: localIdFromClientUuid('c-new'),
        is_leaf: false,
      })
      const { state, unmount } = mountFinanceAccounts()

      await expect(
        state.createChildAccountWithTransfer({
          parent,
          name: '旅遊基金',
          allocateAmount: '0',
        }),
      ).resolves.toBe(false)

      expect(mocks.partition).not.toHaveBeenCalled()
      unmount()
    })
  })

  it('更新時若合成 id 對應不到已同步的本地帳戶，回傳 false 且不打 API', async () => {
    const { state, unmount } = mountFinanceAccounts()

    await expect(state.updateAccount(999999, { name: '新名稱' })).resolves.toBe(false)

    expect(mocks.update).not.toHaveBeenCalled()
    unmount()
  })
})

describe('useFinanceAccounts（Local-Only 模式）', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    setActivePinia(createPinia())
    mocks.shouldUseLocalMirror.value = false
    await offlineDb.financeAccountMirror.clear()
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
    // 使用者主動關閉同步 → local_only_by_choice，isLocalOnly 為 true
    useSyncSettingsStore().setSyncEnabled(SystemModuleCode.FINANCE, false)
  })

  it('封存時若指定轉入帳戶，明確提示本機模式不支援，不悄悄跳過轉帳卻顯示成功', async () => {
    await offlineDb.financeAccountMirror.put(
      accountMirrorRow({ clientUuid: 'c-1', serverId: null, syncStatus: 'pending_create' }),
    )
    await offlineDb.financeAccountMirror.put(
      accountMirrorRow({
        clientUuid: 'c-2',
        serverId: null,
        syncStatus: 'pending_create',
        name: '目標帳戶',
      }),
    )
    const { state, unmount } = mountFinanceAccounts([], true)
    const closingId = localIdFromClientUuid('c-1')
    const targetId = localIdFromClientUuid('c-2')

    await expect(state.closeAccount(closingId, targetId)).resolves.toBe(false)

    expect(mocks.warning).toHaveBeenCalledWith(
      expect.stringContaining('本機模式尚不支援封存時轉帳'),
    )
    expect(mocks.success).not.toHaveBeenCalled()
    expect(await offlineDb.financeAccountMirror.get('c-1')).toMatchObject({ isClosed: false })
    unmount()
  })

  it('封存時未指定轉入帳戶，正常封存成功（不受轉帳限制影響）', async () => {
    await offlineDb.financeAccountMirror.put(
      accountMirrorRow({ clientUuid: 'c-1', serverId: null, syncStatus: 'pending_create' }),
    )
    const { state, unmount } = mountFinanceAccounts([], true)
    const closingId = localIdFromClientUuid('c-1')

    await expect(state.closeAccount(closingId)).resolves.toBe(true)

    expect(await offlineDb.financeAccountMirror.get('c-1')).toMatchObject({ isClosed: true })
    unmount()
  })

  it('Local-Only 新增帳戶：初始餘額含千分位或非法格式時拒絕入庫，不寫入 NaN', async () => {
    const { state, unmount } = mountFinanceAccounts([], true)

    for (const bad of ['1,000', 'Infinity', '1e3', '10.005']) {
      await expect(
        state.createAccount({ name: `帳戶${bad}`, account_type: 'bank', initial_balance: bad }),
      ).resolves.toBe(false)
    }

    expect(mocks.error).toHaveBeenCalledWith(expect.stringContaining('金額格式不正確'))
    expect(await offlineDb.financeAccountMirror.count()).toBe(0)
    unmount()
  })

  it('Local-Only 新增帳戶拒絕負的初始餘額，不入庫', async () => {
    const { state, unmount } = mountFinanceAccounts([], true)

    await expect(
      state.createAccount({ name: '負餘額', account_type: 'bank', initial_balance: '-100' }),
    ).resolves.toBe(false)

    expect(mocks.error).toHaveBeenCalledWith(expect.stringContaining('金額格式不正確'))
    expect(await offlineDb.financeAccountMirror.count()).toBe(0)
    unmount()
  })

  it('Local-Only 新增帳戶：合法金額正常入庫', async () => {
    const { state, unmount } = mountFinanceAccounts([], true)

    await expect(
      state.createAccount({ name: '現金', account_type: 'cash', initial_balance: '1000.5' }),
    ).resolves.toBe(true)

    const rows = await offlineDb.financeAccountMirror.toArray()
    expect(rows).toHaveLength(1)
    expect(rows[0]).toMatchObject({ initialBalance: 1000.5 })
    unmount()
  })

  it('封存與連動移除目標同成同敗——目標清理失敗時帳戶也不會被封存', async () => {
    await offlineDb.financeAccountMirror.put(
      accountMirrorRow({ clientUuid: 'c-1', serverId: null, syncStatus: 'pending_create' }),
    )
    await offlineDb.financeGoalMirror.put({
      clientUuid: 'g-1',
      serverId: null,
      name: '旅遊基金',
      targetAmount: 1000,
      linkedAccountClientUuid: 'c-1',
      targetDate: null,
      note: null,
      status: 'active',
      syncStatus: 'pending_create',
    })
    const { state, unmount } = mountFinanceAccounts([], true)
    vi.spyOn(offlineDb.financeGoalMirror, 'delete').mockRejectedValueOnce(
      new Error('QuotaExceeded'),
    )

    await expect(state.closeAccount(localIdFromClientUuid('c-1'))).rejects.toThrow('QuotaExceeded')

    expect(await offlineDb.financeAccountMirror.get('c-1')).toMatchObject({ isClosed: false })
    expect(await offlineDb.financeGoalMirror.get('g-1')).toBeDefined()
    vi.restoreAllMocks()
    unmount()
  })
})

describe('useFinanceAccounts 的信用卡、本機更新與重新啟用', () => {
  beforeEach(async () => {
    vi.clearAllMocks()
    setActivePinia(createPinia())
    mocks.shouldUseLocalMirror.value = false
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
    useSyncSettingsStore().setSyncEnabled(SystemModuleCode.FINANCE, false)
  })

  it('本機新增預設零餘額，拒絕重名並明確拒絕子帳分割', async () => {
    const { state, unmount } = mountFinanceAccounts()
    await expect(state.createAccount({ name: '零錢', account_type: 'cash' })).resolves.toBe(true)
    const row = (await offlineDb.financeAccountMirror.toArray())[0]
    expect(row).toMatchObject({
      initialBalance: 0,
      currentBalance: 0,
      currency: 'TWD',
      accountNature: 'asset',
      note: null,
      creditCardSettings: null,
    })
    await expect(state.createAccount({ name: '零錢', account_type: 'cash' })).resolves.toBe(false)
    expect(mocks.error).toHaveBeenCalledWith('已有名稱為「零錢」的帳戶')
    await expect(
      state.createChildAccountWithTransfer({ parent: createFinanceAccount(), name: '子帳' }),
    ).resolves.toBe(false)
    expect(mocks.warning).toHaveBeenCalledWith('本機模式尚不支援子帳戶分割，請先於設定頁開啟同步')
    expect(await offlineDb.financeAccountMirror.count()).toBe(1)
    expect(mocks.create).not.toHaveBeenCalled()
    expect(mocks.partition).not.toHaveBeenCalled()
    unmount()
  })

  it.each([null, '', '50000.25'])(
    '本機信用卡信用額度 %s 正規化後顯示，更新可保留或清除設定',
    async (creditLimit: string | null) => {
      const { state, unmount } = mountFinanceAccounts([], true)
      await expect(
        state.createAccount({
          name: '信用卡',
          account_type: 'credit_card',
          account_nature: 'liability',
          currency: 'USD',
          note: '卡片',
          credit_card_settings: { credit_limit: creditLimit, billing_day: 10, payment_due_day: 25 },
        }),
      ).resolves.toBe(true)
      const row = (await offlineDb.financeAccountMirror.toArray())[0]
      if (!row) throw new Error('Expected a persisted account')
      const limit = creditLimit ? 50000.25 : null
      expect(row).toMatchObject({
        creditCardSettings: { creditLimit: limit, billingDay: 10, paymentDueDay: 25 },
        accountNature: 'liability',
        currency: 'USD',
        note: '卡片',
      })
      const id = localIdFromClientUuid(row.clientUuid)
      await waitUntil(() => state.list.value.length === 1)
      expect(state.list.value[0]?.credit_card_settings).toMatchObject({
        credit_limit: limit,
        billing_day: 10,
        payment_due_day: 25,
        default_payment_account_id: null,
      })
      await expect(state.updateAccount(id, { name: '改名', note: '' })).resolves.toBe(true)
      expect(await offlineDb.financeAccountMirror.get(row.clientUuid)).toMatchObject({
        name: '改名',
        note: '',
        creditCardSettings: { creditLimit: limit },
      })
      await expect(
        state.updateAccount(id, { credit_card_settings: { credit_limit: '0' } }),
      ).resolves.toBe(true)
      expect(
        (await offlineDb.financeAccountMirror.get(row.clientUuid))?.creditCardSettings,
      ).toEqual({ creditLimit: 0, billingDay: null, paymentDueDay: null })
      await expect(state.updateAccount(id, { credit_card_settings: null })).resolves.toBe(true)
      expect(
        (await offlineDb.financeAccountMirror.get(row.clientUuid))?.creditCardSettings,
      ).toBeNull()
      expect(state.isLoading.value).toBe(false)
      expect(state.loadError.value).toBe(false)
      unmount()
    },
  )

  it('信用額度非法時不新增、不覆寫現有設定', async () => {
    await offlineDb.financeAccountMirror.put(
      accountMirrorRow({
        creditCardSettings: { creditLimit: 1000, billingDay: 1, paymentDueDay: 15 },
      }),
    )
    const { state, unmount } = mountFinanceAccounts()
    await expect(
      state.createAccount({
        name: '新卡',
        account_type: 'credit_card',
        credit_card_settings: { credit_limit: '1,000' },
      }),
    ).resolves.toBe(false)
    await expect(
      state.updateAccount(localIdFromClientUuid('c-1'), {
        credit_card_settings: { credit_limit: '0.001' },
      }),
    ).resolves.toBe(false)
    expect((await offlineDb.financeAccountMirror.get('c-1'))?.creditCardSettings?.creditLimit).toBe(
      1000,
    )
    expect(await offlineDb.financeAccountMirror.count()).toBe(1)
    expect(mocks.error).toHaveBeenCalledTimes(2)
    expect(mocks.success).not.toHaveBeenCalled()
    unmount()
  })

  it('本機找不到帳戶時更新、封存與重新啟用均回傳 false', async () => {
    const { state, unmount } = mountFinanceAccounts()
    await expect(state.updateAccount(-999, { name: '不存在' })).resolves.toBe(false)
    await expect(state.closeAccount(-999)).resolves.toBe(false)
    await expect(state.reactivateAccount(-999)).resolves.toBe(false)
    expect(mocks.error.mock.calls).toEqual([['找不到該帳戶'], ['找不到該帳戶'], ['找不到該帳戶']])
    expect(mocks.success).not.toHaveBeenCalled()
    unmount()
  })

  it('本機重新啟用封存帳戶；同名衝突與非 Error 儲存失敗有錯誤回饋', async () => {
    await offlineDb.financeAccountMirror.put(accountMirrorRow({ isClosed: true }))
    const { state, unmount } = mountFinanceAccounts([], true)
    const id = localIdFromClientUuid('c-1')
    await expect(state.reactivateAccount(id)).resolves.toBe(true)
    await waitUntil(() => state.list.value.length === 1)
    expect(mocks.success).toHaveBeenCalledWith('帳戶已重新啟用（本機儲存，未同步）')
    await offlineDb.financeAccountMirror.update('c-1', { isClosed: true })
    await offlineDb.financeAccountMirror.put(accountMirrorRow({ clientUuid: 'c-2' }))
    await expect(state.reactivateAccount(id)).resolves.toBe(false)
    expect(mocks.error).toHaveBeenLastCalledWith('已有名稱為「同步後帳戶」的帳戶')
    await offlineDb.financeAccountMirror.delete('c-2')
    vi.spyOn(offlineDb.financeAccountMirror, 'update').mockRejectedValueOnce('storage failed')
    await expect(state.reactivateAccount(id)).resolves.toBe(false)
    expect(mocks.error).toHaveBeenLastCalledWith('帳戶重新啟用失敗')
    expect((await offlineDb.financeAccountMirror.get('c-1'))?.isClosed).toBe(true)
    unmount()
  })

  it.each([false, true])(
    '重新啟用線上帳戶（鏡像=%s）成功使用正確 ID，失敗不刷新',
    async (mirror: boolean) => {
      mocks.shouldUseLocalMirror.value = mirror
      useSyncSettingsStore().setSyncEnabled(SystemModuleCode.FINANCE, true)
      await offlineDb.financeAccountMirror.put(accountMirrorRow({ isClosed: true }))
      const { state, unmount } = mountFinanceAccounts()
      const id = mirror ? localIdFromClientUuid('c-1') : 9
      mocks.reactivate.mockResolvedValueOnce({
        result: true,
        data: createFinanceAccount({ id: 9, client_uuid: 'c-1', name: '重新啟用' }),
      })
      await expect(state.reactivateAccount(id)).resolves.toBe(true)
      expect(mocks.reactivate).toHaveBeenCalledWith(9)
      if (mirror)
        expect(await offlineDb.financeAccountMirror.get('c-1')).toMatchObject({
          isClosed: false,
          name: '重新啟用',
        })
      else expect(mocks.fetchData).toHaveBeenCalledTimes(1)
      mocks.fetchData.mockClear()
      mocks.reactivate
        .mockResolvedValueOnce({ result: false, message: '不可重啟' })
        .mockResolvedValueOnce({ result: false })
      await expect(state.reactivateAccount(id)).resolves.toBe(false)
      expect(mocks.error).toHaveBeenLastCalledWith('不可重啟')
      await expect(state.reactivateAccount(id)).resolves.toBe(false)
      expect(mocks.error).toHaveBeenLastCalledWith('帳戶重新啟用失敗')
      const error = new Error('network')
      mocks.reactivate.mockRejectedValueOnce(error)
      await expect(state.reactivateAccount(id)).resolves.toBe(false)
      expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(error, '帳戶重新啟用失敗')
      expect(mocks.fetchData).not.toHaveBeenCalled()
      unmount()
    },
  )

  it('鏡像帳戶找不到或未同步時封存、重啟不呼叫 API', async () => {
    mocks.shouldUseLocalMirror.value = true
    useSyncSettingsStore().setSyncEnabled(SystemModuleCode.FINANCE, true)
    await offlineDb.financeAccountMirror.put(accountMirrorRow({ serverId: null }))
    const { state, unmount } = mountFinanceAccounts()
    await expect(state.closeAccount(localIdFromClientUuid('c-1'))).resolves.toBe(false)
    await expect(state.reactivateAccount(-999)).resolves.toBe(false)
    expect(mocks.close).not.toHaveBeenCalled()
    expect(mocks.reactivate).not.toHaveBeenCalled()
    unmount()
  })

  it('分割成功但父帳餘額讀取失敗不誤報建立失敗', async () => {
    mocks.shouldUseLocalMirror.value = true
    useSyncSettingsStore().setSyncEnabled(SystemModuleCode.FINANCE, true)
    await offlineDb.financeAccountMirror.put(accountMirrorRow())
    mocks.partition.mockResolvedValueOnce({ result: true })
    const error = new Error('balance refresh failed')
    mocks.getById.mockRejectedValueOnce(error)
    const warning = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const { state, unmount } = mountFinanceAccounts()
    await expect(
      state.createChildAccountWithTransfer({
        parent: createFinanceAccount({ id: localIdFromClientUuid('c-1') }),
        name: '子帳',
      }),
    ).resolves.toBe(true)
    expect(mocks.success).toHaveBeenCalledWith('子帳建立成功')
    expect(warning).toHaveBeenCalledWith(expect.stringContaining('父帳餘額失敗'), error)
    expect(mocks.showComposableApiErrorToast).not.toHaveBeenCalled()
    unmount()
  })

  it('線上新增、更新、分割與封存的空文案失敗使用各自 fallback', async () => {
    useSyncSettingsStore().setSyncEnabled(SystemModuleCode.FINANCE, true)
    const { state, unmount } = mountFinanceAccounts()
    mocks.create.mockResolvedValueOnce({ result: true, data: null })
    mocks.update.mockResolvedValueOnce({ result: true, data: null })
    mocks.partition.mockResolvedValueOnce({ result: false })
    mocks.close.mockResolvedValueOnce({ result: false })
    await expect(state.createAccount(createAccountPayload())).resolves.toBe(false)
    await expect(state.updateAccount(9, {})).resolves.toBe(false)
    await expect(
      state.createChildAccountWithTransfer({ parent: createFinanceAccount(), name: '子帳' }),
    ).resolves.toBe(false)
    await expect(state.closeAccount(9)).resolves.toBe(false)
    expect(mocks.error.mock.calls.map((call: unknown[]) => call[0])).toEqual([
      '帳戶新增失敗',
      '帳戶更新失敗',
      '子帳分割失敗',
      '結束封存失敗',
    ])
    const error = new Error('network')
    mocks.partition.mockRejectedValueOnce(error)
    mocks.close.mockRejectedValueOnce(error)
    await state.createChildAccountWithTransfer({ parent: createFinanceAccount(), name: '子帳' })
    await state.closeAccount(9)
    expect(mocks.showComposableApiErrorToast.mock.calls).toEqual([
      [error, '子帳分割失敗'],
      [error, '結束封存失敗'],
    ])
    expect(mocks.success).not.toHaveBeenCalled()
    unmount()
  })
})
