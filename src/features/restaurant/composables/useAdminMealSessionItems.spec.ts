import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h, reactive } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { AppError } from '@/core/http/errors'
import { mealSession, mealSessionItem } from '../test/mealSessionFixtures'
import {
  useAdminMealSessionItems,
  type UseAdminMealSessionItemsReturn,
} from './useAdminMealSessionItems'

const mocks = vi.hoisted(() => ({
  list: vi.fn(),
  add: vi.fn(),
  update: vi.fn(),
  remove: vi.fn(),
  getById: vi.fn(),
  publish: vi.fn(),
  close: vi.fn(),
  cancel: vi.fn(),
  success: vi.fn(),
  error: vi.fn(),
  confirm: vi.fn(),
  replace: vi.fn(),
}))
vi.mock('../api', () => ({ adminMealSessionItemAPI: mocks, adminMealSessionAPI: mocks }))
vi.mock('element-plus', () => ({
  ElMessage: { success: mocks.success, error: mocks.error },
  ElMessageBox: { confirm: mocks.confirm },
}))
const route = reactive({ params: { id: '18' } })
vi.mock('vue-router', () => ({
  useRoute: () => route,
  useRouter: () => ({ replace: mocks.replace }),
}))

async function setup(): Promise<UseAdminMealSessionItemsReturn> {
  let api: UseAdminMealSessionItemsReturn | undefined
  mount(
    defineComponent({
      setup() {
        api = useAdminMealSessionItems()
        return () => h('div')
      },
    }),
  )
  await flushPromises()
  if (!api) throw new Error('composable not initialised')
  return api
}
const failure = (status: number, message: string, handled = false): AppError =>
  new AppError({
    status,
    message,
    handled,
    code: status === 404 ? 'RES_NOT_FOUND' : 'RES_CONFLICT',
  })

enableAutoUnmount(afterEach)
beforeEach(() => {
  vi.resetAllMocks()
  vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-11-02T02:00:00Z'))
  route.params.id = '18'
  mocks.getById.mockResolvedValue({ result: true, data: { ...mealSession } })
  mocks.list.mockResolvedValue({ result: true, data: [{ ...mealSessionItem }] })
  mocks.confirm.mockResolvedValue('confirm')
  mocks.replace.mockResolvedValue(undefined)
})
afterEach(() => vi.restoreAllMocks())

describe('useAdminMealSessionItems', () => {
  it('讀取餐次與完整菜色列表，建立可編輯份數（J1、J2）', async () => {
    const api = await setup()
    expect(mocks.getById).toHaveBeenCalledExactlyOnceWith(18)
    expect(mocks.list).toHaveBeenCalledExactlyOnceWith(18)
    expect(api.items.value).toEqual([mealSessionItem])
    expect(api.capacityDrafts.value[31]).toBe(30)
    expect(api.isLoading.value).toBe(false)
    expect(api.loadError.value).toBe(false)
  })

  it('加入成功只提示一次並關閉對話框；移除後可以重新加入（J2、J8）', async () => {
    mocks.list.mockResolvedValue({ result: true, data: [] })
    const api = await setup()
    mocks.add.mockResolvedValue({ result: true, data: mealSessionItem })
    api.openAdd()
    expect(await api.addItem(7, 30)).toBe(true)
    expect(mocks.add).toHaveBeenCalledExactlyOnceWith(18, { menu_item_id: 7, capacity: 30 })
    expect(api.showAddDialog.value).toBe(false)
    expect(api.addedIds.value.has(7)).toBe(true)
    mocks.remove.mockResolvedValue({ result: true, data: true })
    expect(await api.removeItem(mealSessionItem)).toBe(true)
    expect(mocks.confirm).toHaveBeenCalledTimes(1)
    expect(mocks.remove).toHaveBeenCalledExactlyOnceWith(18, 31)
    expect(api.items.value).toEqual([])
    expect(api.addedIds.value.has(7)).toBe(false)
    expect(await api.addItem(7, 30)).toBe(true)
    expect(mocks.success.mock.calls.map(([message]) => message)).toEqual([
      '菜色已加入訂購餐次',
      '菜色已移除',
      '菜色已加入訂購餐次',
    ])
  })

  it.each([false, true])('加入遇停用 409：handled=%s，保留對話框並重讀（J5）', async (handled) => {
    mocks.list.mockResolvedValue({ result: true, data: [] })
    const api = await setup()
    api.openAdd()
    const error = failure(409, '此菜色已停用，不能加入訂購餐次', handled)
    mocks.add.mockRejectedValueOnce(error)
    if (handled) mocks.error(error.message)
    expect(await api.addItem(7, 30)).toBe(false)
    expect(api.showAddDialog.value).toBe(true)
    expect(mocks.error).toHaveBeenCalledExactlyOnceWith(error.message)
    expect(mocks.success).not.toHaveBeenCalled()
    expect(mocks.list).toHaveBeenCalledTimes(2)
  })

  it('份數未變更與開放狀態未變更不 PATCH；更動後更新回應值（J6、J7）', async () => {
    const api = await setup()
    expect(await api.updateCapacity(mealSessionItem)).toBe(false)
    expect(await api.toggleOpen(mealSessionItem, true)).toBe(false)
    expect(mocks.update).not.toHaveBeenCalled()
    api.capacityDrafts.value[31] = 40
    mocks.update.mockResolvedValueOnce({ result: true, data: { ...mealSessionItem, capacity: 40 } })
    expect(await api.updateCapacity(mealSessionItem)).toBe(true)
    expect(mocks.update).toHaveBeenLastCalledWith(18, 31, { capacity: 40 })
    expect(api.items.value[0]?.capacity).toBe(40)
    mocks.update.mockResolvedValueOnce({
      result: true,
      data: { ...mealSessionItem, is_open_for_new: false },
    })
    expect(await api.toggleOpen(mealSessionItem, false)).toBe(true)
    expect(mocks.update).toHaveBeenLastCalledWith(18, 31, { is_open_for_new: false })
    expect(api.items.value[0]?.is_open_for_new).toBe(false)
    mocks.update.mockResolvedValueOnce({ result: true, data: mealSessionItem })
    expect(await api.toggleOpen(api.items.value[0]!, true)).toBe(true)
    expect(mocks.success).toHaveBeenCalledTimes(3)
  })

  it.each([undefined, 0, 10000, 1.5, 4])('不送非法或低於已售的份數 %s', async (capacity) => {
    const sold = { ...mealSessionItem, sold_qty: 5 }
    mocks.list.mockResolvedValue({ result: true, data: [sold] })
    const api = await setup()
    api.capacityDrafts.value[31] = capacity
    expect(await api.updateCapacity(sold)).toBe(false)
    expect(mocks.update).not.toHaveBeenCalled()
    expect(api.capacityDrafts.value[31]).toBe(30)
  })

  it.each(['cancel', 'close'])('移除確認框 %s 不發請求、不顯示錯誤', async (reason) => {
    const api = await setup()
    mocks.confirm.mockRejectedValueOnce(reason)
    expect(await api.removeItem(mealSessionItem)).toBe(false)
    expect(mocks.remove).not.toHaveBeenCalled()
    expect(mocks.error).not.toHaveBeenCalled()
    expect(api.isSubmitting.value).toBe(false)
  })

  it('已售不能移除；已加入不能再加；50 道達上限不能開對話框', async () => {
    const api = await setup()
    expect(await api.removeItem({ ...mealSessionItem, sold_qty: 1 })).toBe(false)
    expect(mocks.confirm).not.toHaveBeenCalled()
    expect(await api.addItem(7, 20)).toBe(false)
    api.items.value = Array.from({ length: 50 }, (_, id) => ({ ...mealSessionItem, id }))
    api.openAdd()
    expect(api.showAddDialog.value).toBe(false)
    expect(await api.addItem(8, 30)).toBe(false)
    expect(mocks.add).not.toHaveBeenCalled()
  })

  it('餐次與菜色同時 404 只提示一次並返回列表（J17）', async () => {
    mocks.getById.mockRejectedValueOnce(failure(404, '訂購餐次不存在或已刪除'))
    mocks.list.mockRejectedValueOnce(failure(404, '訂購餐次不存在或已刪除'))
    const api = await setup()
    expect(mocks.error).toHaveBeenCalledExactlyOnceWith('訂購餐次不存在或已刪除')
    expect(mocks.replace).toHaveBeenCalledExactlyOnceWith({ name: 'admin-restaurant-sessions' })
    expect(api.loadError.value).toBe(true)
  })

  it('寫入餐次 404 直接返回；item 404 重讀列表（J17）', async () => {
    const api = await setup()
    mocks.update.mockRejectedValueOnce(failure(404, '這道菜色不在此訂購餐次中'))
    expect(await api.toggleOpen(mealSessionItem, false)).toBe(false)
    expect(mocks.error).toHaveBeenCalledExactlyOnceWith('這道菜色不在此訂購餐次中')
    expect(mocks.replace).not.toHaveBeenCalled()
    expect(mocks.list).toHaveBeenCalledTimes(2)
    mocks.error.mockClear()
    mocks.update.mockRejectedValueOnce(failure(404, '訂購餐次不存在或已刪除', true))
    await api.toggleOpen(mealSessionItem, false)
    expect(mocks.error).not.toHaveBeenCalled()
    expect(mocks.replace).toHaveBeenCalledExactlyOnceWith({ name: 'admin-restaurant-sessions' })
  })

  it.each(['update', 'remove'] as const)(
    '%s 的 409 顯示一則訊息並重讀；份數恢復為伺服器資料',
    async (action) => {
      const api = await setup()
      const message =
        action === 'update'
          ? '備料量不能低於已售出與保留中的份數'
          : '已有人購買或保留的菜色不能移除，請改為停止新增'
      mocks[action].mockRejectedValueOnce(failure(409, message))
      api.capacityDrafts.value[31] = 20
      if (action === 'update') await api.updateCapacity(mealSessionItem)
      else await api.removeItem(mealSessionItem)
      expect(mocks.error).toHaveBeenCalledExactlyOnceWith(message)
      expect(mocks.list).toHaveBeenCalledTimes(2)
      expect(api.items.value).toEqual([mealSessionItem])
      expect(api.capacityDrafts.value[31]).toBe(30)
    },
  )

  it('沒有開放菜色先擋發布；恢復後可發布、收單、重新開放與確認取消（J9、J11）', async () => {
    const api = await setup()
    api.items.value = []
    expect(await api.publishSession()).toBe(false)
    expect(mocks.publish).not.toHaveBeenCalled()
    api.items.value = [mealSessionItem]
    const published = { ...mealSession, status: 'published', is_accepting_orders: true }
    mocks.publish.mockResolvedValue({ result: true, data: published })
    expect(await api.publishSession()).toBe(true)
    expect(api.actions.value?.badge).toBe('接單中')
    mocks.close.mockResolvedValue({ result: true, data: { ...mealSession, status: 'closed' } })
    expect(await api.closeSession()).toBe(true)
    expect(await api.publishSession()).toBe(true)
    mocks.cancel.mockResolvedValue({ result: true, data: { ...mealSession, status: 'cancelled' } })
    expect(await api.cancelSession()).toBe(true)
    expect(mocks.confirm).toHaveBeenCalledWith(
      '取消後不能再修改，同一天同一餐可以另建新的。顧客在這一餐的購物車會一併結束。',
      '取消訂購餐次',
      expect.any(Object),
    )
    expect(mocks.success.mock.calls.map(([message]) => message)).toEqual([
      '訂購餐次已發布',
      '訂購餐次已收單',
      '訂購餐次已重新開放',
      '訂購餐次已取消',
    ])
    expect(api.isReadOnly.value).toBe(true)
  })

  it.each(['published', 'closed', 'cancelled'] as const)(
    '%s 的菜色寫入規則（J12、J13）',
    async (status) => {
      mocks.getById.mockResolvedValue({
        result: true,
        data: { ...mealSession, status, order_cutoff_at: '2026-11-01T00:00:00Z' },
      })
      const api = await setup()
      mocks.update.mockResolvedValue({
        result: true,
        data: { ...mealSessionItem, is_open_for_new: false },
      })
      expect(await api.toggleOpen(mealSessionItem, false)).toBe(status !== 'cancelled')
      expect(mocks.update).toHaveBeenCalledTimes(status === 'cancelled' ? 0 : 1)
    },
  )

  it('送出期間防止 Enter／blur 與確認框重複請求', async () => {
    const api = await setup()
    let finish!: (value: { result: boolean; data: typeof mealSessionItem }) => void
    mocks.update.mockReturnValueOnce(
      new Promise((resolve) => {
        finish = resolve
      }),
    )
    api.capacityDrafts.value[31] = 40
    const pending = api.updateCapacity(mealSessionItem)
    expect(api.isSubmitting.value).toBe(true)
    expect(await api.updateCapacity(mealSessionItem)).toBe(false)
    expect(await api.removeItem(mealSessionItem)).toBe(false)
    expect(mocks.confirm).not.toHaveBeenCalled()
    finish({ result: true, data: { ...mealSessionItem, capacity: 40 } })
    await pending
    expect(mocks.update).toHaveBeenCalledTimes(1)
    expect(api.isSubmitting.value).toBe(false)
  })

  it('無效 id 不呼叫 API，返回列表', async () => {
    route.params.id = '-1'
    await setup()
    expect(mocks.getById).not.toHaveBeenCalled()
    expect(mocks.list).not.toHaveBeenCalled()
    expect(mocks.replace).toHaveBeenCalledWith({ name: 'admin-restaurant-sessions' })
  })

  it('非預期讀取或確認框錯誤有記錄與提示，不被吞掉', async () => {
    const log = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    mocks.getById.mockRejectedValueOnce(new Error('unexpected read failure'))
    const api = await setup()
    expect(api.loadError.value).toBe(true)
    expect(mocks.error).toHaveBeenCalledExactlyOnceWith('讀取訂購餐次失敗')
    await api.fetchData()
    mocks.error.mockClear()
    mocks.confirm.mockRejectedValueOnce(new Error('unexpected confirm failure'))
    expect(await api.removeItem(mealSessionItem)).toBe(false)
    expect(mocks.remove).not.toHaveBeenCalled()
    expect(mocks.error).toHaveBeenCalledExactlyOnceWith('移除菜色失敗')
    expect(log).toHaveBeenCalledTimes(2)
  })

  it('別處取消造成 409 後重讀餐次並轉為唯讀，關閉加入對話框', async () => {
    const api = await setup()
    api.openAdd()
    mocks.getById.mockResolvedValueOnce({
      result: true,
      data: { ...mealSession, status: 'cancelled' },
    })
    mocks.update.mockRejectedValueOnce(failure(409, '已取消的訂購餐次不能修改', true))
    await api.toggleOpen(mealSessionItem, false)
    expect(api.isReadOnly.value).toBe(true)
    expect(api.showAddDialog.value).toBe(false)
    expect(mocks.error).not.toHaveBeenCalled()
  })

  it('同頁切換餐次時，忽略較晚回來的舊餐次與菜色', async () => {
    let finishSession!: (value: { result: boolean; data: typeof mealSession }) => void
    let finishItems!: (value: { result: boolean; data: (typeof mealSessionItem)[] }) => void
    mocks.getById.mockReturnValueOnce(
      new Promise((resolve) => {
        finishSession = resolve
      }),
    )
    mocks.list.mockReturnValueOnce(
      new Promise((resolve) => {
        finishItems = resolve
      }),
    )
    const api = await setup()
    mocks.getById.mockResolvedValueOnce({ result: true, data: { ...mealSession, id: 19 } })
    mocks.list.mockResolvedValueOnce({ result: true, data: [] })
    route.params.id = '19'
    await flushPromises()
    expect(api.session.value?.id).toBe(19)
    expect(api.items.value).toEqual([])
    finishSession({ result: true, data: mealSession })
    finishItems({ result: true, data: [mealSessionItem] })
    await flushPromises()
    expect(api.session.value?.id).toBe(19)
    expect(api.items.value).toEqual([])
    expect(api.isLoading.value).toBe(false)
  })
})
