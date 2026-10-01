import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import piniaPluginPersistedstate from 'pinia-plugin-persistedstate'
import { defineComponent, h } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { SystemModuleCode } from '@/core/types'
import { useAuthStore } from '@/stores/auth'
import { useFinanceAccessMode, type UseFinanceAccessModeReturn } from './useFinanceAccessMode'

const mocks = vi.hoisted(() => ({
  backfillPushToServer: vi.fn(),
  pushAllPendingFinance: vi.fn(),
  success: vi.fn(),
  warning: vi.fn(),
}))

vi.mock('@/offline/mode/useLocalMirrorPreference', () => ({
  useLocalMirrorPreference: () => ({ shouldUseLocalMirror: { value: false } }),
}))
// 預設模擬 PWA standalone：這份測試涵蓋的 local_only_by_choice 情境本來就只該在 PWA 上出現，
// 非 PWA 強制 synced 的行為由 useModuleSyncMode.spec.ts 獨立涵蓋。
vi.mock('@/core/device/useIsPwaStandalone', () => ({
  useIsPwaStandalone: () => ({ isPwaStandalone: { value: true } }),
}))
vi.mock('../offline/backfillPush', () => ({
  backfillPushToServer: mocks.backfillPushToServer,
}))
vi.mock('../offline/pushQueue', () => ({
  pushAllPendingFinance: mocks.pushAllPendingFinance,
}))
vi.mock('element-plus', () => ({
  ElMessage: { success: mocks.success, warning: mocks.warning },
}))

function mountMode(): UseFinanceAccessModeReturn {
  let captured: UseFinanceAccessModeReturn | null = null
  mount(
    defineComponent({
      setup() {
        captured = useFinanceAccessMode()
        return () => h('div')
      },
    }),
  )
  if (!captured) throw new Error('useFinanceAccessMode did not initialize')
  return captured
}

describe('useFinanceAccessMode（useModuleSyncMode(FINANCE) 的薄封裝）', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.pushAllPendingFinance.mockResolvedValue({ networkDown: false })
    const pinia = createPinia()
    pinia.use(piniaPluginPersistedstate)
    setActivePinia(pinia)
    localStorage.clear()
  })

  function loginWithFinancePermission(): void {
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
  }

  it('沒有 FINANCE 權限時為 local_only_forced', () => {
    useAuthStore().loginSuccess({
      user: {
        id: 1,
        user_uuid: 'u-1',
        username: 'demo',
        role_name: 'user',
        nickname: null,
        gender: 'M',
        active_modules: [],
      },
    } as never)

    const state = mountMode()

    expect(state.hasModulePermission.value).toBe(false)
    expect(state.mode.value).toBe('local_only_forced')
    expect(state.isLocalOnly.value).toBe(true)
    // 未同步一律強制走本地，跟全域裝置讀取偏好無關
    expect(state.shouldReadLocalMirror.value).toBe(true)
  })

  it('有權限且開啟同步時為 synced，setSyncEnabled 可切換', () => {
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
    const state = mountMode()
    state.setSyncEnabled(true)

    expect(state.mode.value).toBe('synced')
    expect(state.isLocalOnly.value).toBe(false)
    // 已同步時改看全域裝置讀取偏好（這裡 mock 成 false，一般瀏覽器分頁維持讀 API）
    expect(state.shouldReadLocalMirror.value).toBe(false)

    state.setSyncEnabled(false)
    expect(state.mode.value).toBe('local_only_by_choice')
    expect(state.shouldReadLocalMirror.value).toBe(true)
  })

  describe('toggleSyncWithBackfill（從 Local-Only 切到同步時整批回填）', () => {
    it('從 local_only_by_choice 切到同步：回填全部成功時顯示成功訊息', async () => {
      loginWithFinancePermission()
      mocks.backfillPushToServer.mockResolvedValue({
        pushedAccounts: 2,
        pushedCategories: 1,
        pushedBudgets: 0,
        pushedGoals: 0,
        pushedTransactions: 3,
        failed: 0,
      })
      const state = mountMode()

      const toggling = state.toggleSyncWithBackfill(true)
      expect(state.isBackfilling.value).toBe(true)
      await toggling

      expect(mocks.backfillPushToServer).toHaveBeenCalledTimes(1)
      expect(state.mode.value).toBe('synced')
      expect(state.isBackfilling.value).toBe(false)
      expect(mocks.success).toHaveBeenCalledWith('本機記帳資料已同步到伺服器')
      expect(mocks.warning).not.toHaveBeenCalled()
    })

    it('回填部分失敗時顯示失敗筆數警告，仍維持已切到同步', async () => {
      loginWithFinancePermission()
      mocks.backfillPushToServer.mockResolvedValue({
        pushedAccounts: 1,
        pushedCategories: 0,
        pushedBudgets: 0,
        pushedGoals: 0,
        pushedTransactions: 0,
        failed: 2,
      })
      const state = mountMode()

      await state.toggleSyncWithBackfill(true)

      expect(state.mode.value).toBe('synced')
      expect(mocks.warning).toHaveBeenCalledWith(
        '已推送 1 筆，2 筆失敗（稍後可重新整理頁面再試一次）',
      )
      expect(mocks.success).not.toHaveBeenCalled()
    })

    it('回填成功後也會呼叫 pushAllPendingFinance() 補推已同步過但離線期間被改過/刪過的紀錄（M-FINANCE-03 迴歸測試）', async () => {
      loginWithFinancePermission()
      mocks.backfillPushToServer.mockResolvedValue({
        pushedAccounts: 1,
        pushedCategories: 0,
        pushedBudgets: 0,
        pushedGoals: 0,
        pushedTransactions: 0,
        failed: 0,
      })
      const state = mountMode()

      await state.toggleSyncWithBackfill(true)

      expect(mocks.pushAllPendingFinance).toHaveBeenCalledTimes(1)
      expect(mocks.success).toHaveBeenCalledWith('本機記帳資料已同步到伺服器')
    })

    it('pushAllPendingFinance() 因斷線中止時，即使 backfillPushToServer 全部成功也顯示警告而非成功訊息', async () => {
      loginWithFinancePermission()
      mocks.backfillPushToServer.mockResolvedValue({
        pushedAccounts: 1,
        pushedCategories: 0,
        pushedBudgets: 0,
        pushedGoals: 0,
        pushedTransactions: 0,
        failed: 0,
      })
      mocks.pushAllPendingFinance.mockResolvedValue({ networkDown: true })
      const state = mountMode()

      await state.toggleSyncWithBackfill(true)

      expect(mocks.warning).toHaveBeenCalledWith(
        '已推送 1 筆，0 筆失敗、部分異動因斷線尚未送出（稍後可重新整理頁面再試一次）',
      )
      expect(mocks.success).not.toHaveBeenCalled()
    })

    it('M-008：補推時有異動被伺服器拒絕或擋下（未送達），不可顯示全部同步成功，要帶出未送達筆數', async () => {
      loginWithFinancePermission()
      mocks.backfillPushToServer.mockResolvedValue({
        pushedAccounts: 1,
        pushedCategories: 0,
        pushedBudgets: 0,
        pushedGoals: 0,
        pushedTransactions: 0,
        failed: 0,
      })
      mocks.pushAllPendingFinance.mockResolvedValue({ networkDown: false, undelivered: 2 })
      const state = mountMode()

      await state.toggleSyncWithBackfill(true)

      expect(mocks.warning).toHaveBeenCalledWith(
        '已推送 1 筆，0 筆失敗、2 筆異動未能送達伺服器（稍後可重新整理頁面再試一次）',
      )
      expect(mocks.success).not.toHaveBeenCalled()
    })

    it('關閉同步不觸發回填', async () => {
      loginWithFinancePermission()
      const state = mountMode()
      state.setSyncEnabled(true)
      vi.clearAllMocks()

      await state.toggleSyncWithBackfill(false)

      expect(state.mode.value).toBe('local_only_by_choice')
      expect(mocks.backfillPushToServer).not.toHaveBeenCalled()
    })

    it('已經是同步狀態時再次開啟不重複回填', async () => {
      loginWithFinancePermission()
      const state = mountMode()
      state.setSyncEnabled(true)
      vi.clearAllMocks()

      await state.toggleSyncWithBackfill(true)

      expect(mocks.backfillPushToServer).not.toHaveBeenCalled()
    })
  })
})
