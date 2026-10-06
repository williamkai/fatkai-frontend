import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AppError } from '@/core/http/errors'
import { addExerciseToContent } from '../utils/trainingContent'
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
}))

vi.mock('../api', () => ({
  trainingOverrideAPI: {
    create: mocks.create,
    list: mocks.list,
    update: mocks.update,
    getById: vi.fn(),
    delete: vi.fn(),
  },
  trainingProgramAPI: { get: mocks.getProgram },
}))
vi.mock('@/core/ui/appErrorFeedback', () => ({
  showComposableApiErrorToast: mocks.showComposableApiErrorToast,
}))
vi.mock('element-plus', () => ({
  ElMessage: { error: mocks.error, success: mocks.success, warning: mocks.warning },
}))

const bench = { id: 10, name: '臥推', part: '胸', is_public: true, parent_id: null }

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
})
