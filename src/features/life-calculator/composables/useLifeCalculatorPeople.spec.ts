import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createLifeCalculatorPerson } from '../test/fixtures'
import type { LifeCalculatorPerson } from '../types'
import { useLifeCalculatorPeople } from './useLifeCalculatorPeople'

const mocks = vi.hoisted(() => ({
  create: vi.fn(),
  update: vi.fn(),
  list: vi.fn(),
  showComposableApiErrorToast: vi.fn(),
  success: vi.fn(),
  error: vi.fn(),
  confirm: vi.fn(),
  delete: vi.fn(),
}))

vi.mock('../api', () => ({
  lifeCalculatorPersonAPI: {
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
  ElMessage: {
    success: mocks.success,
    error: mocks.error,
  },
  ElMessageBox: {
    confirm: mocks.confirm,
  },
}))

describe('useLifeCalculatorPeople', () => {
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

  it('掛載開始載入，成功顯示對象；重抓失敗保留原資料且解除 loading', async () => {
    let finish: (value: { result: boolean; data: LifeCalculatorPerson[] }) => void = () => undefined
    mocks.list.mockReturnValueOnce(
      new Promise((resolve) => {
        finish = resolve
      }),
    )
    let state: ReturnType<typeof useLifeCalculatorPeople> | undefined
    const wrapper = mount(
      defineComponent({
        setup() {
          state = useLifeCalculatorPeople()
          return () => null
        },
      }),
    )
    if (!state) throw new Error('People not initialized')
    expect(state.isLoading.value).toBe(true)
    const person = createLifeCalculatorPerson()
    finish({ result: true, data: [person] })
    await flushPromises()
    expect(state.people.value).toEqual([person])
    expect(state.isLoading.value).toBe(false)
    const error = new Error('offline')
    mocks.list.mockRejectedValueOnce(error)
    await state.fetchPeople()
    expect(state.people.value).toEqual([person])
    expect(state.isLoading.value).toBe(false)
    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledExactlyOnceWith(
      error,
      '載入追蹤對象失敗',
    )
    wrapper.unmount()
  })

  it.each(['create', 'update'] as const)(
    '%s 進行中禁止重複寫入，失敗解除 saving 後可重試',
    async (method) => {
      let reject: (reason: Error) => void = () => undefined
      mocks[method].mockReturnValueOnce(
        new Promise((_resolve, rejectPromise) => {
          reject = rejectPromise
        }),
      )
      const state = useLifeCalculatorPeople()
      const data = { relation_label: '媽媽', birthday: '1970-01-01' }
      const pending = method === 'create' ? state.createPerson(data) : state.updatePerson(1, data)
      expect(state.isSaving.value).toBe(true)
      expect(await state.createPerson(data)).toBeNull()
      expect(await state.updatePerson(1, data)).toBeNull()
      expect(mocks[method]).toHaveBeenCalledTimes(1)
      const error = new Error('network down')
      reject(error)
      expect(await pending).toBeNull()
      expect(state.isSaving.value).toBe(false)
      expect(mocks.showComposableApiErrorToast).toHaveBeenCalledExactlyOnceWith(
        error,
        method === 'create' ? '新增失敗' : '更新失敗',
      )
      const person = createLifeCalculatorPerson(data)
      mocks[method].mockResolvedValueOnce({ result: true, data: person })
      mocks.list.mockResolvedValueOnce({ result: true, data: [person] })
      expect(
        await (method === 'create' ? state.createPerson(data) : state.updatePerson(1, data)),
      ).toEqual(person)
      expect(state.people.value).toEqual([person])
      expect(state.isSaving.value).toBe(false)
      expect(mocks[method]).toHaveBeenLastCalledWith(...(method === 'create' ? [data] : [1, data]))
      expect(mocks.success).toHaveBeenCalledExactlyOnceWith(
        method === 'create' ? '新增成功' : '變更已儲存',
      )
    },
  )

  it('刪除確認說明解除綁定，成功重載清單；取消時保留清單且不呼叫刪除 API', async () => {
    const state = useLifeCalculatorPeople()
    const person = createLifeCalculatorPerson({ relation_label: '媽媽' })
    state.people.value = [person]
    mocks.confirm.mockRejectedValueOnce('cancel')
    expect(await state.deletePerson(person)).toBe(false)
    expect(state.people.value).toEqual([person])
    expect(mocks.delete).not.toHaveBeenCalled()

    mocks.confirm.mockResolvedValueOnce('confirm')
    mocks.delete.mockResolvedValueOnce({ result: true })
    expect(await state.deletePerson(person)).toBe(true)
    expect(mocks.confirm).toHaveBeenCalledWith(
      '確定要刪除「媽媽」嗎？綁定此對象的目標會保留但解除綁定。',
      '刪除確認',
      expect.any(Object),
    )
    expect(mocks.delete).toHaveBeenCalledExactlyOnceWith(1)
    expect(state.people.value).toEqual([])
    expect(mocks.success).toHaveBeenCalledExactlyOnceWith('已刪除')
  })
})
