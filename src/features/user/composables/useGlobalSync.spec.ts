import { beforeEach, describe, expect, it, vi } from 'vitest'

import { useGlobalSync } from './useGlobalSync'

const mocks = vi.hoisted(() => ({
  checkAndSyncAllModules: vi.fn(),
  success: vi.fn(),
  warning: vi.fn(),
  error: vi.fn(),
  info: vi.fn(),
}))

vi.mock('@/offline/sync/syncOrchestrator', () => ({
  checkAndSyncAllModules: mocks.checkAndSyncAllModules,
}))

vi.mock('element-plus', () => ({
  ElMessage: {
    success: mocks.success,
    warning: mocks.warning,
    error: mocks.error,
    info: mocks.info,
  },
}))

describe('useGlobalSync', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('status ok 且無未送達：顯示成功', async () => {
    mocks.checkAndSyncAllModules.mockResolvedValue({
      status: 'ok',
      undelivered: 0,
      failedModules: [],
    })
    const { syncNow, isSyncing } = useGlobalSync()

    const pending = syncNow()
    expect(isSyncing.value).toBe(true)
    await pending

    expect(isSyncing.value).toBe(false)
    expect(mocks.success).toHaveBeenCalledWith('同步完成')
  })

  it('unreachable：顯示連不上伺服器，不顯示成功', async () => {
    mocks.checkAndSyncAllModules.mockResolvedValue({
      status: 'unreachable',
      undelivered: 0,
      failedModules: [],
    })

    await useGlobalSync().syncNow()

    expect(mocks.error).toHaveBeenCalledWith(expect.stringContaining('連不上伺服器'))
    expect(mocks.success).not.toHaveBeenCalled()
  })

  it('有 undelivered：警告並附筆數', async () => {
    mocks.checkAndSyncAllModules.mockResolvedValue({
      status: 'ok',
      undelivered: 4,
      failedModules: [],
    })

    await useGlobalSync().syncNow()

    expect(mocks.warning).toHaveBeenCalledWith(expect.stringContaining('4 筆'))
    expect(mocks.success).not.toHaveBeenCalled()
  })

  it('同步中重複呼叫不會再次觸發', async () => {
    let release: (value: unknown) => void = () => undefined
    mocks.checkAndSyncAllModules.mockReturnValue(new Promise((resolve) => (release = resolve)))
    const { syncNow } = useGlobalSync()

    const first = syncNow()
    await syncNow()
    expect(mocks.checkAndSyncAllModules).toHaveBeenCalledTimes(1)

    release({ status: 'ok', undelivered: 0, failedModules: [] })
    await first
  })

  it('M4：帶 rerunIfBusy 時即使正在同步也會呼叫，並把選項傳給 checkAndSyncAllModules', async () => {
    let release: (value: unknown) => void = () => undefined
    mocks.checkAndSyncAllModules.mockReturnValueOnce(new Promise((resolve) => (release = resolve)))
    mocks.checkAndSyncAllModules.mockResolvedValueOnce({
      status: 'ok',
      undelivered: 0,
      failedModules: [],
    })
    const { syncNow, isSyncing } = useGlobalSync()

    const first = syncNow()
    await syncNow({ rerunIfBusy: true })

    expect(mocks.checkAndSyncAllModules).toHaveBeenCalledTimes(2)
    expect(mocks.checkAndSyncAllModules).toHaveBeenLastCalledWith({ rerunIfBusy: true })
    expect(isSyncing.value).toBe(true)

    release({ status: 'ok', undelivered: 0, failedModules: [] })
    await first
    expect(isSyncing.value).toBe(false)
  })
})
