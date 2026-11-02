import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import { AppError } from '@/core/http/errors'

import type { MenuItem, MenuItemCreate } from '../types'
import { toMenuItemListParams, useAdminMenuItems, type UseAdminMenuItemsReturn } from './useAdminMenuItems'

const mocks = vi.hoisted(() => ({
  list: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  remove: vi.fn(),
  showComposableApiErrorToast: vi.fn(),
  success: vi.fn(),
  error: vi.fn(),
  confirm: vi.fn(),
}))

vi.mock('../api', () => ({
  adminMenuItemAPI: {
    list: mocks.list,
    create: mocks.create,
    update: mocks.update,
    delete: mocks.remove,
  },
}))
vi.mock('@/core/ui/appErrorFeedback', () => ({
  showComposableApiErrorToast: mocks.showComposableApiErrorToast,
}))
vi.mock('element-plus', () => ({
  ElMessage: { success: mocks.success, error: mocks.error },
  ElMessageBox: { confirm: mocks.confirm },
}))

const item: MenuItem = {
  id: 7,
  name: '雞腿便當',
  description: null,
  price: 120,
  calories: 750.5,
  protein: 35.25,
  fat: 20,
  carbohydrates: 90.1,
  sodium: 1200,
  is_active: true,
  created_at: '2026-11-01T02:00:00Z',
  updated_at: '2026-11-02T02:00:00Z',
}

const payload: MenuItemCreate = {
  name: item.name,
  price: item.price,
  calories: item.calories,
  protein: item.protein,
  fat: item.fat,
  carbohydrates: item.carbohydrates,
  sodium: item.sodium,
  is_active: true,
}

const page = (items: MenuItem[]) => ({
  result: true,
  data: { items, total: items.length, page: 1, per_page: 20, total_pages: 1 },
})

const notFound = (): AppError =>
  new AppError({ message: '菜色不存在或已刪除', code: 'RES_NOT_FOUND', status: 404, handled: false })

async function setup(): Promise<UseAdminMenuItemsReturn> {
  let api: UseAdminMenuItemsReturn | undefined
  mount(
    defineComponent({
      setup() {
        api = useAdminMenuItems()
        return () => h('div')
      },
    }),
  )
  await flushPromises()
  if (!api) throw new Error('composable not initialised')
  return api
}

beforeEach(() => {
  vi.clearAllMocks()
  mocks.list.mockResolvedValue(page([item]))
  mocks.confirm.mockResolvedValue('confirm')
})

describe('toMenuItemListParams', () => {
  it('空關鍵字與「全部」篩選不送出，關鍵字去空白（F3）', () => {
    expect(
      toMenuItemListParams({ page: 1, keyword: '  ', is_active: null, sort_by: 'name' }),
    ).toEqual({ page: 1, sort_by: 'name' })
    expect(toMenuItemListParams({ keyword: ' 便當 ', is_active: false })).toEqual({
      keyword: '便當',
      is_active: false,
    })
  })
})

describe('useAdminMenuItems', () => {
  it('掛載時以預設參數載入第 1 頁（F1）', async () => {
    const api = await setup()
    expect(mocks.list).toHaveBeenCalledWith({
      page: 1,
      per_page: 20,
      sort_by: 'updated_at',
      order: 'desc',
    })
    expect(api.menuItems.value).toEqual([item])
  })

  it('搜尋時回到第 1 頁並帶新參數（F3）', async () => {
    const api = await setup()
    api.queryParams.page = 3
    api.queryParams.keyword = '雞'
    api.queryParams.is_active = true
    api.handleSearch()
    await flushPromises()
    expect(mocks.list).toHaveBeenLastCalledWith({
      page: 1,
      per_page: 20,
      keyword: '雞',
      is_active: true,
      sort_by: 'updated_at',
      order: 'desc',
    })
  })

  it('新增成功：提示一次並重讀列表（F5）', async () => {
    const api = await setup()
    mocks.create.mockResolvedValue({ result: true, data: item })
    await expect(api.createItem(payload)).resolves.toBe(true)
    await flushPromises()
    expect(mocks.success).toHaveBeenCalledTimes(1)
    expect(mocks.list).toHaveBeenCalledTimes(2)
  })

  it('同名 409 已由全域處理：回傳 false、不重複提示（F8）', async () => {
    const api = await setup()
    const conflict = new AppError({
      message: '已有同名菜色',
      code: 'RES_CONFLICT',
      status: 409,
      handled: true,
    })
    mocks.create.mockRejectedValue(conflict)
    await expect(api.createItem(payload)).resolves.toBe(false)
    expect(mocks.success).not.toHaveBeenCalled()
    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(conflict, '新增菜色失敗')
    expect(mocks.list).toHaveBeenCalledTimes(1)
  })

  it('修改成功回 ok；409 等其他錯誤回 failed', async () => {
    const api = await setup()
    mocks.update.mockResolvedValueOnce({ result: true, data: item })
    await expect(api.updateItem(7, { price: 130 })).resolves.toBe('ok')
    mocks.update.mockRejectedValueOnce(
      new AppError({ message: '已有同名菜色', code: 'RES_CONFLICT', status: 409, handled: true }),
    )
    await expect(api.updateItem(7, { name: '排骨便當' })).resolves.toBe('failed')
  })

  it('列表切換停用只送 is_active（F10）', async () => {
    const api = await setup()
    mocks.update.mockResolvedValue({ result: true, data: { ...item, is_active: false } })
    await expect(api.toggleActive(item, false)).resolves.toBe(true)
    expect(mocks.update).toHaveBeenCalledWith(7, { is_active: false })
    expect(mocks.success).toHaveBeenCalledWith('「雞腿便當」已停用')
  })

  it('刪除：確認後呼叫 DELETE、提示一次並重讀（F11）', async () => {
    const api = await setup()
    mocks.remove.mockResolvedValue({ result: true, data: true })
    await expect(api.deleteItem(item)).resolves.toBe(true)
    await flushPromises()
    expect(mocks.remove).toHaveBeenCalledWith(7)
    expect(mocks.success).toHaveBeenCalledTimes(1)
    expect(mocks.list).toHaveBeenCalledTimes(2)
  })

  it('刪除時取消確認：不發請求（F11）', async () => {
    const api = await setup()
    mocks.confirm.mockRejectedValue('cancel')
    await expect(api.deleteItem(item)).resolves.toBe(false)
    expect(mocks.remove).not.toHaveBeenCalled()
  })

  it('修改遇到 404：提示一次並重讀列表（F12）', async () => {
    const api = await setup()
    const error = notFound()
    mocks.update.mockRejectedValue(error)
    await expect(api.updateItem(7, { price: 130 })).resolves.toBe('not_found')
    await flushPromises()
    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(error, '更新菜色失敗')
    expect(mocks.list).toHaveBeenCalledTimes(2)
  })

  it('刪除遇到 404：提示一次並重讀列表（F12）', async () => {
    const api = await setup()
    const error = notFound()
    mocks.remove.mockRejectedValue(error)
    await expect(api.deleteItem(item)).resolves.toBe(false)
    await flushPromises()
    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(error, '刪除菜色失敗')
    expect(mocks.list).toHaveBeenCalledTimes(2)
  })
})
