import 'fake-indexeddb/auto'

import { beforeEach, describe, expect, it, vi } from 'vitest'

import { offlineDb } from '@/offline/storage/db'
import {
  createPagedPullSync,
  hasCompletedRepair,
  SyncIncompleteError,
  type ApplyItemOutcome,
} from '@/offline/sync/pullSyncCursor'

interface Item {
  id: number
  client_uuid: string
  updated_at: string
  deleted_at: string | null
}

function item(overrides: Partial<Item> = {}): Item {
  return {
    id: 1,
    client_uuid: 'c-1',
    updated_at: '2026-08-01T00:00:00Z',
    deleted_at: null,
    ...overrides,
  }
}

function page(items: Item[], overrides: Record<string, unknown> = {}) {
  return {
    result: true,
    data: { items, total: items.length, page: 1, per_page: 100, total_pages: 1, ...overrides },
  }
}

describe('createPagedPullSync', () => {
  const META_KEY = 'testResource'
  const fetchPage = vi.fn()
  const applyItem = vi.fn<(item: Item) => Promise<ApplyItemOutcome>>(async () => 'applied')

  beforeEach(async () => {
    vi.clearAllMocks()
    applyItem.mockImplementation(async () => 'applied')
    await offlineDb.syncMeta.clear()
  })

  it('200 筆剛好滿兩頁，第三頁空頁才停止；所有頁完成後才提交一次游標，沒有提早完成或無限迴圈', async () => {
    // 用毫秒（000-199，未滿 1000）當唯一遞增時間，避免手刻秒數超過 59 溢位。
    const updatedAtOf = (i: number): string => `2026-08-01T00:00:00.${String(i).padStart(3, '0')}Z`
    const fullPage1 = Array.from({ length: 100 }, (_, i) =>
      item({ client_uuid: `c-${i}`, updated_at: updatedAtOf(i) }),
    )
    const fullPage2 = Array.from({ length: 100 }, (_, i) =>
      item({ client_uuid: `c-${100 + i}`, updated_at: updatedAtOf(100 + i) }),
    )
    fetchPage
      .mockResolvedValueOnce(page(fullPage1, { page: 1 }))
      .mockResolvedValueOnce(page(fullPage2, { page: 2 }))
      .mockResolvedValueOnce(page([], { page: 3 }))

    const { syncFromServer } = createPagedPullSync<Item>({
      metaKey: META_KEY,
      fetchPage,
      applyItem,
    })
    await syncFromServer()

    expect(fetchPage).toHaveBeenCalledTimes(3)
    expect(applyItem).toHaveBeenCalledTimes(200)
    const meta = await offlineDb.syncMeta.get(META_KEY)
    expect(meta?.lastSyncedAt).toBe(updatedAtOf(199))
  })

  it('需要繼續分頁卻沒有最後一筆資料時仍拒絕同步，不保存游標或完成標記', async () => {
    fetchPage.mockResolvedValueOnce(page([]))
    const { syncFromServer } = createPagedPullSync<Item>({
      metaKey: META_KEY,
      perPage: 0,
      fetchPage,
      applyItem,
    })

    await expect(syncFromServer()).rejects.toBeInstanceOf(SyncIncompleteError)
    expect(await offlineDb.syncMeta.get(META_KEY)).toBeUndefined()
    expect(await hasCompletedRepair(META_KEY)).toBe(false)
    expect(fetchPage).toHaveBeenCalledTimes(1)
  })

  it('第一頁帶已存游標且不帶 after_id；第二頁起改用上一頁最後一筆的 (updated_at, id) keyset 並固定 page=1', async () => {
    await offlineDb.syncMeta.put({ module: META_KEY, lastSyncedAt: '2026-07-01T00:00:00Z' })
    fetchPage
      .mockResolvedValueOnce(
        page([
          item({ id: 5, client_uuid: 'a', updated_at: '2026-08-01T00:00:01Z' }),
          item({ id: 6, client_uuid: 'b', updated_at: '2026-08-01T00:00:02Z' }),
        ]),
      )
      .mockResolvedValueOnce(
        page([
          item({ id: 7, client_uuid: 'c', updated_at: '2026-08-01T00:00:02Z' }),
          item({ id: 9, client_uuid: 'd', updated_at: '2026-08-01T00:00:03Z' }),
        ]),
      )
      .mockResolvedValueOnce(page([item({ id: 10, client_uuid: 'e' })]))

    const { syncFromServer } = createPagedPullSync<Item>({
      metaKey: META_KEY,
      perPage: 2,
      fetchPage,
      applyItem,
    })
    await syncFromServer()

    expect(fetchPage).toHaveBeenNthCalledWith(1, {
      since: '2026-06-30T23:59:00.000Z',
      page: 1,
      per_page: 2,
    })
    expect(fetchPage).toHaveBeenNthCalledWith(2, {
      since: '2026-08-01T00:00:02Z',
      after_id: 6,
      page: 1,
      per_page: 2,
    })
    expect(fetchPage).toHaveBeenNthCalledWith(3, {
      since: '2026-08-01T00:00:03Z',
      after_id: 9,
      page: 1,
      per_page: 2,
    })
  })

  it('第一頁 since 為已存游標減 60 秒', async () => {
    await offlineDb.syncMeta.put({ module: META_KEY, lastSyncedAt: '2026-08-01T00:10:00Z' })
    fetchPage.mockResolvedValueOnce(page([]))
    const { syncFromServer } = createPagedPullSync<Item>({
      metaKey: META_KEY,
      fetchPage,
      applyItem,
    })
    await syncFromServer()
    expect(fetchPage).toHaveBeenCalledWith({
      since: '2026-08-01T00:09:00.000Z',
      page: 1,
      per_page: 100,
    })
  })

  it('回看 60 秒拉到重複資料時逐筆以 applyItem 冪等處理，游標不倒退', async () => {
    await offlineDb.syncMeta.put({ module: META_KEY, lastSyncedAt: '2026-08-01T00:10:00Z' })
    // 回看區間內的舊資料（早於已存游標）再度出現
    fetchPage.mockResolvedValueOnce(
      page([item({ id: 3, client_uuid: 'old', updated_at: '2026-08-01T00:09:30Z' })]),
    )
    const { syncFromServer } = createPagedPullSync<Item>({
      metaKey: META_KEY,
      fetchPage,
      applyItem,
    })
    await syncFromServer()
    expect(applyItem).toHaveBeenCalledTimes(1)
    const meta = await offlineDb.syncMeta.get(META_KEY)
    expect(meta?.lastSyncedAt).toBe('2026-08-01T00:10:00Z')
  })

  it('回看區間外的新資料仍會推進游標', async () => {
    await offlineDb.syncMeta.put({ module: META_KEY, lastSyncedAt: '2026-08-01T00:10:00Z' })
    fetchPage.mockResolvedValueOnce(page([item({ id: 4, updated_at: '2026-08-01T00:20:00Z' })]))
    const { syncFromServer } = createPagedPullSync<Item>({
      metaKey: META_KEY,
      fetchPage,
      applyItem,
    })
    await syncFromServer()
    const meta = await offlineDb.syncMeta.get(META_KEY)
    expect(meta?.lastSyncedAt).toBe('2026-08-01T00:20:00Z')
  })

  it('forceFull 的第一頁不帶 since／after_id，第二頁起才改用 keyset', async () => {
    fetchPage
      .mockResolvedValueOnce(
        page([
          item({ id: 1, client_uuid: 'a', updated_at: '2026-08-01T00:00:01Z' }),
          item({ id: 2, client_uuid: 'b', updated_at: '2026-08-01T00:00:01Z' }),
        ]),
      )
      .mockResolvedValueOnce(page([]))

    const { syncFromServer } = createPagedPullSync<Item>({
      metaKey: META_KEY,
      perPage: 2,
      fetchPage,
      applyItem,
    })
    await syncFromServer({ forceFull: true })

    expect(fetchPage).toHaveBeenNthCalledWith(1, { since: undefined, page: 1, per_page: 2 })
    expect(fetchPage).toHaveBeenNthCalledWith(2, {
      since: '2026-08-01T00:00:01Z',
      after_id: 2,
      page: 1,
      per_page: 2,
    })
  })

  it('套用某筆項目時失敗（本機有未上傳草稿／依賴尚未同步）：不推進游標，拋出 SyncIncompleteError', async () => {
    fetchPage.mockResolvedValueOnce(page([item(), item({ client_uuid: 'c-2' })]))
    applyItem.mockResolvedValueOnce('applied').mockResolvedValueOnce('skipped-local-pending')

    const { syncFromServer } = createPagedPullSync<Item>({
      metaKey: META_KEY,
      fetchPage,
      applyItem,
    })

    await expect(syncFromServer()).rejects.toBeInstanceOf(SyncIncompleteError)
    expect(await offlineDb.syncMeta.get(META_KEY)).toBeUndefined()
  })

  it('本機 conflict／blocked 列被略過不擋游標：整輪不拋錯，游標推進到本輪最新一筆', async () => {
    fetchPage.mockResolvedValueOnce(
      page([
        item({ client_uuid: 'c-1', updated_at: '2026-08-01T00:00:00Z' }),
        item({ id: 2, client_uuid: 'c-conflict', updated_at: '2026-08-03T00:00:00Z' }),
      ]),
    )
    applyItem.mockResolvedValueOnce('applied').mockResolvedValueOnce('skipped-local-conflict')

    const { syncFromServer } = createPagedPullSync<Item>({
      metaKey: META_KEY,
      fetchPage,
      applyItem,
    })

    await expect(syncFromServer()).resolves.toBeUndefined()
    expect((await offlineDb.syncMeta.get(META_KEY))?.lastSyncedAt).toBe('2026-08-03T00:00:00Z')
  })

  it('同一輪同時有待送出（pending）與衝突（conflict）列：pending 仍擋游標', async () => {
    fetchPage.mockResolvedValueOnce(page([item(), item({ id: 2, client_uuid: 'c-2' })]))
    applyItem
      .mockResolvedValueOnce('skipped-local-conflict')
      .mockResolvedValueOnce('skipped-local-pending')

    const { syncFromServer } = createPagedPullSync<Item>({
      metaKey: META_KEY,
      fetchPage,
      applyItem,
    })

    await expect(syncFromServer()).rejects.toBeInstanceOf(SyncIncompleteError)
    expect(await offlineDb.syncMeta.get(META_KEY)).toBeUndefined()
  })

  it('tombstone 與一般資料具有相同 updated_at：同一頁內都正常套用，游標推進到該時間', async () => {
    const sameTime = '2026-08-01T00:00:00Z'
    fetchPage.mockResolvedValueOnce(
      page([
        item({ client_uuid: 'c-1', updated_at: sameTime, deleted_at: null }),
        item({ client_uuid: 'c-2', updated_at: sameTime, deleted_at: sameTime }),
      ]),
    )

    const { syncFromServer } = createPagedPullSync<Item>({
      metaKey: META_KEY,
      fetchPage,
      applyItem,
    })
    await syncFromServer()

    expect(applyItem).toHaveBeenCalledTimes(2)
    const meta = await offlineDb.syncMeta.get(META_KEY)
    expect(meta?.lastSyncedAt).toBe(sameTime)
  })

  it('forceFull：忽略目前游標、固定 since=undefined，成功後一併寫入修復完成標記', async () => {
    await offlineDb.syncMeta.put({ module: META_KEY, lastSyncedAt: '2026-01-01T00:00:00Z' })
    fetchPage.mockResolvedValueOnce(page([item({ updated_at: '2026-08-01T00:00:00Z' })]))

    const { syncFromServer } = createPagedPullSync<Item>({
      metaKey: META_KEY,
      fetchPage,
      applyItem,
    })
    await syncFromServer({ forceFull: true })

    expect(fetchPage).toHaveBeenCalledWith({ since: undefined, page: 1, per_page: 100 })
    expect(await hasCompletedRepair(META_KEY)).toBe(true)
    const meta = await offlineDb.syncMeta.get(META_KEY)
    expect(meta?.lastSyncedAt).toBe('2026-08-01T00:00:00Z')
  })

  it('一般（非 forceFull）呼叫：游標存在時不寫入修復完成標記', async () => {
    await offlineDb.syncMeta.put({ module: META_KEY, lastSyncedAt: '2026-01-01T00:00:00Z' })
    fetchPage.mockResolvedValueOnce(page([]))

    const { syncFromServer } = createPagedPullSync<Item>({
      metaKey: META_KEY,
      fetchPage,
      applyItem,
    })
    await syncFromServer()

    expect(await hasCompletedRepair(META_KEY)).toBe(false)
  })

  it('manual sync 與背景 orchestrator 共用同一個匯出函式：並發呼叫共用同一個 in-flight promise，不交錯讀寫游標', async () => {
    let resolveFetch: (value: ReturnType<typeof page>) => void = () => undefined
    fetchPage.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveFetch = resolve
        }),
    )

    const { syncFromServer } = createPagedPullSync<Item>({
      metaKey: META_KEY,
      fetchPage,
      applyItem,
    })
    const first = syncFromServer()
    const second = syncFromServer()

    // readCursor() 先讀一次（fake）IndexedDB 才呼叫 fetchPage，中間跨了至少一個 microtask，
    // 用 vi.waitFor 等它真的被呼叫，而不是同步斷言。
    await vi.waitFor(() => expect(fetchPage).toHaveBeenCalledTimes(1))
    resolveFetch(page([item({ updated_at: '2026-08-01T00:00:00Z' })]))
    await Promise.all([first, second])

    expect(fetchPage).toHaveBeenCalledTimes(1)
  })

  it('一般同步進行中時插入 forceFull 呼叫，不會搭便車跳過補漏，會在目前這輪結束後真的補跑一輪 forceFull', async () => {
    // 先有既有游標，模擬「一般同步」跟「forceFull 補漏」在同一時間點是兩種不同 since 的情境；
    // 若 forceFull 呼叫直接搭一般那輪的便車，since 就不會變成 undefined，補漏標記也不會寫入。
    await offlineDb.syncMeta.put({ module: META_KEY, lastSyncedAt: '2026-01-01T00:00:00Z' })

    let resolveFirstFetch: (value: ReturnType<typeof page>) => void = () => undefined
    fetchPage.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          resolveFirstFetch = resolve
        }),
    )
    fetchPage.mockResolvedValueOnce(page([item({ updated_at: '2026-08-01T00:00:00Z' })]))

    const { syncFromServer } = createPagedPullSync<Item>({
      metaKey: META_KEY,
      fetchPage,
      applyItem,
    })

    const normalRun = syncFromServer()
    await vi.waitFor(() => expect(fetchPage).toHaveBeenCalledTimes(1))
    const forceFullRun = syncFromServer({ forceFull: true })

    resolveFirstFetch(page([]))
    await Promise.all([normalRun, forceFullRun])

    expect(fetchPage).toHaveBeenCalledTimes(2)
    // 第一輪是插隊前就已經在跑的一般同步：沿用既有游標，不是 forceFull。
    expect(fetchPage).toHaveBeenNthCalledWith(1, {
      since: '2025-12-31T23:59:00.000Z',
      page: 1,
      per_page: 100,
    })
    // 第二輪才是真正補跑的 forceFull：等第一輪落地後才開始，since 固定 undefined。
    expect(fetchPage).toHaveBeenNthCalledWith(2, { since: undefined, page: 1, per_page: 100 })
    expect(await hasCompletedRepair(META_KEY)).toBe(true)
    const meta = await offlineDb.syncMeta.get(META_KEY)
    expect(meta?.lastSyncedAt).toBe('2026-08-01T00:00:00Z')
  })
})
