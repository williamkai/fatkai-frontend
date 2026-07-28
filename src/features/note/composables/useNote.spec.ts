import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ApiResponse } from '@/core/types'
import { createNoteRead } from '../test/fixtures'
import type { NoteRead } from '../types'
import { useNote } from './useNote'

const mocks = vi.hoisted(() => ({
  confirmAndDelete: vi.fn(),
  create: vi.fn(),
  delete: vi.fn(),
  getById: vi.fn(),
  showComposableApiErrorToast: vi.fn(),
  success: vi.fn(),
  update: vi.fn(),
}))

vi.mock('../api', () => ({
  noteAPI: {
    create: mocks.create,
    delete: mocks.delete,
    getById: mocks.getById,
    update: mocks.update,
  },
}))

vi.mock('@/core/ui/appErrorFeedback', () => ({
  showComposableApiErrorToast: mocks.showComposableApiErrorToast,
}))

vi.mock('@/core/ui/confirmDelete', () => ({
  confirmAndDelete: mocks.confirmAndDelete,
}))

vi.mock('element-plus', () => ({
  ElMessage: {
    success: mocks.success,
  },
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

function createNoteResponse(
  data: NoteRead = createNoteRead(),
  result = true,
): ApiResponse<NoteRead> {
  return { result, data }
}

describe('useNote', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.create.mockResolvedValue(createNoteResponse())
    mocks.delete.mockResolvedValue({ result: true, data: true })
    mocks.getById.mockResolvedValue(createNoteResponse())
    mocks.update.mockResolvedValue(createNoteResponse())
    mocks.confirmAndDelete.mockImplementation(
      async (run: () => Promise<boolean>): Promise<boolean> => run(),
    )
  })

  it('讀取成功回傳資料，業務失敗回 null', async () => {
    const note = createNoteRead()
    mocks.getById
      .mockResolvedValueOnce(createNoteResponse(note))
      .mockResolvedValueOnce(createNoteResponse(note, false))
    const state = useNote()

    await expect(state.getNote(9)).resolves.toEqual(note)
    await expect(state.getNote(10)).resolves.toBeNull()

    expect(mocks.getById).toHaveBeenNthCalledWith(1, 9)
    expect(mocks.getById).toHaveBeenNthCalledWith(2, 10)
    expect(state.isLoading.value).toBe(false)
  })

  it('重疊讀取在全部請求完成前維持 loading', async () => {
    const first = createDeferred<ApiResponse<NoteRead>>()
    const second = createDeferred<ApiResponse<NoteRead>>()
    mocks.getById.mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise)
    const state = useNote()

    const firstRequest = state.getNote(1)
    const secondRequest = state.getNote(2)
    expect(state.isLoading.value).toBe(true)

    first.resolve(createNoteResponse(createNoteRead({ id: 1 })))
    await firstRequest
    expect(state.isLoading.value).toBe(true)

    second.resolve(createNoteResponse(createNoteRead({ id: 2 })))
    await secondRequest
    expect(state.isLoading.value).toBe(false)
  })

  it('讀取例外回 null、復原 loading 並使用 RES_NOT_FOUND 靜默契約', async () => {
    const error = new Error('Note unavailable')
    mocks.getById.mockRejectedValueOnce(error)
    const state = useNote()

    await expect(state.getNote(9)).resolves.toBeNull()

    expect(state.isLoading.value).toBe(false)
    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(error, '讀取筆記失敗', {
      silentCodes: ['RES_NOT_FOUND'],
    })
  })

  it('建立與更新成功回傳資料並各顯示一次成功訊息', async () => {
    const created = createNoteRead({ id: 21 })
    const updated = createNoteRead({ id: 21, title: '更新後' })
    mocks.create.mockResolvedValueOnce(createNoteResponse(created))
    mocks.update.mockResolvedValueOnce(createNoteResponse(updated))
    const state = useNote()

    await expect(
      state.createNote({
        title: '新筆記',
        content: '內容',
        visibility: 'private',
      }),
    ).resolves.toEqual(created)
    await expect(state.updateNote(21, { title: '更新後' })).resolves.toEqual(updated)

    expect(mocks.success).toHaveBeenNthCalledWith(1, '筆記建立成功')
    expect(mocks.success).toHaveBeenNthCalledWith(2, '變更已儲存')
    expect(state.isSaving.value).toBe(false)
  })

  it('業務失敗不誤報成功，例外交由共用 feedback 並恢復 saving', async () => {
    const error = new Error('Update failed')
    mocks.create.mockResolvedValueOnce(createNoteResponse(createNoteRead(), false))
    mocks.update.mockRejectedValueOnce(error)
    const state = useNote()

    await expect(state.createNote({ title: '失敗', content: '內容' })).resolves.toBeNull()
    await expect(state.updateNote(9, { title: '失敗' })).resolves.toBeNull()

    expect(mocks.success).not.toHaveBeenCalled()
    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(error, '更新失敗')
    expect(state.isSaving.value).toBe(false)
  })

  it('寫入進行中忽略其他建立／更新，避免跨操作重複送出', async () => {
    const deferred = createDeferred<ApiResponse<NoteRead>>()
    mocks.create.mockReturnValueOnce(deferred.promise)
    const state = useNote()

    const first = state.createNote({ title: '新筆記', content: '內容' })
    const second = state.updateNote(9, { title: '不應送出' })

    expect(state.isSaving.value).toBe(true)
    expect(mocks.create).toHaveBeenCalledTimes(1)
    expect(mocks.update).not.toHaveBeenCalled()
    await expect(second).resolves.toBeNull()

    deferred.resolve(createNoteResponse())
    await first
    expect(state.isSaving.value).toBe(false)
  })

  it('刪除委派共用確認契約，並在確認流程未完成前阻擋第二次刪除', async () => {
    const deferred = createDeferred<boolean>()
    mocks.confirmAndDelete.mockReturnValueOnce(deferred.promise)
    const state = useNote()

    const first = state.deleteNote(9)
    const second = state.deleteNote(9)

    expect(state.isSaving.value).toBe(true)
    expect(mocks.confirmAndDelete).toHaveBeenCalledTimes(1)
    await expect(second).resolves.toBe(false)

    deferred.resolve(true)
    await expect(first).resolves.toBe(true)
    expect(state.isSaving.value).toBe(false)
    expect(mocks.confirmAndDelete).toHaveBeenCalledWith(
      expect.any(Function),
      expect.objectContaining({
        message: '確定要永久刪除這則筆記嗎？',
        successMessage: '筆記已刪除',
      }),
    )
  })

  it('確認刪除時把 API 的 result 傳回共用流程', async () => {
    mocks.delete.mockResolvedValueOnce({ result: false, data: false })
    const state = useNote()

    await expect(state.deleteNote(9)).resolves.toBe(false)

    expect(mocks.delete).toHaveBeenCalledWith(9)
    expect(state.isSaving.value).toBe(false)
  })
})
