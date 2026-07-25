import { describe, expect, it, vi } from 'vitest'
import { fetchPaginatedRange } from './paginatedFetch'

describe('fetchPaginatedRange', () => {
  it('依 total_pages 連續抓取並保留 total', async () => {
    const fetchPage = vi.fn(async (page: number, perPage: number) => ({
      items: page === 1 ? [1, 2] : [3],
      total: 3,
      page,
      per_page: perPage,
      total_pages: 2,
    }))

    await expect(fetchPaginatedRange({ fetchPage, perPage: 2, maxItems: 10 })).resolves.toEqual({
      items: [1, 2, 3],
      total: 3,
      incomplete: false,
    })
    expect(fetchPage).toHaveBeenNthCalledWith(1, 1, 2)
    expect(fetchPage).toHaveBeenNthCalledWith(2, 2, 2)
  })

  it('超過 maxItems 時截斷並標記 incomplete', async () => {
    const fetchPage = vi.fn(async () => ({
      items: [1, 2, 3, 4],
      total: 8,
      page: 1,
      per_page: 4,
      total_pages: 2,
    }))

    await expect(fetchPaginatedRange({ fetchPage, perPage: 4, maxItems: 3 })).resolves.toEqual({
      items: [1, 2, 3],
      total: 8,
      incomplete: true,
    })
    expect(fetchPage).toHaveBeenCalledTimes(1)
  })

  it('空頁立即停止，避免 total_pages 不一致造成多餘請求', async () => {
    const fetchPage = vi.fn(async () => ({
      items: [] as number[],
      total: 5,
      page: 1,
      per_page: 2,
      total_pages: 3,
    }))

    await expect(fetchPaginatedRange({ fetchPage, perPage: 2 })).resolves.toEqual({
      items: [],
      total: 5,
      incomplete: true,
    })
    expect(fetchPage).toHaveBeenCalledTimes(1)
  })

  it('請求前已 stale 時不打 API 並回傳 null', async () => {
    const fetchPage = vi.fn()

    await expect(
      fetchPaginatedRange({
        fetchPage,
        isStale: () => true,
      }),
    ).resolves.toBeNull()
    expect(fetchPage).not.toHaveBeenCalled()
  })

  it('response 回來後變 stale 時丟棄整批結果', async () => {
    let stale = false
    const fetchPage = vi.fn(async () => {
      stale = true
      return {
        items: [1],
        total: 1,
        page: 1,
        per_page: 100,
        total_pages: 1,
      }
    })

    await expect(
      fetchPaginatedRange({
        fetchPage,
        isStale: () => stale,
      }),
    ).resolves.toBeNull()
  })

  it('後端 total_pages=0 時仍安全視為單頁', async () => {
    const fetchPage = vi.fn(async () => ({
      items: [1],
      total: 1,
      page: 1,
      per_page: 100,
      total_pages: 0,
    }))

    await expect(fetchPaginatedRange({ fetchPage })).resolves.toEqual({
      items: [1],
      total: 1,
      incomplete: false,
    })
    expect(fetchPage).toHaveBeenCalledTimes(1)
  })
})
