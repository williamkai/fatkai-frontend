import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { AppError } from '@/core/http/errors'
import type { ProgramRead, TrainingSet } from '../types'
import { addExerciseToContent } from '../utils/trainingContent'
import { useStudentProgram, type UseStudentProgramReturn } from './useStudentProgram'

const mocks = vi.hoisted(() => ({
  error: vi.fn(),
  get: vi.fn(),
  patch: vi.fn(),
  replace: vi.fn(),
  showComposableApiErrorToast: vi.fn(),
  success: vi.fn(),
  warning: vi.fn(),
}))

vi.mock('../api', () => ({
  trainingProgramAPI: {
    get: mocks.get,
    patch: mocks.patch,
    replace: mocks.replace,
    delete: vi.fn(),
  },
}))
vi.mock('@/core/ui/appErrorFeedback', () => ({
  showComposableApiErrorToast: mocks.showComposableApiErrorToast,
}))
vi.mock('element-plus', () => ({
  ElMessage: { error: mocks.error, success: mocks.success, warning: mocks.warning },
}))

const bench = { id: 10, name: '臥推', part: '胸', is_public: true, parent_id: null }

function trainingSet(): TrainingSet {
  return {
    set_order: 1,
    exercise_id: 10,
    exercise_name: '臥推',
    exercise_part: '胸',
    exercise_image_url: null,
    exercise_available: true,
    reps: 8,
    weight: 60,
    rpe: null,
    rest_seconds: null,
    note: null,
  }
}

function program(version = 3): ProgramRead {
  return {
    id: 1,
    relationship_id: 5,
    version,
    created_at: '2026-10-05T00:00:00Z',
    updated_at: '2026-10-05T00:00:00Z',
    days: [{ weekday: 1, title: '推', note: null, sets: [trainingSet()] }],
  }
}

function mountProgram(): { state: UseStudentProgramReturn; unmount: () => void } {
  let captured: UseStudentProgramReturn | null = null
  const wrapper = mount(
    defineComponent({
      setup() {
        captured = useStudentProgram(5)
        return () => h('div')
      },
    }),
  )
  if (!captured) throw new Error('useStudentProgram did not initialize')
  return { state: captured, unmount: () => wrapper.unmount() }
}

const notFound = (): AppError =>
  new AppError({ message: '尚未建立每週課表', code: 'RES_NOT_FOUND', status: 404, handled: false })

describe('useStudentProgram', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('尚未建立計畫（404）時七天皆為休息，不當成錯誤', async () => {
    mocks.get.mockRejectedValue(notFound())
    const { state, unmount } = mountProgram()
    await flushPromises()
    expect(state.program.value).toBeNull()
    expect(state.loadFailed.value).toBe(false)
    expect(mocks.showComposableApiErrorToast).not.toHaveBeenCalled()
    unmount()
  })

  it('七天各有獨立的編輯內容，修改週一不影響其他休息日且會標記未儲存', async () => {
    mocks.get.mockRejectedValue(notFound())
    const { state, unmount } = mountProgram()
    await flushPromises()

    expect(Object.keys(state.days.value)).toEqual(['1', '2', '3', '4', '5', '6', '7'])
    expect(state.isDirty.value).toBe(false)
    state.days.value[1].title = '推日'
    expect(state.isDirty.value).toBe(true)
    for (const weekday of [2, 3, 4, 5, 6, 7]) {
      expect(state.days.value[weekday]).toEqual({ title: '', note: '', exercises: [] })
    }
    unmount()
  })

  it('尚未建立且全為休息時不送出', async () => {
    mocks.get.mockRejectedValue(notFound())
    const { state, unmount } = mountProgram()
    await flushPromises()

    expect(await state.save()).toBe(false)
    expect(mocks.warning).toHaveBeenCalled()
    expect(mocks.replace).not.toHaveBeenCalled()
    unmount()
  })

  it('尚未建立時用 PUT 建立，只送有內容的星期', async () => {
    mocks.get.mockRejectedValue(notFound())
    mocks.replace.mockResolvedValue({ result: true, data: program(1) })
    const { state, unmount } = mountProgram()
    await flushPromises()

    addExerciseToContent(state.days.value[3]!, bench)
    expect(state.isDirty.value).toBe(true)
    expect(await state.save()).toBe(true)

    const payload = mocks.replace.mock.calls[0]?.[1] as { days: { weekday: number }[] }
    expect(mocks.replace).toHaveBeenCalledWith(5, expect.any(Object))
    expect(payload.days.map((d) => d.weekday)).toEqual([3])
    expect(state.isDirty.value).toBe(false)
    unmount()
  })

  it('已有計畫時用 PATCH 帶 expected_version，並送七天（空內容代表改為休息）', async () => {
    mocks.get.mockResolvedValue({ result: true, data: program(3) })
    mocks.patch.mockResolvedValue({ result: true, data: program(4) })
    const { state, unmount } = mountProgram()
    await flushPromises()

    expect(state.isDirty.value).toBe(false)
    state.days.value[1]!.title = '胸推'
    expect(await state.save()).toBe(true)

    const payload = mocks.patch.mock.calls[0]?.[1] as {
      expected_version: number
      days: { weekday: number }[]
    }
    expect(payload.expected_version).toBe(3)
    expect(payload.days.map((d) => d.weekday)).toEqual([1, 2, 3, 4, 5, 6, 7])
    expect(state.program.value?.version).toBe(4)
    unmount()
  })

  it('動作已無法使用時拒絕儲存', async () => {
    mocks.get.mockResolvedValue({ result: true, data: program(3) })
    const { state, unmount } = mountProgram()
    await flushPromises()

    state.days.value[1]!.exercises[0]!.unavailable = true
    expect(await state.save()).toBe(false)
    expect(mocks.patch).not.toHaveBeenCalled()
    unmount()
  })

  it('版本衝突（409）等錯誤交給共用錯誤回饋，且保留編輯內容', async () => {
    mocks.get.mockResolvedValue({ result: true, data: program(3) })
    mocks.patch.mockRejectedValue(
      new AppError({ message: '版本衝突', code: 'RES_CONFLICT', status: 409, handled: false }),
    )
    const { state, unmount } = mountProgram()
    await flushPromises()

    state.days.value[1]!.title = '胸推'
    expect(await state.save()).toBe(false)
    expect(mocks.showComposableApiErrorToast).toHaveBeenCalled()
    expect(state.days.value[1]!.title).toBe('胸推')
    unmount()
  })
})
