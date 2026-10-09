import { beforeEach, describe, expect, it, vi } from 'vitest'
import { adminFoodItemsAPI } from './fooditems'

const mocks = vi.hoisted(() => ({
  get: vi.fn(),
  patch: vi.fn(),
  post: vi.fn(),
}))

vi.mock('@/core/http/request', () => ({
  default: {
    get: mocks.get,
    patch: mocks.patch,
    post: mocks.post,
  },
}))

describe('adminFoodItemsAPI', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('list 傳送完整篩選與排序參數', () => {
    const params = {
      creator_id: 7,
      is_public: false,
      keyword: '雞胸',
      order: 'desc' as const,
      page: 3,
      per_page: 10,
      sort_by: 'protein' as const,
    }

    adminFoodItemsAPI.list(params)

    expect(mocks.get).toHaveBeenCalledWith('/v1/admin/food-items/', { params })
  })

  it('upload 使用 multipart FormData 與無逾時 PATCH', () => {
    const file = new File(['image'], 'chicken.webp', { type: 'image/webp' })

    adminFoodItemsAPI.upload(5, file)

    const [path, payload, config] = mocks.patch.mock.calls[0] as [
      string,
      FormData,
      { headers: Record<string, string>; timeout: number },
    ]
    expect(path).toBe('/v1/admin/food-items/5/image')
    expect(payload.get('file')).toBe(file)
    expect(config).toEqual({
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 0,
    })
  })

  it('bulkSyncForkImages 以 dry_run query 呼叫批量同步 endpoint，並放寬逾時', () => {
    adminFoodItemsAPI.bulkSyncForkImages(true)

    // 全表掃描＋更新可能超過預設 10 秒，逾時會讓前端誤報失敗但後端其實已提交
    expect(mocks.post).toHaveBeenCalledWith('/v1/admin/food-items/image/sync-forks', null, {
      params: { dry_run: true },
      timeout: 60000,
    })
  })

  it('syncForkImages 呼叫指定公開食物的同步 endpoint', () => {
    adminFoodItemsAPI.syncForkImages(5)

    expect(mocks.post).toHaveBeenCalledWith('/v1/admin/food-items/5/image/sync-forks')
  })
})
