import { beforeEach, describe, expect, it, vi } from 'vitest'
import { financeAccountAPI } from './accounts'
import { financeBudgetAPI } from './budgets'
import { financeCategoryAPI } from './categories'
import { financeGoalAPI } from './goals'

const mocks = vi.hoisted(() => ({ get: vi.fn() }))

vi.mock('@/core/http/request', () => ({ default: { get: mocks.get } }))

const BACKEND_MAX_PER_PAGE = 100

/** 模擬後端：per_page 上限 100，依 page 回傳切片 */
function installFakeBackend(totalItems: number): void {
  const all = Array.from({ length: totalItems }, (_, i) => ({ id: i + 1 }))
  mocks.get.mockImplementation(
    async (_url: string, config?: { params?: { page?: number; per_page?: number } }) => {
      const page = config?.params?.page ?? 1
      const perPage = Math.min(config?.params?.per_page ?? 20, BACKEND_MAX_PER_PAGE)
      const items = all.slice((page - 1) * perPage, page * perPage)
      return {
        result: true,
        data: {
          items,
          total: totalItems,
          page,
          per_page: perPage,
          total_pages: Math.max(1, Math.ceil(totalItems / perPage)),
        },
      }
    },
  )
}

describe('finance API 載入全部（C-X03-2：後端 per_page 上限 100，超過需分頁取完）', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  const cases = [
    ['帳戶', financeAccountAPI],
    ['分類', financeCategoryAPI],
    ['預算', financeBudgetAPI],
    ['目標', financeGoalAPI],
  ] as const

  it.each(cases)('%s listAll：101 筆不被截斷', async (_name, api) => {
    installFakeBackend(101)

    const res = await api.listAll()

    expect(res.data.items).toHaveLength(101)
    expect(res.data.total).toBe(101)
    expect(mocks.get).toHaveBeenCalledTimes(2)
  })

  it.each(cases)('%s listAll：剛好 100 筆只打一次', async (_name, api) => {
    installFakeBackend(100)

    const res = await api.listAll()

    expect(res.data.items).toHaveLength(100)
    expect(mocks.get).toHaveBeenCalledTimes(1)
  })

  it('listAll 保留呼叫端的篩選參數並忽略 page', async () => {
    installFakeBackend(150)

    await financeGoalAPI.listAll({ status: 'active', page: 3 })

    expect(mocks.get).toHaveBeenNthCalledWith(
      1,
      '/v1/finance/goals/',
      expect.objectContaining({ params: expect.objectContaining({ status: 'active', page: 1 }) }),
    )
  })

  it('既有單頁 list 仍只取一頁（重現：101 筆被截斷成 100）', async () => {
    installFakeBackend(101)

    const res = await financeAccountAPI.list()

    expect(res.data.items).toHaveLength(100)
  })

  it('第一頁失敗（result:false）直接回傳，不再往下打', async () => {
    mocks.get.mockResolvedValue({ result: false, message: 'x', data: null })

    const res = await financeAccountAPI.listAll()

    expect(res.result).toBe(false)
    expect(mocks.get).toHaveBeenCalledTimes(1)
  })
})
