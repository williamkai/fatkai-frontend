import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ApiResponse } from '@/core/types'
import { createPublicNoteRead } from '../test/fixtures'
import type { NotePublicRead } from '../types'
import { usePublicNote } from './usePublicNote'

const mocks = vi.hoisted(() => ({
  publicGetById: vi.fn(),
  showComposableApiErrorToast: vi.fn(),
}))

vi.mock('../api', () => ({
  noteAPI: {
    publicGetById: mocks.publicGetById,
  },
}))

vi.mock('@/core/ui/appErrorFeedback', () => ({
  showComposableApiErrorToast: mocks.showComposableApiErrorToast,
}))

interface Deferred<T> {
  promise: Promise<T>
  resolve: (value: T) => void
}

function createDeferred<T>(): Deferred<T> {
  let resolve: (value: T) => void = () => undefined
  const promise = new Promise<T>((resolvePromise) => {
    resolve = resolvePromise
  })
  return { promise, resolve }
}

function createPublicResponse(
  data: NotePublicRead = createPublicNoteRead(),
  result = true,
): ApiResponse<NotePublicRead> {
  return { result, data }
}

describe('usePublicNote', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.publicGetById.mockResolvedValue(createPublicResponse())
  })

  it('公開讀取成功回傳資料，業務失敗回 null', async () => {
    const note = createPublicNoteRead()
    mocks.publicGetById
      .mockResolvedValueOnce(createPublicResponse(note))
      .mockResolvedValueOnce(createPublicResponse(note, false))
    const state = usePublicNote()

    await expect(state.getPublicNote(12)).resolves.toEqual(note)
    await expect(state.getPublicNote(13)).resolves.toBeNull()

    expect(mocks.publicGetById).toHaveBeenNthCalledWith(1, 12)
    expect(mocks.publicGetById).toHaveBeenNthCalledWith(2, 13)
  })

  it('重疊公開讀取在全部請求完成前維持 loading', async () => {
    const first = createDeferred<ApiResponse<NotePublicRead>>()
    const second = createDeferred<ApiResponse<NotePublicRead>>()
    mocks.publicGetById.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise)
    const state = usePublicNote()

    const firstRequest = state.getPublicNote(12)
    const secondRequest = state.getPublicNote(13)

    first.resolve(createPublicResponse(createPublicNoteRead({ id: 12 })))
    await firstRequest
    expect(state.isLoading.value).toBe(true)

    second.resolve(createPublicResponse(createPublicNoteRead({ id: 13 })))
    await secondRequest
    expect(state.isLoading.value).toBe(false)
  })

  it('例外回 null、復原 loading 並保留 not-found 靜默契約', async () => {
    const error = new Error('Public note unavailable')
    mocks.publicGetById.mockRejectedValueOnce(error)
    const state = usePublicNote()

    await expect(state.getPublicNote(12)).resolves.toBeNull()

    expect(state.isLoading.value).toBe(false)
    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(error, '讀取文章失敗', {
      silentCodes: ['RES_NOT_FOUND'],
    })
  })
})
