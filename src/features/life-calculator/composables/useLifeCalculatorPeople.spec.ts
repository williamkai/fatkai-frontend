import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useLifeCalculatorPeople } from './useLifeCalculatorPeople'

const mocks = vi.hoisted(() => ({
  create: vi.fn(),
  update: vi.fn(),
  list: vi.fn(),
  showComposableApiErrorToast: vi.fn(),
  success: vi.fn(),
  error: vi.fn(),
  confirm: vi.fn(),
}))

vi.mock('../api', () => ({
  lifeCalculatorPersonAPI: {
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
  ElMessageBox: {
    confirm: mocks.confirm,
  },
}))

describe('useLifeCalculatorPeople（M-LC-03）', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.list.mockResolvedValue({ result: true, data: [] })
  })

  it('新增失敗（result:false）時顯示錯誤訊息，不靜默吞掉', async () => {
    mocks.create.mockResolvedValueOnce({ result: false, message: '追蹤對象數量已達上限' })
    const state = useLifeCalculatorPeople()

    const person = await state.createPerson({ relation_label: '媽媽', birthday: '1970-01-01' })

    expect(person).toBeNull()
    expect(mocks.error).toHaveBeenCalledWith('追蹤對象數量已達上限')
    expect(mocks.success).not.toHaveBeenCalled()
  })

  it('新增失敗且後端未帶 message 時使用預設錯誤文案', async () => {
    mocks.create.mockResolvedValueOnce({ result: false })
    const state = useLifeCalculatorPeople()

    await state.createPerson({ relation_label: '媽媽', birthday: '1970-01-01' })

    expect(mocks.error).toHaveBeenCalledWith('新增失敗')
  })

  it('更新失敗（result:false）時顯示錯誤訊息', async () => {
    mocks.update.mockResolvedValueOnce({ result: false, message: '追蹤對象不存在' })
    const state = useLifeCalculatorPeople()

    const person = await state.updatePerson(1, { relation_label: '爸爸' })

    expect(person).toBeNull()
    expect(mocks.error).toHaveBeenCalledWith('追蹤對象不存在')
  })

  it('新增成功時仍照舊顯示成功訊息並回傳資料', async () => {
    const created = {
      id: 1,
      client_uuid: 'p-1',
      relation_label: '媽媽',
      birthday: '1970-01-01',
      gender: 'F' as const,
      expected_age: null,
      updated_at: '2026-01-01T00:00:00Z',
    }
    mocks.create.mockResolvedValueOnce({ result: true, data: created })
    const state = useLifeCalculatorPeople()

    const person = await state.createPerson({ relation_label: '媽媽', birthday: '1970-01-01' })

    expect(person).toEqual(created)
    expect(mocks.success).toHaveBeenCalledWith('新增成功')
    expect(mocks.error).not.toHaveBeenCalled()
  })
})
