import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { LifeGoal } from '../types'
import { useLifeGoals } from './useLifeGoals'

const mocks = vi.hoisted(() => ({
  create: vi.fn(),
  update: vi.fn(),
  list: vi.fn(),
  showComposableApiErrorToast: vi.fn(),
  success: vi.fn(),
  error: vi.fn(),
  delete: vi.fn(),
  confirm: vi.fn(),
}))

vi.mock('../api', () => ({
  lifeGoalAPI: {
    list: mocks.list,
    create: mocks.create,
    update: mocks.update,
    delete: mocks.delete,
  },
}))

vi.mock('@/core/ui/appErrorFeedback', () => ({
  showComposableApiErrorToast: mocks.showComposableApiErrorToast,
}))

vi.mock('element-plus', () => ({
  ElMessageBox: { confirm: mocks.confirm },
  ElMessage: {
    success: mocks.success,
    error: mocks.error,
  },
}))

function createGoal(overrides: Partial<LifeGoal> = {}): LifeGoal {
  return {
    id: 1,
    client_uuid: 'goal-uuid-1',
    person_id: null,
    title: '學會游泳',
    target_date: null,
    status: 'in_progress',
    note: null,
    target_quantity: 10,
    current_quantity: 5,
    quantity_unit: '次',
    quantity_step: 1,
    updated_at: '2026-01-01T00:00:00Z',
    ...overrides,
  }
}

describe('useLifeGoals', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.list.mockResolvedValue({
      result: true,
      data: { items: [], total: 0, page: 1, per_page: 50, total_pages: 0 },
    })
  })

  describe('createGoal / updateGoal', () => {
    it('新增失敗（result:false）時顯示錯誤訊息，不靜默吞掉', async () => {
      mocks.create.mockResolvedValueOnce({ result: false, message: '目標已達上限' })
      const state = useLifeGoals()

      const ok = await state.createGoal({ title: '新目標' })

      expect(ok).toBe(false)
      expect(mocks.error).toHaveBeenCalledWith('目標已達上限')
      expect(mocks.success).not.toHaveBeenCalled()
    })

    it('新增失敗且後端未帶 message 時使用預設錯誤文案', async () => {
      mocks.create.mockResolvedValueOnce({ result: false })
      const state = useLifeGoals()

      await state.createGoal({ title: '新目標' })

      expect(mocks.error).toHaveBeenCalledWith('新增失敗')
    })

    it('更新失敗（result:false）時顯示錯誤訊息', async () => {
      mocks.update.mockResolvedValueOnce({ result: false, message: '目標不存在' })
      const state = useLifeGoals()

      const ok = await state.updateGoal(1, { title: '改標題' })

      expect(ok).toBe(false)
      expect(mocks.error).toHaveBeenCalledWith('目標不存在')
    })
  })

  describe('updateGoalQuantity', () => {
    it('同一目標的請求進行中時，忽略重複呼叫，避免較舊的失敗回滾蓋掉較新的成功結果', async () => {
      const goal = createGoal({ current_quantity: 5 })
      const state = useLifeGoals()

      let resolvePending: (value: { result: boolean }) => void = () => {}
      mocks.update.mockReturnValueOnce(
        new Promise((resolve) => {
          resolvePending = resolve
        }),
      )

      const first = state.updateGoalQuantity(goal, 6)
      const second = state.updateGoalQuantity(goal, 8)

      expect(mocks.update).toHaveBeenCalledTimes(1)

      resolvePending({ result: true })
      await first
      await second
    })

    it('不同目標可各自獨立進行中，不互相阻擋', async () => {
      const goalA = createGoal({ id: 1, current_quantity: 5 })
      const goalB = createGoal({ id: 2, current_quantity: 2 })
      const state = useLifeGoals()

      mocks.update.mockResolvedValue({ result: true })

      await Promise.all([state.updateGoalQuantity(goalA, 6), state.updateGoalQuantity(goalB, 3)])

      expect(mocks.update).toHaveBeenCalledTimes(2)
      expect(goalA.current_quantity).toBe(6)
      expect(goalB.current_quantity).toBe(3)
    })

    it('請求失敗時仍會顯示錯誤並還原數值，且不會卡住後續請求', async () => {
      const goal = createGoal({ current_quantity: 5 })
      const state = useLifeGoals()

      mocks.update.mockResolvedValueOnce({ result: false, message: '更新進度失敗了' })
      await state.updateGoalQuantity(goal, 6)

      expect(goal.current_quantity).toBe(5)
      expect(mocks.error).toHaveBeenCalledWith('更新進度失敗了')

      mocks.update.mockResolvedValueOnce({ result: true })
      await state.updateGoalQuantity(goal, 6)
      expect(goal.current_quantity).toBe(6)
    })
  })

  describe('fetchMarkerGoals', () => {
    it('不帶狀態篩選、逐頁取完指定對象的全部目標', async () => {
      mocks.list
        .mockResolvedValueOnce({
          result: true,
          data: {
            items: [createGoal({ id: 1 })],
            total: 2,
            page: 1,
            per_page: 100,
            total_pages: 2,
          },
        })
        .mockResolvedValueOnce({
          result: true,
          data: {
            items: [createGoal({ id: 2 })],
            total: 2,
            page: 2,
            per_page: 100,
            total_pages: 2,
          },
        })
      const state = useLifeGoals()
      mocks.list.mockClear()

      await state.fetchMarkerGoals(7)

      expect(mocks.list).toHaveBeenNthCalledWith(1, { person_id: 7, page: 1, per_page: 100 })
      expect(mocks.list).toHaveBeenNthCalledWith(2, { person_id: 7, page: 2, per_page: 100 })
      expect(state.markerGoals.value.map((goal) => goal.id)).toEqual([1, 2])
    })

    it('沒有選中對象時清空標記且不呼叫 API', async () => {
      const state = useLifeGoals()
      mocks.list.mockClear()

      await state.fetchMarkerGoals(null)

      expect(mocks.list).not.toHaveBeenCalled()
      expect(state.markerGoals.value).toEqual([])
    })
  })

  it('掛載載入清單；新增與更新成功會同步刷新清單及目前對象的時間軸', async () => {
    let state: ReturnType<typeof useLifeGoals> | undefined
    const wrapper = mount(
      defineComponent({
        setup() {
          state = useLifeGoals()
          return () => null
        },
      }),
    )
    await flushPromises()
    if (!state) throw new Error('Goals not initialized')
    expect(mocks.list).toHaveBeenCalledWith({ page: 1, per_page: 50 })
    await state.fetchMarkerGoals(7)
    mocks.list.mockClear()
    mocks.create.mockResolvedValueOnce({ result: true, data: createGoal() })
    expect(await state.createGoal({ title: '學會游泳' })).toBe(true)
    expect(mocks.create).toHaveBeenCalledWith({ title: '學會游泳' })
    expect(mocks.list).toHaveBeenCalledWith({ person_id: 7, page: 1, per_page: 100 })
    expect(mocks.list).toHaveBeenCalledWith({ page: 1, per_page: 50 })
    expect(mocks.success).toHaveBeenLastCalledWith('目標新增成功')

    mocks.update.mockResolvedValueOnce({ result: true, data: createGoal({ title: '游十次' }) })
    expect(await state.updateGoal(1, { title: '游十次' })).toBe(true)
    expect(mocks.update).toHaveBeenCalledWith(1, { title: '游十次' })
    expect(mocks.list).toHaveBeenCalledTimes(4)
    expect(mocks.success).toHaveBeenLastCalledWith('變更已儲存')
    expect(state.isSaving.value).toBe(false)
    wrapper.unmount()
  })

  it.each(['create', 'update'] as const)(
    '%s 拋錯會解除 saving，等待期間阻擋另一筆寫入，且可重試',
    async (method) => {
      let reject: (reason: Error) => void = () => undefined
      mocks[method].mockReturnValueOnce(
        new Promise((_resolve, rejectPromise) => {
          reject = rejectPromise
        }),
      )
      const state = useLifeGoals()
      const pending =
        method === 'create'
          ? state.createGoal({ title: '新目標' })
          : state.updateGoal(1, { title: '新目標' })
      expect(state.isSaving.value).toBe(true)
      expect(await state.createGoal({ title: '重複' })).toBe(false)
      expect(await state.updateGoal(1, { title: '重複' })).toBe(false)
      expect(mocks[method]).toHaveBeenCalledTimes(1)
      const error = new Error('network unavailable')
      reject(error)
      expect(await pending).toBe(false)
      expect(state.isSaving.value).toBe(false)
      expect(mocks.showComposableApiErrorToast).toHaveBeenCalledExactlyOnceWith(
        error,
        method === 'create' ? '新增失敗' : '更新失敗',
      )
      expect(mocks.error).not.toHaveBeenCalled()
      mocks[method].mockResolvedValueOnce({ result: true })
      expect(
        await (method === 'create'
          ? state.createGoal({ title: '重試' })
          : state.updateGoal(1, { title: '重試' })),
      ).toBe(true)
    },
  )

  it('量化進度限制最低為零；例外回滾到原值並釋放鎖，重試成功不顯示成功 toast', async () => {
    const state = useLifeGoals()
    const goal = createGoal()
    const error = new Error('connection lost')
    mocks.update.mockRejectedValueOnce(error)
    await state.updateGoalQuantity(goal, -5)
    expect(mocks.update).toHaveBeenCalledWith(1, { current_quantity: 0 })
    expect(goal.current_quantity).toBe(5)
    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledExactlyOnceWith(error, '更新進度失敗')
    mocks.update.mockResolvedValueOnce({ result: true })
    await state.updateGoalQuantity(goal, -1)
    expect(goal.current_quantity).toBe(0)
    expect(mocks.success).not.toHaveBeenCalled()
  })

  it('切換對象後舊回應不得蓋掉新時間軸，清空對象也使進行中的請求失效', async () => {
    const state = useLifeGoals()
    let resolve: (value: {
      result: boolean
      data: { items: LifeGoal[]; total_pages: number }
    }) => void = () => undefined
    mocks.list.mockReturnValueOnce(
      new Promise((resolvePromise) => {
        resolve = resolvePromise
      }),
    )
    const old = state.fetchMarkerGoals(1)
    mocks.list.mockResolvedValueOnce({
      result: true,
      data: { items: [createGoal({ id: 2 })], total_pages: 1 },
    })
    await state.fetchMarkerGoals(2)
    resolve({ result: true, data: { items: [createGoal()], total_pages: 1 } })
    await old
    expect(state.markerGoals.value.map((goal) => goal.id)).toEqual([2])

    mocks.list.mockReturnValueOnce(
      new Promise((resolvePromise) => {
        resolve = resolvePromise
      }),
    )
    const late = state.fetchMarkerGoals(1)
    await state.fetchMarkerGoals(null)
    resolve({ result: true, data: { items: [createGoal()], total_pages: 1 } })
    await late
    expect(state.markerGoals.value).toEqual([])
  })

  it('時間軸讀取例外保留既有標記並回饋錯誤；業務拒絕時停止分頁', async () => {
    const state = useLifeGoals()
    mocks.list.mockResolvedValueOnce({
      result: true,
      data: { items: [createGoal()], total_pages: 1 },
    })
    await state.fetchMarkerGoals(1)
    const error = new Error('offline')
    mocks.list.mockRejectedValueOnce(error)
    await state.fetchMarkerGoals(1)
    expect(state.markerGoals.value).toEqual([createGoal()])
    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledExactlyOnceWith(
      error,
      '載入時間軸目標失敗',
    )
    mocks.list.mockResolvedValueOnce({ result: false })
    await state.fetchMarkerGoals(1)
    expect(state.markerGoals.value).toEqual([])
    expect(mocks.list).toHaveBeenCalledTimes(3)
  })

  it('刪除確認帶入目標名稱，刪除失敗走共用回饋並重新取得時間軸', async () => {
    const state = useLifeGoals()
    await state.fetchMarkerGoals(7)
    mocks.list.mockClear()
    mocks.confirm.mockResolvedValueOnce('confirm')
    const error = new Error('cannot delete')
    mocks.delete.mockRejectedValueOnce(error)
    await state.handleDelete(createGoal())
    expect(mocks.confirm).toHaveBeenCalledWith(
      '確定要刪除「學會游泳」嗎？',
      '警告',
      expect.any(Object),
    )
    expect(mocks.delete).toHaveBeenCalledWith(1)
    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledExactlyOnceWith(error, '刪除失敗')
    expect(mocks.list).toHaveBeenCalledExactlyOnceWith({ person_id: 7, page: 1, per_page: 100 })
  })
})
