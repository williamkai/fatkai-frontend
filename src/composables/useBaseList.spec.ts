import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { ApiResponse, PaginatedData } from '@/core/types'
import type { BaseApi } from './useBaseList'
import { useBaseList } from './useBaseList'

const { confirmMock, errorMessageMock, showComposableApiErrorToastMock, successMessageMock } =
  vi.hoisted(() => ({
    confirmMock: vi.fn(),
    errorMessageMock: vi.fn(),
    showComposableApiErrorToastMock: vi.fn(),
    successMessageMock: vi.fn(),
  }))

vi.mock('element-plus', () => ({
  ElMessage: {
    error: errorMessageMock,
    success: successMessageMock,
  },
  ElMessageBox: {
    confirm: confirmMock,
  },
}))

vi.mock('@/core/ui/appErrorFeedback', () => ({
  showComposableApiErrorToast: showComposableApiErrorToastMock,
}))

interface TestItem {
  id: number
  name: string
}

interface TestQuery {
  page: number
  keyword: string
}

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

function createPageResponse(
  items: TestItem[],
  total = items.length,
): ApiResponse<PaginatedData<TestItem>> {
  return {
    result: true,
    data: {
      items,
      total,
      page: 1,
      per_page: 12,
      total_pages: 1,
    },
  }
}

function createListApi(list: BaseApi<TestItem, TestQuery>['list']): BaseApi<TestItem, TestQuery> {
  return { list }
}

describe('useBaseList', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    confirmMock.mockResolvedValue('confirm')
  })

  it('載入期間維持 loading，成功後更新列表與總數', async () => {
    const response = createDeferred<ApiResponse<PaginatedData<TestItem>>>()
    const list = vi.fn(() => response.promise)
    const state = useBaseList(createListApi(list), { page: 1, keyword: '' })

    const pending = state.fetchData()

    expect(state.isLoading.value).toBe(true)
    expect(list).toHaveBeenCalledWith({ page: 1, keyword: '' })

    response.resolve(createPageResponse([{ id: 1, name: '雞胸肉' }], 32))
    await pending

    expect(state.isLoading.value).toBe(false)
    expect(state.list.value).toEqual([{ id: 1, name: '雞胸肉' }])
    expect(state.total.value).toBe(32)
  })

  it('搜尋時回到第一頁，並以更新後的查詢條件載入資料', () => {
    const list = vi.fn(() => Promise.resolve(createPageResponse([])))
    const state = useBaseList(createListApi(list), { page: 3, keyword: '雞肉' })

    state.handleSearch()

    expect(state.queryParams.page).toBe(1)
    expect(list).toHaveBeenCalledWith({ page: 1, keyword: '雞肉' })
  })

  it('載入失敗時清空舊資料、結束 loading，並交由共用錯誤回饋處理', async () => {
    const error = new Error('Network unavailable')
    const list = vi
      .fn()
      .mockResolvedValueOnce(createPageResponse([{ id: 1, name: '舊資料' }], 1))
      .mockRejectedValueOnce(error)
    const state = useBaseList(createListApi(list), { page: 1, keyword: '' })

    await state.fetchData()
    await state.fetchData()

    expect(state.list.value).toEqual([])
    expect(state.total.value).toBe(0)
    expect(state.isLoading.value).toBe(false)
    expect(showComposableApiErrorToastMock).toHaveBeenCalledWith(error, '載入失敗', {
      silentCodes: ['RES_NOT_FOUND'],
    })
  })

  it('快速切換頁面時，較晚回來的舊回應不可覆蓋最新資料', async () => {
    const firstResponse = createDeferred<ApiResponse<PaginatedData<TestItem>>>()
    const secondResponse = createDeferred<ApiResponse<PaginatedData<TestItem>>>()
    const list = vi
      .fn()
      .mockReturnValueOnce(firstResponse.promise)
      .mockReturnValueOnce(secondResponse.promise)
    const state = useBaseList(createListApi(list), { page: 1, keyword: '' })

    const firstRequest = state.fetchData()
    state.queryParams.page = 2
    const secondRequest = state.fetchData()

    secondResponse.resolve(createPageResponse([{ id: 2, name: '第二頁資料' }]))
    await secondRequest
    firstResponse.resolve(createPageResponse([{ id: 1, name: '第一頁舊資料' }]))
    await firstRequest

    expect(state.list.value).toEqual([{ id: 2, name: '第二頁資料' }])
    expect(state.isLoading.value).toBe(false)
  })

  it('刪除 API 回傳 result false 時不誤報成功或刷新列表', async () => {
    const list = vi.fn(() => Promise.resolve(createPageResponse([])))
    const deleteItem = vi.fn(() =>
      Promise.resolve({
        data: false,
        message: '檔案仍被使用',
        result: false,
      }),
    )
    const state = useBaseList({ list, delete: deleteItem }, { page: 1, keyword: '' })

    const result = await state.handleDelete(9)

    expect(result).toBe(false)
    expect(deleteItem).toHaveBeenCalledWith(9)
    expect(errorMessageMock).toHaveBeenCalledWith('檔案仍被使用')
    expect(successMessageMock).not.toHaveBeenCalled()
    expect(list).not.toHaveBeenCalled()
  })

  it('刪除成功時 handleDelete 真的回傳 true，供呼叫端判斷後續動作（例如同步清掉本機快取）', async () => {
    const list = vi.fn(() => Promise.resolve(createPageResponse([])))
    const deleteItem = vi.fn(() => Promise.resolve({ data: true, result: true }))
    const state = useBaseList({ list, delete: deleteItem }, { page: 1, keyword: '' })

    const result = await state.handleDelete(9)

    expect(result).toBe(true)
    expect(successMessageMock).toHaveBeenCalled()
  })

  it('使用者取消確認框時 handleDelete 回傳 false，不呼叫刪除 API', async () => {
    confirmMock.mockRejectedValueOnce('cancel')
    const list = vi.fn(() => Promise.resolve(createPageResponse([])))
    const deleteItem = vi.fn(() => Promise.resolve({ data: true, result: true }))
    const state = useBaseList({ list, delete: deleteItem }, { page: 1, keyword: '' })

    const result = await state.handleDelete(9)

    expect(result).toBe(false)
    expect(deleteItem).not.toHaveBeenCalled()
  })

  it('api.delete 未定義時 handleDelete 回傳 false（不是 undefined）', async () => {
    const list = vi.fn(() => Promise.resolve(createPageResponse([])))
    const state = useBaseList({ list }, { page: 1, keyword: '' })

    const result = await state.handleDelete(9)

    expect(result).toBe(false)
  })

  it('載入失敗時 loadError 為 true，下一次成功載入後恢復 false', async () => {
    const list = vi
      .fn()
      .mockRejectedValueOnce(new Error('Network unavailable'))
      .mockResolvedValueOnce(createPageResponse([{ id: 1, name: '雞胸肉' }], 1))
    const state = useBaseList(createListApi(list), { page: 1, keyword: '' })

    await state.fetchData()
    expect(state.loadError.value).toBe(true)

    await state.fetchData()
    expect(state.loadError.value).toBe(false)
  })

  it('HTTP 2xx 但 result false 時提示錯誤並標記 loadError，不靜默', async () => {
    const list = vi.fn(() =>
      Promise.resolve({ result: false, message: '服務暫停' } as unknown as ApiResponse<
        PaginatedData<TestItem>
      >),
    )
    const state = useBaseList(createListApi(list), { page: 1, keyword: '' })

    await state.fetchData()

    expect(state.loadError.value).toBe(true)
    expect(errorMessageMock).toHaveBeenCalledWith('服務暫停')
  })

  it('刪除當頁最後一筆（page > 1）時退回上一頁再載入', async () => {
    const list = vi
      .fn()
      .mockResolvedValueOnce(createPageResponse([{ id: 13, name: '最後一筆' }], 13))
      .mockResolvedValue(createPageResponse([{ id: 1, name: '第一頁' }], 12))
    const deleteItem = vi.fn(() => Promise.resolve({ data: true, result: true }))
    const state = useBaseList({ list, delete: deleteItem }, { page: 2, keyword: '' })
    await state.fetchData()

    await state.handleDelete(13)

    expect(state.queryParams.page).toBe(1)
    expect(list).toHaveBeenLastCalledWith({ page: 1, keyword: '' })
  })
})
