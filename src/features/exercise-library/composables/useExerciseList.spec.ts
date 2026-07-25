import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createExercise, createExerciseData, createExerciseListResponse } from '../test/fixtures'
import { useExerciseList, type UseExerciseListReturn } from './useExerciseList'

const mocks = vi.hoisted(() => ({
  confirm: vi.fn(),
  create: vi.fn(),
  delete: vi.fn(),
  error: vi.fn(),
  list: vi.fn(),
  showComposableApiErrorToast: vi.fn(),
  success: vi.fn(),
  update: vi.fn(),
}))

vi.mock('../api', () => ({
  exerciseAPI: {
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

describe('useExerciseList', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.confirm.mockResolvedValue('confirm')
    mocks.create.mockResolvedValue({ result: true, data: createExercise() })
    mocks.delete.mockResolvedValue({ result: true, data: true })
    mocks.list.mockResolvedValue(createExerciseListResponse([]))
    mocks.update.mockResolvedValue({ result: true, data: createExercise() })
  })

  it('預設不在掛載時打 API，明確開啟 auto fetch 才取得列表', async () => {
    useExerciseList()
    expect(mocks.list).not.toHaveBeenCalled()

    const captured = { state: null as UseExerciseListReturn | null }
    const wrapper = mount(
      defineComponent({
        setup() {
          captured.state = useExerciseList({ fetchListOnMount: true })
          return () => h('div')
        },
      }),
    )
    await flushPromises()

    expect(mocks.list).toHaveBeenCalledWith({
      page: 1,
      per_page: 12,
      keyword: '',
      scope: 'smart',
      sort_by: 'updated_at',
      order: 'desc',
    })
    expect(captured.state?.exerciseList.value).toEqual([])
    wrapper.unmount()
  })

  it('新增成功後關閉表單、刷新列表並顯示單一成功訊息', async () => {
    const exercise = createExercise()
    mocks.list.mockResolvedValueOnce(createExerciseListResponse([exercise]))
    const state = useExerciseList()
    state.openCreate()

    await state.submitForm(createExerciseData())

    expect(mocks.create).toHaveBeenCalledWith(createExerciseData())
    expect(mocks.success).toHaveBeenCalledWith('新增成功')
    expect(state.showFormDialog.value).toBe(false)
    expect(state.editingItem.value).toBeNull()
    expect(state.exerciseList.value).toEqual([exercise])
  })

  it('新增失敗時保留 Dialog 與輸入，復原 submitting 供重試', async () => {
    const error = new Error('Create failed')
    mocks.create.mockRejectedValueOnce(error)
    const state = useExerciseList()
    state.openCreate()

    await state.submitForm(createExerciseData())

    expect(state.showFormDialog.value).toBe(true)
    expect(state.isFormSubmitting.value).toBe(false)
    expect(mocks.list).not.toHaveBeenCalled()
    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(error, '新增失敗')
  })

  it('新增與更新的 result=false 保留表單，不刷新且顯示後端錯誤', async () => {
    mocks.create.mockResolvedValueOnce({
      result: false,
      message: '動作名稱重複',
      data: null,
    })
    mocks.update.mockResolvedValueOnce({
      result: false,
      data: null,
    })
    const state = useExerciseList()
    state.openCreate()

    await state.submitForm(createExerciseData())
    expect(state.showFormDialog.value).toBe(true)
    expect(mocks.error).toHaveBeenNthCalledWith(1, '動作名稱重複')

    state.openEdit(createExercise({ id: 8 }))
    await state.submitForm(createExerciseData({ name: '重試更新' }))

    expect(state.showFormDialog.value).toBe(true)
    expect(state.editingItem.value?.id).toBe(8)
    expect(mocks.error).toHaveBeenNthCalledWith(2, '更新失敗')
    expect(mocks.success).not.toHaveBeenCalled()
    expect(mocks.list).not.toHaveBeenCalled()
  })

  it('編輯時使用副本，更新成功後刷新並清除編輯狀態', async () => {
    const original = createExercise({ id: 8, name: '舊名稱' })
    const updated = createExercise({ id: 8, name: '新名稱' })
    mocks.update.mockResolvedValueOnce({ result: true, data: updated })
    mocks.list.mockResolvedValueOnce(createExerciseListResponse([updated]))
    const state = useExerciseList()

    state.openEdit(original)
    state.editingItem.value!.name = '表單暫存名稱'
    expect(original.name).toBe('舊名稱')

    await state.submitForm(createExerciseData({ name: '新名稱' }))

    expect(mocks.update).toHaveBeenCalledWith(8, createExerciseData({ name: '新名稱' }))
    expect(mocks.success).toHaveBeenCalledWith('更新成功')
    expect(state.exerciseList.value).toEqual([updated])
    expect(state.editingItem.value).toBeNull()
  })

  it('送出期間忽略重複操作，避免建立兩筆相同動作', async () => {
    const deferred = createDeferred<unknown>()
    mocks.create.mockReturnValueOnce(deferred.promise)
    const state = useExerciseList()
    state.openCreate()

    const first = state.submitForm(createExerciseData())
    const second = state.submitForm(createExerciseData())

    expect(state.isFormSubmitting.value).toBe(true)
    expect(mocks.create).toHaveBeenCalledTimes(1)
    deferred.resolve(undefined)
    await Promise.all([first, second])

    expect(mocks.create).toHaveBeenCalledTimes(1)
    expect(state.isFormSubmitting.value).toBe(false)
  })

  it('刪除使用動作專屬確認文案，成功後刷新列表', async () => {
    const state = useExerciseList()

    await state.handleDelete(9)
    await flushPromises()

    expect(mocks.confirm).toHaveBeenCalledWith(
      '刪除後無法復原，確定要繼續嗎？',
      '警告',
      expect.objectContaining({
        confirmButtonText: '刪除',
      }),
    )
    expect(mocks.delete).toHaveBeenCalledWith(9)
    expect(mocks.success).toHaveBeenCalledWith('刪除成功')
    expect(mocks.list).toHaveBeenCalledTimes(1)
  })

  it('刪除失敗交由 Feature fallback，取消則不顯示錯誤', async () => {
    const error = new Error('Delete failed')
    mocks.delete.mockRejectedValueOnce(error)
    const state = useExerciseList()

    await state.handleDelete(9)

    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(error, '刪除失敗，請稍後再試')

    vi.clearAllMocks()
    mocks.confirm.mockRejectedValueOnce('cancel')
    await state.handleDelete(10)
    expect(mocks.delete).not.toHaveBeenCalled()
    expect(mocks.showComposableApiErrorToast).not.toHaveBeenCalled()
  })
})
