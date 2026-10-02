import { beforeEach, describe, expect, it, vi } from 'vitest'
import { SystemModuleCode } from '@/core/types'
import type { ApiResponse } from '@/core/types'
import { createPublicNoteRead } from '../test/fixtures'
import type { NotePublicRead } from '../types'
import { usePublicGuideNotes } from './usePublicGuideNotes'

const mocks = vi.hoisted(() => ({
  publicGuides: vi.fn(),
  showComposableApiErrorToast: vi.fn(),
}))

vi.mock('../api', () => ({
  noteAPI: { publicGuides: mocks.publicGuides },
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

function createResponse(data: NotePublicRead[], result = true): ApiResponse<NotePublicRead[]> {
  return { result, data }
}

describe('usePublicGuideNotes', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('載入成功時依類型呼叫 API 並保存文章，載入結束後 isLoading 為 false', async () => {
    const notes = [createPublicNoteRead({ id: 1 }), createPublicNoteRead({ id: 2 })]
    mocks.publicGuides.mockResolvedValue(createResponse(notes))
    const state = usePublicGuideNotes()

    await state.loadGuideNotes(SystemModuleCode.DIET_LOG)

    expect(mocks.publicGuides).toHaveBeenCalledWith(SystemModuleCode.DIET_LOG)
    expect(state.guideNotes.value).toEqual(notes)
    expect(state.isLoading.value).toBe(false)
  })

  it('該類型沒有文章時回空陣列且不提示錯誤', async () => {
    mocks.publicGuides.mockResolvedValue(createResponse([]))
    const state = usePublicGuideNotes()

    await state.loadGuideNotes('OVERVIEW')

    expect(state.guideNotes.value).toEqual([])
    expect(mocks.showComposableApiErrorToast).not.toHaveBeenCalled()
  })

  it('同一類型第二次載入使用暫存，不重打 API', async () => {
    mocks.publicGuides.mockResolvedValue(createResponse([createPublicNoteRead({ id: 5 })]))
    const state = usePublicGuideNotes()

    await state.loadGuideNotes(SystemModuleCode.DIET_LOG)
    await state.loadGuideNotes(SystemModuleCode.WORKOUT_LOG)
    mocks.publicGuides.mockClear()
    await state.loadGuideNotes(SystemModuleCode.DIET_LOG)

    expect(mocks.publicGuides).not.toHaveBeenCalled()
    expect(state.guideNotes.value.map((note) => note.id)).toEqual([5])
  })

  it('請求失敗時清空文章、顯示提示，且不暫存失敗結果', async () => {
    const error = new Error('boom')
    mocks.publicGuides.mockRejectedValueOnce(error)
    const state = usePublicGuideNotes()

    await state.loadGuideNotes(SystemModuleCode.BODY_METRIC)

    expect(state.guideNotes.value).toEqual([])
    expect(state.isLoading.value).toBe(false)
    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(
      error,
      '讀取最新導覽失敗，已改用內建指南',
      { variant: 'warning' },
    )

    mocks.publicGuides.mockResolvedValueOnce(createResponse([createPublicNoteRead({ id: 9 })]))
    await state.loadGuideNotes(SystemModuleCode.BODY_METRIC)
    expect(state.guideNotes.value.map((note) => note.id)).toEqual([9])
  })

  it('快速切換類型時，舊請求的回應不會覆蓋最新類型的結果', async () => {
    const slow = createDeferred<ApiResponse<NotePublicRead[]>>()
    mocks.publicGuides
      .mockReturnValueOnce(slow.promise)
      .mockResolvedValueOnce(createResponse([createPublicNoteRead({ id: 2 })]))
    const state = usePublicGuideNotes()

    const first = state.loadGuideNotes(SystemModuleCode.DIET_LOG)
    await state.loadGuideNotes(SystemModuleCode.WORKOUT_LOG)
    slow.resolve(createResponse([createPublicNoteRead({ id: 1 })]))
    await first

    expect(state.guideNotes.value.map((note) => note.id)).toEqual([2])
    expect(state.isLoading.value).toBe(false)
  })
})
