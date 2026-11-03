import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { AppError } from '@/core/http/errors'
import { mealSession, mealSessionForm, mealSessionPage } from '../test/mealSessionFixtures'
import { toMealSessionCreate } from '../utils/mealSessionForm'
import {
  useAdminMealSessionPage,
  type UseAdminMealSessionPageReturn,
} from './useAdminMealSessionPage'
import { toMealSessionListParams } from './useAdminMealSessions'

const mocks = vi.hoisted(() => ({
  list: vi.fn(),
  getById: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  delete: vi.fn(),
  publish: vi.fn(),
  close: vi.fn(),
  cancel: vi.fn(),
  success: vi.fn(),
  error: vi.fn(),
  confirm: vi.fn(),
}))
vi.mock('../api', () => ({ adminMealSessionAPI: mocks }))
vi.mock('element-plus', () => ({
  ElMessage: { success: mocks.success, error: mocks.error },
  ElMessageBox: { confirm: mocks.confirm },
}))

async function setup(): Promise<UseAdminMealSessionPageReturn> {
  let api: UseAdminMealSessionPageReturn | undefined
  mount(
    defineComponent({
      setup() {
        api = useAdminMealSessionPage()
        return () => h('div')
      },
    }),
  )
  await flushPromises()
  if (!api) throw new Error('composable not initialised')
  return api
}

const error = (status: number, handled = false): AppError =>
  new AppError({
    status,
    handled,
    code: status === 404 ? 'RES_NOT_FOUND' : 'RES_CONFLICT',
    message: status === 404 ? '訂購餐次不存在或已刪除' : '已過收單截止，請先延後收單截止再發布',
  })

enableAutoUnmount(afterEach)
beforeEach(() => {
  vi.clearAllMocks()
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-11-01T17:00:00Z'))
  mocks.list.mockResolvedValue(mealSessionPage([{ ...mealSession }]))
  mocks.getById.mockResolvedValue({ result: true, data: { ...mealSession } })
  mocks.confirm.mockResolvedValue('confirm')
})
afterEach(() => {
  vi.restoreAllMocks()
  vi.useRealTimers()
})

describe('useAdminMealSessions', () => {
  it('列表發布沒有開放菜色的餐次：只有一則後端訊息並重讀（J10）', async () => {
    const api = await setup()
    const message = '至少要有一道開放新增的菜色才能發布'
    mocks.publish.mockRejectedValueOnce(
      new AppError({ status: 409, handled: true, code: 'RES_CONFLICT', message }),
    )
    mocks.error(message)
    expect(await api.publishSession(mealSession)).toBe('failed')
    expect(mocks.error).toHaveBeenCalledExactlyOnceWith(message)
    expect(mocks.list).toHaveBeenCalledTimes(2)
    expect(api.sessions.value[0]?.status).toBe('draft')
  })
  it('移除空日期與全部篩選；保留有效值', () => {
    expect(
      toMealSessionListParams({
        page: 1,
        start_date: '',
        end_date: undefined,
        status: null,
        meal_type: null,
        order: 'asc',
      }),
    ).toEqual({ page: 1, order: 'asc' })
    expect(
      toMealSessionListParams({
        start_date: '2026-11-02',
        end_date: '2026-11-04',
        status: 'published',
        meal_type: 'lunch',
      }),
    ).toEqual({
      start_date: '2026-11-02',
      end_date: '2026-11-04',
      status: 'published',
      meal_type: 'lunch',
    })
  })

  it('預設今天台北起、20 筆、遞增（H1）', async () => {
    const api = await setup()
    expect(mocks.list).toHaveBeenCalledWith({
      page: 1,
      per_page: 20,
      start_date: '2026-11-02',
      order: 'asc',
    })
    expect(api.sessions.value).toEqual([mealSession])
  })

  it('日期、狀態、餐別、排序篩選回到第一頁；換頁保留篩選（H18）', async () => {
    const api = await setup()
    Object.assign(api.queryParams, {
      page: 4,
      start_date: '',
      end_date: '2026-11-04',
      status: 'closed',
      meal_type: 'dinner',
      order: 'desc',
    })
    api.handleSearch()
    await flushPromises()
    expect(mocks.list).toHaveBeenLastCalledWith({
      page: 1,
      per_page: 20,
      end_date: '2026-11-04',
      status: 'closed',
      meal_type: 'dinner',
      order: 'desc',
    })
    api.changePage(2)
    await flushPromises()
    expect(mocks.list).toHaveBeenLastCalledWith(
      expect.objectContaining({ page: 2, status: 'closed' }),
    )
  })

  it('新增草稿一則成功提示，關閉表單並重讀列表（H3）', async () => {
    const api = await setup()
    mocks.create.mockResolvedValueOnce({ result: true, data: mealSession })
    api.openCreate()
    await api.handleSubmit(mealSessionForm)
    expect(mocks.create).toHaveBeenCalledExactlyOnceWith(toMealSessionCreate(mealSessionForm))
    expect(mocks.success).toHaveBeenCalledExactlyOnceWith('訂購餐次已新增')
    expect(api.showDialog.value).toBe(false)
    expect(mocks.list).toHaveBeenCalledTimes(2)
  })

  it('重複餐次 409 不重複全域 toast；表單保留內容並重讀（H5）', async () => {
    const api = await setup()
    mocks.create.mockRejectedValueOnce(
      new AppError({
        status: 409,
        handled: true,
        code: 'RES_CONFLICT',
        message: '這個供餐日已有相同餐別的訂購餐次',
      }),
    )
    api.openCreate()
    await api.handleSubmit(mealSessionForm)
    expect(api.showDialog.value).toBe(true)
    expect(mocks.error).not.toHaveBeenCalled()
    expect(mocks.success).not.toHaveBeenCalled()
    expect(mocks.list).toHaveBeenCalledTimes(2)
  })

  it('編輯草稿只送日期、餐別及連動的取餐時間；未變更不 PATCH（H6）', async () => {
    const api = await setup()
    await api.openEdit(mealSession)
    await api.handleSubmit(mealSessionForm)
    expect(mocks.update).not.toHaveBeenCalled()
    expect(api.showDialog.value).toBe(false)
    await api.openEdit(mealSession)
    mocks.update.mockResolvedValueOnce({
      result: true,
      data: { ...mealSession, service_date: '2026-11-04', meal_type: 'dinner' },
    })
    await api.handleSubmit({ ...mealSessionForm, service_date: '2026-11-04', meal_type: 'dinner' })
    expect(mocks.update).toHaveBeenCalledExactlyOnceWith(18, {
      service_date: '2026-11-04',
      meal_type: 'dinner',
      pickup_start_at: '2026-11-04T03:30:00.000Z',
      pickup_end_at: '2026-11-04T05:30:00.000Z',
    })
    expect(mocks.success).toHaveBeenCalledExactlyOnceWith('訂購餐次已更新')
  })

  it('發布、收單、重新開放、取消各更新回應資料並重讀（H7、H9～H12）', async () => {
    const api = await setup()
    mocks.publish.mockResolvedValue({
      result: true,
      data: { ...mealSession, status: 'published', is_accepting_orders: true },
    })
    await api.publishSession(mealSession)
    await flushPromises()
    mocks.close.mockResolvedValue({ result: true, data: { ...mealSession, status: 'closed' } })
    await api.closeSession({ ...mealSession, status: 'published' })
    expect(mocks.confirm).not.toHaveBeenCalled()
    await api.publishSession({ ...mealSession, status: 'closed' })
    expect(mocks.success.mock.calls.map(([message]) => message)).toEqual([
      '訂購餐次已發布',
      '訂購餐次已收單',
      '訂購餐次已重新開放',
    ])
    mocks.cancel.mockResolvedValue({ result: true, data: { ...mealSession, status: 'cancelled' } })
    mocks.list.mockResolvedValue(mealSessionPage([{ ...mealSession, status: 'cancelled' }]))
    await api.cancelSession({ ...mealSession, status: 'closed' })
    expect(mocks.confirm).toHaveBeenCalledWith(
      '取消後不能再修改，同一天同一餐可以另建新的。顧客在這一餐的購物車會一併結束。',
      '取消訂購餐次',
      expect.any(Object),
    )
    expect(api.sessions.value[0]?.status).toBe('cancelled')
    mocks.create.mockResolvedValueOnce({ result: true, data: { ...mealSession, id: 19 } })
    expect(await api.createSession(toMealSessionCreate(mealSessionForm))).toBe('ok')
    expect(mocks.list).toHaveBeenCalledTimes(6)
  })

  it('取消確認框按返回不送 API、不出錯誤提示', async () => {
    const api = await setup()
    mocks.confirm.mockRejectedValueOnce('cancel')
    expect(await api.cancelSession(mealSession)).toBe('failed')
    expect(mocks.cancel).not.toHaveBeenCalled()
    expect(mocks.error).not.toHaveBeenCalled()
  })

  it('刪除走 BaseList 確認與一則成功提示（H13）', async () => {
    const api = await setup()
    mocks.delete.mockResolvedValueOnce({ result: true, data: true })
    expect(await api.deleteSession(mealSession)).toBe(true)
    expect(mocks.confirm).toHaveBeenCalledTimes(1)
    expect(mocks.delete).toHaveBeenCalledExactlyOnceWith(18)
    expect(mocks.success).toHaveBeenCalledExactlyOnceWith('刪除成功')
    expect(mocks.list).toHaveBeenCalledTimes(2)
  })

  it.each(['publish', 'close', 'cancel', 'delete', 'update', 'getById'] as const)(
    '%s 的 404／409 都重讀列表；toast 只補未處理者（H16、H17）',
    async (action) => {
      for (const status of [404, 409]) {
        const api = await setup()
        mocks.list.mockClear()
        mocks.error.mockClear()
        const failure = error(status, status === 409)
        mocks[action].mockRejectedValueOnce(failure)
        if (status === 409) mocks.error(failure.message) // 模擬全域處理已顯示的一則。
        if (action === 'publish') await api.publishSession(mealSession)
        else if (action === 'close') await api.closeSession(mealSession)
        else if (action === 'cancel') await api.cancelSession(mealSession)
        else if (action === 'delete') await api.deleteSession(mealSession)
        else if (action === 'update')
          expect(await api.updateSession(18, {})).toBe(status === 404 ? 'not_found' : 'failed')
        else await api.getSession(18)
        expect(mocks.error).toHaveBeenCalledExactlyOnceWith(failure.message)
        expect(mocks.list).toHaveBeenCalledTimes(1)
      }
    },
  )

  it('編輯或儲存遇到 404 關閉對話框（H17）', async () => {
    const api = await setup()
    mocks.getById.mockRejectedValueOnce(error(404))
    await api.openEdit(mealSession)
    expect(api.showDialog.value).toBe(false)
    await api.openEdit(mealSession)
    expect(api.showDialog.value).toBe(true)
    mocks.update.mockRejectedValueOnce(error(404))
    await api.handleSubmit({ ...mealSessionForm, pickup_end_time: '14:00' })
    expect(api.showDialog.value).toBe(false)
  })

  it('送出中阻擋重複寫入，完成後解除', async () => {
    const api = await setup()
    let finish!: (value: { result: boolean; data: typeof mealSession }) => void
    mocks.create.mockReturnValueOnce(
      new Promise((resolve) => {
        finish = resolve
      }),
    )
    const pending = api.createSession(toMealSessionCreate(mealSessionForm))
    expect(api.isSubmitting.value).toBe(true)
    expect(await api.updateSession(18, {})).toBe('failed')
    finish({ result: true, data: mealSession })
    await pending
    expect(api.isSubmitting.value).toBe(false)
  })
})
