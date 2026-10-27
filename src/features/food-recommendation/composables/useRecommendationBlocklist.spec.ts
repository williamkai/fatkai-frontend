import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { BlocklistItem } from '../types'
import {
  useRecommendationBlocklist,
  type UseRecommendationBlocklistReturn,
} from './useRecommendationBlocklist'

const mocks = vi.hoisted(() => ({
  list: vi.fn(),
  remove: vi.fn(),
  removeMany: vi.fn(),
  confirm: vi.fn(() => Promise.resolve('confirm')),
  error: vi.fn(),
  success: vi.fn(),
}))

vi.mock('../api', () => ({
  recommendationBlocklistAPI: {
    list: mocks.list,
    remove: mocks.remove,
    removeMany: mocks.removeMany,
  },
}))
vi.mock('@/core/ui/appErrorFeedback', () => ({ showComposableApiErrorToast: vi.fn() }))
vi.mock('element-plus', () => ({
  ElMessage: { error: mocks.error, success: mocks.success },
  ElMessageBox: { confirm: mocks.confirm },
}))

function item(foodId: number): BlocklistItem {
  return {
    food_id: foodId,
    name: `食物${foodId}`,
    brand: null,
    image_url: null,
    category_name: null,
    blocked_at: '2026-10-21T00:00:00Z',
  }
}

function page(items: BlocklistItem[], pageNo = 1) {
  return {
    result: true,
    data: { items, total: items.length, page: pageNo, per_page: 20, total_pages: 1 },
  }
}

async function setup(): Promise<UseRecommendationBlocklistReturn> {
  let api!: UseRecommendationBlocklistReturn
  mount(
    defineComponent({
      setup() {
        api = useRecommendationBlocklist()
        return () => h('div')
      },
    }),
  )
  await flushPromises()
  return api
}

describe('useRecommendationBlocklist', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.confirm.mockResolvedValue('confirm')
  })

  it('掛載時載入第一頁', async () => {
    mocks.list.mockResolvedValue(page([item(1), item(2)]))
    const api = await setup()
    expect(mocks.list).toHaveBeenCalledWith(expect.objectContaining({ page: 1, per_page: 20 }))
    expect(api.list.value.map((entry) => entry.food_id)).toEqual([1, 2])
  })

  it('全選本頁與取消全選', async () => {
    mocks.list.mockResolvedValue(page([item(1), item(2)]))
    const api = await setup()
    api.toggleSelectAll()
    expect(api.selectedIds.value).toEqual([1, 2])
    expect(api.isAllSelected()).toBe(true)
    api.toggleSelectAll()
    expect(api.selectedIds.value).toEqual([])
  })

  it('換頁時清空勾選，避免批次移出動到看不見的項目', async () => {
    mocks.list.mockResolvedValue(page([item(1), item(2)]))
    const api = await setup()
    api.toggleSelectAll()
    expect(api.selectedIds.value).toEqual([1, 2])

    api.changePage(2)
    await flushPromises()

    expect(api.selectedIds.value).toEqual([])
  })

  it('單筆移出走單筆 API，確認後重新載入', async () => {
    mocks.list.mockResolvedValue(page([item(1), item(2)]))
    mocks.remove.mockResolvedValue({ result: true, data: true })
    const api = await setup()

    const ok = await api.removeOne(item(1))
    await flushPromises()

    expect(ok).toBe(true)
    expect(mocks.remove).toHaveBeenCalledWith(1)
    expect(mocks.removeMany).not.toHaveBeenCalled()
    expect(mocks.list).toHaveBeenCalledTimes(2)
  })

  it.each([0, -5])('只勾選一筆 id=%i 時仍走單筆 API', async (foodId: number) => {
    mocks.list.mockResolvedValue(page([item(foodId)]))
    mocks.remove.mockResolvedValue({ result: true, data: true })
    const api = await setup()
    api.toggleSelected(foodId)

    expect(await api.removeSelected()).toBe(true)
    expect(mocks.remove).toHaveBeenCalledWith(foodId)
    expect(mocks.removeMany).not.toHaveBeenCalled()
  })

  it('批次移出一次送出所有勾選，不逐筆呼叫', async () => {
    mocks.list.mockResolvedValue(page([item(1), item(2), item(3)]))
    mocks.removeMany.mockResolvedValue({ result: true, data: { affected_count: 3 } })
    const api = await setup()
    api.toggleSelectAll()

    const ok = await api.removeSelected()
    await flushPromises()

    expect(ok).toBe(true)
    expect(mocks.removeMany).toHaveBeenCalledTimes(1)
    expect(mocks.removeMany).toHaveBeenCalledWith([1, 2, 3])
    expect(mocks.remove).not.toHaveBeenCalled()
    expect(api.selectedIds.value).toEqual([])
  })

  it('取消確認對話框時不呼叫 API', async () => {
    mocks.list.mockResolvedValue(page([item(1)]))
    mocks.confirm.mockRejectedValue('cancel')
    const api = await setup()
    api.toggleSelected(1)

    expect(await api.removeSelected()).toBe(false)
    expect(mocks.removeMany).not.toHaveBeenCalled()
  })

  it('沒有勾選時批次移出不做事', async () => {
    mocks.list.mockResolvedValue(page([item(1)]))
    const api = await setup()
    expect(await api.removeSelected()).toBe(false)
    expect(mocks.confirm).not.toHaveBeenCalled()
  })

  it('移空非第一頁時退回上一頁', async () => {
    mocks.list
      .mockResolvedValueOnce(page([item(1)], 2))
      .mockResolvedValueOnce(page([], 2))
      .mockResolvedValueOnce(page([item(9)], 1))
    mocks.remove.mockResolvedValue({ result: true, data: true })
    const api = await setup()
    api.queryParams.page = 2

    await api.removeOne(item(1))
    await flushPromises()

    expect(api.queryParams.page).toBe(1)
    expect(api.list.value.map((entry) => entry.food_id)).toEqual([9])
  })
})
