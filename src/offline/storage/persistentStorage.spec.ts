import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import {
  checkPersistentStorage,
  requestPersistentStorage,
  resetPersistentStorageStatusForTest,
  usePersistentStorageStatus,
} from './persistentStorage'

interface FakeStorage {
  persisted: ReturnType<typeof vi.fn>
  persist: ReturnType<typeof vi.fn>
}

function stubStorage(storage: Partial<FakeStorage> | undefined): void {
  vi.stubGlobal('navigator', { storage })
}

describe('persistentStorage（S10）', () => {
  beforeEach(() => {
    resetPersistentStorageStatusForTest()
  })

  afterEach(() => {
    vi.unstubAllGlobals()
  })

  it('瀏覽器不支援 storage.persist：回報 unsupported，不拋錯', async () => {
    stubStorage(undefined)

    expect(await checkPersistentStorage()).toBe('unsupported')
    expect(await requestPersistentStorage()).toBe('unsupported')
    expect(usePersistentStorageStatus().value).toBe('unsupported')
  })

  it('已經是持久儲存：requestPersistentStorage 不重複要求', async () => {
    const persisted = vi.fn().mockResolvedValue(true)
    const persist = vi.fn()
    stubStorage({ persisted, persist })

    expect(await requestPersistentStorage()).toBe('persisted')
    expect(persist).not.toHaveBeenCalled()
  })

  it('尚未持久：要求一次，被允許回報 persisted', async () => {
    const persist = vi.fn().mockResolvedValue(true)
    stubStorage({ persisted: vi.fn().mockResolvedValue(false), persist })

    expect(await requestPersistentStorage()).toBe('persisted')
    expect(persist).toHaveBeenCalledOnce()
    expect(usePersistentStorageStatus().value).toBe('persisted')
  })

  it('瀏覽器拒絕：回報 not-persisted（供設定頁提示風險）', async () => {
    stubStorage({
      persisted: vi.fn().mockResolvedValue(false),
      persist: vi.fn().mockResolvedValue(false),
    })

    expect(await requestPersistentStorage()).toBe('not-persisted')
    expect(usePersistentStorageStatus().value).toBe('not-persisted')
  })

  it('API 本身拋例外：記錄警告並視為 not-persisted，不讓啟動流程失敗', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    stubStorage({
      persisted: vi.fn().mockRejectedValue(new Error('SecurityError')),
      persist: vi.fn(),
    })

    expect(await requestPersistentStorage()).toBe('not-persisted')
    expect(warn).toHaveBeenCalled()
    warn.mockRestore()
  })

  it('checkPersistentStorage 只查詢，不會呼叫 persist()', async () => {
    const persist = vi.fn()
    stubStorage({ persisted: vi.fn().mockResolvedValue(false), persist })

    expect(await checkPersistentStorage()).toBe('not-persisted')
    expect(persist).not.toHaveBeenCalled()
  })
})
