import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AppError } from '@/core/http/errors'
import { addExerciseToContent } from '../utils/trainingContent'
import type { OverrideSummary } from '../types'
import { useStudentOverrides, type UseStudentOverridesReturn } from './useStudentOverrides'

const mocks = vi.hoisted(() => ({
  create: vi.fn(),
  error: vi.fn(),
  getProgram: vi.fn(),
  list: vi.fn(),
  showComposableApiErrorToast: vi.fn(),
  success: vi.fn(),
  update: vi.fn(),
  warning: vi.fn(),
  getById: vi.fn(),
  delete: vi.fn(),
  confirm: vi.fn(),
}))

vi.mock('../api', () => ({
  trainingOverrideAPI: {
    create: mocks.create,
    list: mocks.list,
    update: mocks.update,
    getById: mocks.getById,
    delete: mocks.delete,
  },
  trainingProgramAPI: { get: mocks.getProgram },
}))
vi.mock('@/core/ui/appErrorFeedback', () => ({
  showComposableApiErrorToast: mocks.showComposableApiErrorToast,
}))
vi.mock('element-plus', () => ({
  ElMessage: { error: mocks.error, success: mocks.success, warning: mocks.warning },
  ElMessageBox: { confirm: mocks.confirm },
}))

const bench = { id: 10, name: '臥推', part: '胸', is_public: true, parent_id: null }
const summary: OverrideSummary = {
  id: 9,
  relationship_id: 5,
  override_date: '2026-10-08',
  title: '推',
  note: null,
  set_count: 0,
  created_at: '2026-10-05T00:00:00Z',
  updated_at: '2026-10-05T00:00:00Z',
}

function mountOverrides(): { state: UseStudentOverridesReturn; unmount: () => void } {
  let captured: UseStudentOverridesReturn | null = null
  const wrapper = mount(
    defineComponent({
      setup() {
        captured = useStudentOverrides(5)
        return () => h('div')
      },
    }),
  )
  if (!captured) throw new Error('useStudentOverrides did not initialize')
  return { state: captured, unmount: () => wrapper.unmount() }
}

describe('useStudentOverrides', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.useFakeTimers()
    // 2026-10-05（臺北）中午
    vi.setSystemTime(new Date('2026-10-05T04:00:00Z'))
    mocks.list.mockResolvedValue({ result: true, data: { items: [], total: 0 } })
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('列表只查今天（含）以後的指定日期安排', async () => {
    const { unmount } = mountOverrides()
    await flushPromises()
    expect(mocks.list).toHaveBeenCalledWith(5, expect.objectContaining({ from_date: '2026-10-05' }))
    unmount()
  })

  it('日期早於今天時拒絕儲存', async () => {
    const { state, unmount } = mountOverrides()
    await flushPromises()
    addExerciseToContent(state.content.value, bench)
    state.overrideDate.value = '2026-10-04'

    expect(await state.save()).toBe(false)
    expect(mocks.create).not.toHaveBeenCalled()
    expect(mocks.warning).toHaveBeenCalledWith('指定日期安排的日期必須是今天以後')
    unmount()
  })

  it('空內容不能儲存', async () => {
    const { state, unmount } = mountOverrides()
    await flushPromises()
    expect(await state.save()).toBe(false)
    expect(mocks.create).not.toHaveBeenCalled()
    unmount()
  })

  it('新增帶日期與內容，成功後重新載入列表', async () => {
    mocks.create.mockResolvedValue({ result: true, data: { id: 9 } })
    const { state, unmount } = mountOverrides()
    await flushPromises()
    state.overrideDate.value = '2026-10-08'
    state.content.value.note = '比賽週減量'

    expect(await state.save()).toBe(true)
    expect(mocks.create).toHaveBeenCalledWith(5, {
      override_date: '2026-10-08',
      content: { title: null, note: '比賽週減量', sets: [] },
    })
    expect(mocks.list).toHaveBeenCalledTimes(2)
    unmount()
  })

  it('從每週課表複製某天；那天休息則為空內容；沒有計畫時提示', async () => {
    mocks.getProgram.mockResolvedValueOnce({
      result: true,
      data: {
        days: [
          {
            weekday: 2,
            title: '拉',
            note: null,
            sets: [
              {
                set_order: 1,
                exercise_id: 11,
                exercise_name: '划船',
                exercise_part: '背',
                exercise_image_url: null,
                exercise_available: true,
                reps: 10,
                weight: 50,
                rpe: null,
                rest_seconds: null,
                note: null,
              },
            ],
          },
        ],
      },
    })
    const { state, unmount } = mountOverrides()
    await flushPromises()

    expect(await state.copyFromProgramDay(2)).toBe(true)
    expect(state.content.value.title).toBe('拉')

    mocks.getProgram.mockRejectedValueOnce(
      new AppError({ message: 'x', code: 'RES_NOT_FOUND', status: 404, handled: false }),
    )
    expect(await state.copyFromProgramDay(3)).toBe(false)
    expect(mocks.warning).toHaveBeenCalledWith('這位學員還沒有每週課表')
    unmount()
  })

  it('編輯載入期間顯示 loading，成功更新既有 id，新增會清掉編輯內容', async () => {
    let resolveDetail: (value: unknown) => void = () => undefined
    mocks.getById.mockReturnValueOnce(
      new Promise<unknown>((resolve) => {
        resolveDetail = resolve
      }),
    )
    mocks.update.mockResolvedValue({ result: true })
    const { state, unmount } = mountOverrides()
    await flushPromises()
    const pending = state.startEdit(summary)
    expect(state.isLoadingDetail.value).toBe(true)
    resolveDetail({ result: true, data: { ...summary, sets: [] } })
    expect(await pending).toBe(true)
    expect(state.isLoadingDetail.value).toBe(false)
    expect(state.editingId.value).toBe(9)
    expect(state.overrideDate.value).toBe('2026-10-08')
    expect(await state.save()).toBe(true)
    expect(mocks.update).toHaveBeenCalledWith(9, {
      override_date: '2026-10-08',
      content: { title: '推', note: null, sets: [] },
    })
    state.startCreate()
    expect(state.editingId.value).toBeNull()
    expect(state.overrideDate.value).toBe('2026-10-05')
    expect(state.content.value).toEqual({ title: '', note: '', exercises: [] })
    unmount()
  })

  it.each([
    ['找不到安排', '找不到安排'],
    [undefined, '載入指定日期安排失敗'],
  ])('載入語意失敗會結束 loading，保留目前草稿：%s', async (message, expected) => {
    mocks.getById.mockResolvedValueOnce({ result: false, message })
    const { state, unmount } = mountOverrides()
    state.content.value.note = '保留草稿'
    expect(await state.startEdit(summary)).toBe(false)
    expect(state.isLoadingDetail.value).toBe(false)
    expect(state.content.value.note).toBe('保留草稿')
    expect(mocks.error).toHaveBeenCalledWith(expected)
    unmount()
  })

  it('編輯例外使用共用錯誤回饋並可重試', async () => {
    const error = new Error('offline')
    mocks.getById.mockRejectedValueOnce(error)
    const { state, unmount } = mountOverrides()
    expect(await state.startEdit(summary)).toBe(false)
    expect(state.isLoadingDetail.value).toBe(false)
    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(error, '載入指定日期安排失敗')
    unmount()
  })

  it('不可用動作擋下儲存，避免送出後端無法接受的內容', async () => {
    const { state, unmount } = mountOverrides()
    addExerciseToContent(state.content.value, bench)
    state.content.value.exercises[0]!.unavailable = true
    expect(await state.save()).toBe(false)
    expect(mocks.warning).toHaveBeenCalledWith('有動作已無法使用，請先移除再儲存')
    expect(mocks.create).not.toHaveBeenCalled()
    unmount()
  })

  it('儲存期間拒絕重複送出，失敗保留內容並恢復可儲存狀態', async () => {
    let resolveSave: (value: unknown) => void = () => undefined
    mocks.create.mockReturnValueOnce(
      new Promise<unknown>((resolve) => {
        resolveSave = resolve
      }),
    )
    const { state, unmount } = mountOverrides()
    await flushPromises()
    state.content.value.note = '休息'
    const pending = state.save()
    expect(state.isSaving.value).toBe(true)
    expect(await state.save()).toBe(false)
    expect(mocks.create).toHaveBeenCalledTimes(1)
    resolveSave({ result: false, message: '日期衝突' })
    expect(await pending).toBe(false)
    expect(state.isSaving.value).toBe(false)
    expect(state.content.value.note).toBe('休息')
    expect(mocks.error).toHaveBeenCalledWith('日期衝突')
    expect(mocks.list).toHaveBeenCalledTimes(1)
    mocks.create.mockResolvedValueOnce({ result: false })
    expect(await state.save()).toBe(false)
    expect(mocks.error).toHaveBeenLastCalledWith('儲存指定日期安排失敗')
    const error = new Error('offline')
    mocks.create.mockRejectedValueOnce(error)
    expect(await state.save()).toBe(false)
    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(error, '儲存指定日期安排失敗')
    expect(state.isSaving.value).toBe(false)
    unmount()
  })

  it('複製休息日會清空舊內容；課表失敗時保留草稿並回饋錯誤', async () => {
    const { state, unmount } = mountOverrides()
    state.content.value.note = '舊內容'
    mocks.getProgram.mockResolvedValueOnce({ result: true, data: { days: [] } })
    expect(await state.copyFromProgramDay(7)).toBe(true)
    expect(state.content.value).toEqual({ title: '', note: '', exercises: [] })
    state.content.value.note = '新草稿'
    for (const message of ['課表無法載入', undefined]) {
      mocks.getProgram.mockResolvedValueOnce({ result: false, message })
      expect(await state.copyFromProgramDay(7)).toBe(false)
      expect(mocks.error).toHaveBeenLastCalledWith(message ?? '載入每週課表失敗')
    }
    const error = new Error('offline')
    mocks.getProgram.mockRejectedValueOnce(error)
    expect(await state.copyFromProgramDay(7)).toBe(false)
    expect(state.content.value.note).toBe('新草稿')
    expect(mocks.showComposableApiErrorToast).toHaveBeenCalledWith(error, '載入每週課表失敗')
    unmount()
  })

  it('刪除先確認日期與恢復每週課表的影響，取消不送出、成功刷新列表', async () => {
    const { state, unmount } = mountOverrides()
    await flushPromises()
    mocks.confirm.mockRejectedValueOnce('cancel')
    expect(await state.deleteOverride(summary)).toBe(false)
    expect(mocks.delete).not.toHaveBeenCalled()
    mocks.confirm.mockResolvedValueOnce('confirm')
    mocks.delete.mockResolvedValueOnce({ result: true })
    expect(await state.deleteOverride(summary)).toBe(true)
    expect(mocks.confirm).toHaveBeenLastCalledWith(
      '刪除後 2026-10-08 會回到每週課表的安排。確定要刪除嗎？',
      expect.any(String),
      expect.any(Object),
    )
    expect(mocks.delete).toHaveBeenCalledExactlyOnceWith(9)
    expect(mocks.list).toHaveBeenCalledTimes(2)
    expect(mocks.success).toHaveBeenCalledWith('已刪除指定日期安排')
    unmount()
  })
})
