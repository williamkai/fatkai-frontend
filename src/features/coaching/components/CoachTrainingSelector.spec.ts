import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { ref } from 'vue'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { UseCoachTrainingSelectorReturn } from '../composables/useCoachTrainingSelector'
import type { MyTrainingEntry, WorkoutDraft } from '../types'
import CoachTrainingSelector from './CoachTrainingSelector.vue'

const mocks = vi.hoisted(() => ({
  useSelector: vi.fn(),
  fetch: vi.fn(),
  select: vi.fn(),
  shift: vi.fn(),
  pick: vi.fn(),
}))
vi.mock('../composables/useCoachTrainingSelector', () => ({
  useCoachTrainingSelector: mocks.useSelector,
}))
let state: UseCoachTrainingSelectorReturn
const entry: MyTrainingEntry = {
  relationship_id: 8,
  coach: { nickname: '阿明', user_uuid: 'coach' },
  source: 'override',
  title: '推日',
  note: '控制離心',
  override_id: 1,
  program_id: null,
  sets: [],
}
const stubs = {
  BaseSelectorDrawer: {
    props: ['visible'],
    template: '<div><slot name="toolbar" /><slot /></div>',
  },
  BaseEmptyState: {
    props: ['title', 'description'],
    template: '<button @click="$emit(\'action\')">{{ title }} {{ description }}</button>',
  },
  ElIcon: true,
  'i-ep-notebook': true,
  'i-ep-arrow-left': true,
  'i-ep-arrow-right': true,
}
enableAutoUnmount(afterEach)

describe('CoachTrainingSelector', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    state = {
      isLoading: ref(false),
      isPickingDraft: ref(false),
      loadFailed: ref(false),
      days: ref([{ training_date: '2026-10-27', weekday: 2, entries: [entry] }]),
      selectedDate: ref('2026-10-27'),
      selectedDay: ref(null),
      importableEntries: ref([entry]),
      fetchWeek: mocks.fetch,
      selectDate: mocks.select,
      shiftWeek: mocks.shift,
      pickEntry: mocks.pick,
    }
    mocks.useSelector.mockReturnValue(state)
  })

  it('顯示日期、教練與指定安排；切日、前後週和關閉操作委派正確', async () => {
    const wrapper = mount(CoachTrainingSelector, { props: { visible: true }, global: { stubs } })
    expect(wrapper.get('[data-test="coach-day"]').text()).toContain('10/27')
    expect(wrapper.get('[data-test="coach-day"]').attributes('aria-pressed')).toBe('true')
    expect(wrapper.text()).toContain('阿明')
    expect(wrapper.text()).toContain('指定日期安排')
    expect(wrapper.text()).toContain('控制離心')
    await wrapper.get('[data-test="coach-day"]').trigger('click')
    await wrapper.get('[data-test="coach-prev-week"]').trigger('click')
    await wrapper.get('[data-test="coach-next-week"]').trigger('click')
    expect(mocks.select).toHaveBeenCalledWith('2026-10-27')
    expect(mocks.shift.mock.calls).toEqual([[-1], [1]])
    await wrapper.setProps({ visible: false })
    expect(mocks.useSelector.mock.calls[0]?.[0].value).toBe(false)
    wrapper.getComponent(stubs.BaseSelectorDrawer).vm.$emit('update:visible', false)
    expect(wrapper.emitted('update:visible')).toEqual([[false]])
  })

  it('載入、錯誤重試、休息空狀態互斥；沒有名稱時顯示 fallback', async () => {
    state.isLoading.value = true
    const wrapper = mount(CoachTrainingSelector, { props: { visible: true }, global: { stubs } })
    expect(wrapper.text()).toContain('讀取教練課表中')
    expect(wrapper.find('[data-test="coach-entry"]').exists()).toBe(false)
    state.isLoading.value = false
    state.loadFailed.value = true
    await wrapper.vm.$nextTick()
    await wrapper.getComponent(stubs.BaseEmptyState).trigger('click')
    expect(mocks.fetch).toHaveBeenCalledTimes(1)
    state.loadFailed.value = false
    state.importableEntries.value = []
    await wrapper.vm.$nextTick()
    expect(wrapper.text()).toContain('這天沒有教練安排的訓練')
    state.importableEntries.value = [
      {
        ...entry,
        title: null,
        note: null,
        coach: { nickname: null, user_uuid: 'coach' },
        source: 'program',
      },
    ]
    await wrapper.vm.$nextTick()
    expect(wrapper.text()).toContain('教練課表')
    expect(wrapper.text()).not.toContain('指定日期安排')
  })

  it('選取失敗不關閉；取草稿期間禁用，成功依序 emit 草稿與關閉', async () => {
    const wrapper = mount(CoachTrainingSelector, { props: { visible: true }, global: { stubs } })
    mocks.pick.mockResolvedValueOnce(null)
    await wrapper.get('[data-test="coach-entry"]').trigger('click')
    await flushPromises()
    expect(mocks.pick).toHaveBeenCalledWith(entry)
    expect(wrapper.emitted('select')).toBeUndefined()
    expect(wrapper.emitted('update:visible')).toBeUndefined()
    state.isPickingDraft.value = true
    await wrapper.vm.$nextTick()
    expect(wrapper.get('[data-test="coach-entry"]').attributes('disabled')).toBeDefined()
    state.isPickingDraft.value = false
    const draft: WorkoutDraft = {
      relationship_id: 8,
      training_date: '2026-10-27',
      source: 'override',
      title: '推日',
      note: null,
      sets: [],
      unavailable_exercises: [],
    }
    mocks.pick.mockResolvedValueOnce(draft)
    await wrapper.vm.$nextTick()
    await wrapper.get('[data-test="coach-entry"]').trigger('click')
    await flushPromises()
    expect(wrapper.emitted('select')).toEqual([[draft]])
    expect(wrapper.emitted('update:visible')).toEqual([[false]])
  })
})
