import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h, ref } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { AppError } from '@/core/http/errors'
import type { MyTrainingDay, MyTrainingEntry, WorkoutDraft } from '../types'
import {
  useCoachTrainingSelector,
  type UseCoachTrainingSelectorReturn,
} from './useCoachTrainingSelector'

const mocks = vi.hoisted(() => ({
  error: vi.fn(),
  getDraft: vi.fn(),
  getWeek: vi.fn(),
  showComposableApiErrorToast: vi.fn(),
}))

vi.mock('../api', () => ({ myTrainingAPI: { get: mocks.getWeek, getDraft: mocks.getDraft } }))
vi.mock('@/core/ui/appErrorFeedback', () => ({
  showComposableApiErrorToast: mocks.showComposableApiErrorToast,
}))
vi.mock('element-plus', () => ({ ElMessage: { error: mocks.error } }))

function entry(overrides: Partial<MyTrainingEntry> = {}): MyTrainingEntry {
  return {
    relationship_id: 3,
    coach: { user_uuid: 'c-1', nickname: '阿凱教練' },
    source: 'program',
    override_id: null,
    program_id: 9,
    title: '推',
    note: null,
    sets: [
      {
        set_order: 1,
        exercise_id: 10,
        exercise_name: '臥推',
        exercise_part: '胸',
        exercise_image_url: null,
        exercise_available: true,
        reps: 8,
        weight: 60,
        rpe: 8,
        rest_seconds: null,
        note: null,
      },
    ],
    ...overrides,
  }
}

function day(date: string, weekday: number, entries: MyTrainingEntry[]): MyTrainingDay {
  return { training_date: date, weekday, entries }
}

const draft: WorkoutDraft = {
  relationship_id: 3,
  training_date: '2026-10-05',
  source: 'program',
  title: '推',
  note: null,
  sets: [],
  unavailable_exercises: [],
}

function mountSelector(visible = ref(false)): {
  state: UseCoachTrainingSelectorReturn
  visible: typeof visible
  unmount: () => void
} {
  let captured: UseCoachTrainingSelectorReturn | null = null
  const wrapper = mount(
    defineComponent({
      setup() {
        captured = useCoachTrainingSelector(visible)
        return () => h('div')
      },
    }),
  )
  if (!captured) throw new Error('useCoachTrainingSelector did not initialize')
  return { state: captured, visible, unmount: () => wrapper.unmount() }
}

describe('useCoachTrainingSelector', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.useFakeTimers()
    // 2026-10-05（週一）臺北時間中午
    vi.setSystemTime(new Date('2026-10-05T04:00:00Z'))
    mocks.getWeek.mockResolvedValue({
      result: true,
      data: {
        start_date: '2026-10-05',
        end_date: '2026-10-11',
        days: [
          day('2026-10-05', 1, [entry(), entry({ relationship_id: 4, sets: [], source: 'none' })]),
          day('2026-10-06', 2, []),
        ],
      },
    })
  })

  afterEach(() => {
    vi.useRealTimers()
  })

  it('開啟時預設查今天所在的週，只列有內容的條目（休息與無安排不列）', async () => {
    const { state, visible, unmount } = mountSelector()
    visible.value = true
    await flushPromises()

    expect(mocks.getWeek).toHaveBeenCalledWith({ week_of: '2026-10-05' })
    expect(state.selectedDate.value).toBe('2026-10-05')
    expect(state.importableEntries.value.map((e) => e.relationship_id)).toEqual([3])
    unmount()
  })

  it('切換同週其他天不再打 API；切週才重新查詢', async () => {
    const { state, visible, unmount } = mountSelector()
    visible.value = true
    await flushPromises()

    state.selectDate('2026-10-06')
    expect(state.importableEntries.value).toEqual([])
    expect(mocks.getWeek).toHaveBeenCalledTimes(1)

    state.shiftWeek(1)
    await flushPromises()
    expect(mocks.getWeek).toHaveBeenLastCalledWith({ week_of: '2026-10-13' })
    unmount()
  })

  it('選定條目後依該日取得預填內容', async () => {
    mocks.getDraft.mockResolvedValue({ result: true, data: draft })
    const { state, visible, unmount } = mountSelector()
    visible.value = true
    await flushPromises()

    const result = await state.pickEntry(entry())
    expect(mocks.getDraft).toHaveBeenCalledWith({ relationship_id: 3, date: '2026-10-05' })
    expect(result).toEqual(draft)
    unmount()
  })

  it('取得預填時關係已解除（404）：重新整理清單並回傳 null', async () => {
    mocks.getDraft.mockRejectedValue(
      new AppError({ message: '找不到', code: 'RES_NOT_FOUND', status: 404, handled: false }),
    )
    const { state, visible, unmount } = mountSelector()
    visible.value = true
    await flushPromises()
    mocks.getWeek.mockClear()

    expect(await state.pickEntry(entry())).toBeNull()
    expect(mocks.getWeek).toHaveBeenCalledTimes(1)
    expect(mocks.showComposableApiErrorToast).toHaveBeenCalled()
    unmount()
  })

  it('載入週課表失敗時標示 loadFailed', async () => {
    mocks.getWeek.mockRejectedValue(
      new AppError({ message: 'x', code: 'UNKNOWN', status: 500, handled: false }),
    )
    const { state, visible, unmount } = mountSelector()
    visible.value = true
    await flushPromises()
    expect(state.loadFailed.value).toBe(true)
    expect(state.days.value).toEqual([])
    unmount()
  })
})
