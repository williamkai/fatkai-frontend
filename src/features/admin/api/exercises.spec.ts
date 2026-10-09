import { beforeEach, describe, expect, it, vi } from 'vitest'
import { adminExercisesAPI } from './exercises'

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

describe('adminExercisesAPI', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('list 傳送完整篩選與排序參數', () => {
    const params = {
      creator_id: 7,
      is_public: true,
      keyword: '臥推',
      order: 'asc' as const,
      page: 2,
      per_page: 10,
      sort_by: 'name' as const,
    }

    adminExercisesAPI.list(params)

    expect(mocks.get).toHaveBeenCalledWith('/v1/admin/exercises/', { params })
  })

  it('upload 使用 multipart FormData 與無逾時 PATCH', () => {
    const file = new File(['image'], 'bench.png', { type: 'image/png' })

    adminExercisesAPI.upload(3, file)

    const [path, payload, config] = mocks.patch.mock.calls[0] as [
      string,
      FormData,
      { headers: Record<string, string>; timeout: number },
    ]
    expect(path).toBe('/v1/admin/exercises/3/image')
    expect(payload.get('file')).toBe(file)
    expect(config).toEqual({
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 0,
    })
  })

  it('bulkSyncForkImages 以 dry_run query 呼叫批量同步 endpoint，並放寬逾時', () => {
    adminExercisesAPI.bulkSyncForkImages(false)

    expect(mocks.post).toHaveBeenCalledWith('/v1/admin/exercises/image/sync-forks', null, {
      params: { dry_run: false },
      timeout: 60000,
    })
  })

  it('syncForkImages 呼叫指定公開動作的同步 endpoint', () => {
    adminExercisesAPI.syncForkImages(3)

    expect(mocks.post).toHaveBeenCalledWith('/v1/admin/exercises/3/image/sync-forks')
  })
})
