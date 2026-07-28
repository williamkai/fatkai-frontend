import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createFood, createFoodData, createFoodListResponse } from '../test/fixtures'
import { useFoodList, type UseFoodListReturn } from './useFoodList'

const mocks = vi.hoisted(() => ({
  confirm: vi.fn(() => Promise.resolve('confirm')),
  create: vi.fn(),
  delete: vi.fn(),
  error: vi.fn(),
  list: vi.fn(),
  showComposableApiErrorToast: vi.fn(),
  success: vi.fn(),
  update: vi.fn(),
}))

vi.mock('../api', () => ({
  foodItemAPI: {
    create: mocks.create,
    delete: mocks.delete,
    list: mocks.list,
    update: mocks.update,
  },
}))

vi.mock('@/core/ui/appErrorFeedback', () => ({
  showComposableApiErrorToast: mocks.showComposableApiErrorToast,
}))

vi.mock('element-plus', () => ({
  ElMessage: {
    error: mocks.error,
    success: mocks.success,
  },
  ElMessageBox: {
    confirm: mocks.confirm,
  },
}))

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

describe('useFoodList', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('新增食物成功後關閉表單、清除編輯資料並重新載入列表', async () => {
    const createdFood = createFood()
    mocks.create.mockResolvedValue({ result: true, data: createdFood })
    mocks.list.mockResolvedValue(createFoodListResponse([createdFood]))
    const state = useFoodList()

    state.openCreate()
    await state.submitForm(createFoodData())

    expect(mocks.create).toHaveBeenCalledWith(createFoodData())
    expect(mocks.success).toHaveBeenCalledWith('新增成功！')
    expect(state.showFormDialog.value).toBe(false)
    expect(state.editingFood.value).toBeNull()
    expect(state.foodList.value).toEqual([createdFood])
  })

  it('設定自動載入時，掛載後以預設查詢條件取得食物列表', async () => {
    const food = createFood()
    mocks.list.mockResolvedValue(createFoodListResponse([food]))
    const captured = { state: null as UseFoodListReturn | null }
    const Host = defineComponent({
      setup() {
        captured.state = useFoodList({ fetchListOnMount: true })
        return () => h('div')
      },
    })

    mount(Host)
    await flushPromises()

    expect(mocks.list).toHaveBeenCalledWith({
      page: 1,
      per_page: 12,
      keyword: '',
      scope: 'smart',
      sort_by: 'updated_at',
      order: 'desc',
    })
    expect(captured.state).not.toBeNull()
    expect(captured.state?.foodList.value).toEqual([food])
  })

  it('新增失敗時保留表單與輸入狀態，讓使用者可以修正後重試', async () => {
    const error = new Error('Request failed')
    mocks.create.mockRejectedValue(error)
    const state = useFoodList()

    state.openCreate()
    await state.submitForm(createFoodData())

    expect(state.showFormDialog.value).toBe(true)
    expect(state.isFormSubmitting.value).toBe(false)
    expect(mocks.list).not.toHaveBeenCalled()
    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(error, '新增失敗')
  })

  it('新增 API 回 result false 時顯示後端訊息，不誤報成功或關閉表單', async () => {
    mocks.create.mockResolvedValue({
      data: null,
      message: '食物名稱已存在',
      result: false,
    })
    const state = useFoodList()

    state.openCreate()
    await state.submitForm(createFoodData())

    expect(mocks.error).toHaveBeenCalledWith('食物名稱已存在')
    expect(mocks.success).not.toHaveBeenCalled()
    expect(mocks.list).not.toHaveBeenCalled()
    expect(state.showFormDialog.value).toBe(true)
    expect(state.isFormSubmitting.value).toBe(false)
  })

  it('表單送出期間忽略重複點擊，避免建立兩筆相同食物', async () => {
    const response = createDeferred<unknown>()
    mocks.create.mockReturnValue(response.promise)
    mocks.list.mockResolvedValue(createFoodListResponse([]))
    const state = useFoodList()

    state.openCreate()
    const firstSubmit = state.submitForm(createFoodData())
    const secondSubmit = state.submitForm(createFoodData())

    expect(state.isFormSubmitting.value).toBe(true)
    expect(mocks.create).toHaveBeenCalledTimes(1)

    response.resolve(undefined)
    await Promise.all([firstSubmit, secondSubmit])

    expect(state.isFormSubmitting.value).toBe(false)
  })

  it('編輯食物成功後呼叫更新 API、關閉表單並重新載入列表', async () => {
    const food = createFood({ id: 8, name: '舊名稱' })
    const updatedFood = createFood({ id: 8, name: '新名稱' })
    mocks.update.mockResolvedValue({ result: true, data: updatedFood })
    mocks.list.mockResolvedValue(createFoodListResponse([updatedFood]))
    const state = useFoodList()

    state.openEdit(food)
    await state.submitForm(createFoodData({ name: '新名稱' }))

    expect(mocks.update).toHaveBeenCalledWith(8, createFoodData({ name: '新名稱' }))
    expect(mocks.success).toHaveBeenCalledWith('更新成功！')
    expect(state.showFormDialog.value).toBe(false)
    expect(state.foodList.value).toEqual([updatedFood])
  })

  it('更新 API 回 result false 時保留編輯狀態，使用預設錯誤訊息且不刷新', async () => {
    const food = createFood({ id: 8, name: '原始名稱' })
    mocks.update.mockResolvedValue({
      data: null,
      result: false,
    })
    const state = useFoodList()

    state.openEdit(food)
    await state.submitForm(createFoodData({ name: '被拒絕的新名稱' }))

    expect(mocks.error).toHaveBeenCalledWith('更新失敗')
    expect(mocks.success).not.toHaveBeenCalled()
    expect(mocks.list).not.toHaveBeenCalled()
    expect(state.showFormDialog.value).toBe(true)
    expect(state.editingFood.value).toEqual(food)
  })

  it('刪除交由共用確認流程，result false 不顯示成功或刷新列表', async () => {
    mocks.delete.mockResolvedValue({
      data: null,
      message: '公開食物不可刪除',
      result: false,
    })
    const state = useFoodList()

    await state.handleDelete(12)

    expect(mocks.confirm).toHaveBeenCalledWith('確定要刪除這個食物嗎？', '警告', {
      cancelButtonText: '取消',
      center: true,
      confirmButtonText: '刪除',
      type: 'warning',
    })
    expect(mocks.delete).toHaveBeenCalledWith(12)
    expect(mocks.error).toHaveBeenCalledWith('公開食物不可刪除')
    expect(mocks.success).not.toHaveBeenCalled()
    expect(mocks.list).not.toHaveBeenCalled()
  })

  it('編輯時複製食物資料，避免表單修改直接污染列表中的原始資料', () => {
    const food = createFood({ name: '原始名稱' })
    const state = useFoodList()

    state.openEdit(food)
    state.editingFood.value!.name = '表單中的新名稱'

    expect(state.showFormDialog.value).toBe(true)
    expect(food.name).toBe('原始名稱')
    expect(state.editingFood.value).toMatchObject({ name: '表單中的新名稱' })
  })
})
