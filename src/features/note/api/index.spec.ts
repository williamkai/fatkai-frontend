import { beforeEach, describe, expect, it, vi } from 'vitest'
import { SystemModuleCode } from '@/core/types'
import type { NoteCreate, NotePublicQueryParams, NoteQueryParams, NoteUpdate } from '../types'
import { noteAPI } from './index'

const mocks = vi.hoisted(() => ({
  delete: vi.fn(),
  get: vi.fn(),
  patch: vi.fn(),
  post: vi.fn(),
}))

vi.mock('@/core/http/request', () => ({
  default: {
    delete: mocks.delete,
    get: mocks.get,
    patch: mocks.patch,
    post: mocks.post,
  },
}))

describe('noteAPI', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('create、update 與 delete 使用私人筆記 endpoint 與原始 payload', () => {
    const createPayload: NoteCreate = {
      title: '新筆記',
      content: '內容',
      tags: ['測試'],
      visibility: 'private',
    }
    const updatePayload: NoteUpdate = {
      title: '更新筆記',
      visibility: 'public',
    }

    noteAPI.create(createPayload)
    noteAPI.update(9, updatePayload)
    noteAPI.delete(9)

    expect(mocks.post).toHaveBeenCalledWith('/v1/notes/', createPayload)
    expect(mocks.patch).toHaveBeenCalledWith('/v1/notes/9', updatePayload)
    expect(mocks.delete).toHaveBeenCalledWith('/v1/notes/9')
  })

  it('私人 list 與 getById 使用分頁搜尋條件及指定 ID', () => {
    const params: NoteQueryParams = {
      keyword: '靈感',
      page: 2,
      per_page: 12,
    }

    noteAPI.list(params)
    noteAPI.getById(9)

    expect(mocks.get).toHaveBeenCalledWith('/v1/notes/', { params })
    expect(mocks.get).toHaveBeenCalledWith('/v1/notes/9')
  })

  it('公開 list 與 detail 僅使用 public endpoints', () => {
    const params: NotePublicQueryParams = {
      keyword: '分享',
      page: 3,
      per_page: 12,
    }

    noteAPI.publicList(params)
    noteAPI.publicGetById(12)

    expect(mocks.get).toHaveBeenCalledWith('/v1/notes/public/', { params })
    expect(mocks.get).toHaveBeenCalledWith('/v1/notes/public/12')
  })

  it('publicGuides 以 type 查詢導覽文章 endpoint', () => {
    noteAPI.publicGuides(SystemModuleCode.DIET_LOG)
    noteAPI.publicGuides('OVERVIEW')

    expect(mocks.get).toHaveBeenNthCalledWith(1, '/v1/notes/public/guides', {
      params: { type: 'DIET_LOG' },
    })
    expect(mocks.get).toHaveBeenNthCalledWith(2, '/v1/notes/public/guides', {
      params: { type: 'OVERVIEW' },
    })
  })
})
