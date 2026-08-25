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
}))

vi.mock('../api', () => ({
  lifeGoalAPI: {
    list: mocks.list,
    create: mocks.create,
    update: mocks.update,
  },
}))

vi.mock('@/core/ui/appErrorFeedback', () => ({
  showComposableApiErrorToast: mocks.showComposableApiErrorToast,
}))

vi.mock('element-plus', () => ({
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

  describe('createGoal / updateGoal（M-LC-03）', () => {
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

  describe('updateGoalQuantity（M-LC-01）', () => {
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
})
