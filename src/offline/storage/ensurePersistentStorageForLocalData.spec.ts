import { beforeEach, describe, expect, it, vi } from 'vitest'

import { ensurePersistentStorageForLocalData } from './ensurePersistentStorageForLocalData'

const mocks = vi.hoisted(() => ({
  isPwaStandaloneNow: vi.fn(),
  summarizeUnsyncedLocalData: vi.fn(),
  requestPersistentStorage: vi.fn(),
}))

vi.mock('@/core/device/useIsPwaStandalone', () => ({
  isPwaStandaloneNow: mocks.isPwaStandaloneNow,
}))
vi.mock('@/offline/storage/localMirrorOwnership', () => ({
  summarizeUnsyncedLocalData: mocks.summarizeUnsyncedLocalData,
}))
vi.mock('@/offline/storage/persistentStorage', () => ({
  requestPersistentStorage: mocks.requestPersistentStorage,
}))

describe('ensurePersistentStorageForLocalData（S10）', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.requestPersistentStorage.mockResolvedValue('persisted')
  })

  it('一般瀏覽器分頁：不查資料也不要求', async () => {
    mocks.isPwaStandaloneNow.mockReturnValue(false)

    expect(await ensurePersistentStorageForLocalData()).toBeNull()
    expect(mocks.summarizeUnsyncedLocalData).not.toHaveBeenCalled()
    expect(mocks.requestPersistentStorage).not.toHaveBeenCalled()
  })

  it('已安裝 PWA 但沒有未同步資料：不打擾', async () => {
    mocks.isPwaStandaloneNow.mockReturnValue(true)
    mocks.summarizeUnsyncedLocalData.mockResolvedValue({ total: 0 })

    expect(await ensurePersistentStorageForLocalData()).toBeNull()
    expect(mocks.requestPersistentStorage).not.toHaveBeenCalled()
  })

  it('已安裝 PWA 且有未同步／Local-Only 資料：要求持久儲存', async () => {
    mocks.isPwaStandaloneNow.mockReturnValue(true)
    mocks.summarizeUnsyncedLocalData.mockResolvedValue({ total: 3 })

    expect(await ensurePersistentStorageForLocalData()).toBe('persisted')
    expect(mocks.requestPersistentStorage).toHaveBeenCalledOnce()
  })
})
