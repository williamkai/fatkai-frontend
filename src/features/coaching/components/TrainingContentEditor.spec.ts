import { enableAutoUnmount, flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ExerciseItem } from '@/features/exercise-library/types'
import { WORKOUT_SETS_MAX_PER_SESSION } from '@/features/workout-log/constants'
import {
  addExerciseToContent,
  createEditableSet,
  emptyEditableContent,
} from '../utils/trainingContent'
import type { EditableContent } from '../types'
import TrainingContentEditor from './TrainingContentEditor.vue'

const mocks = vi.hoisted(() => ({ add: vi.fn(), warning: vi.fn() }))
vi.mock('../composables/useAddTrainingExercise', () => ({
  useAddTrainingExercise: () => ({ addExercise: mocks.add }),
}))
vi.mock('element-plus', () => ({ ElMessage: { warning: mocks.warning } }))
const exercise: ExerciseItem = {
  id: 10,
  name: '臥推',
  part: '胸',
  is_public: true,
  parent_id: null,
  image_url: null,
  description: null,
  client_uuid: 'bench',
  exercise_type: null,
  updated_at: '',
  creator_id: 1,
}
const stubs = {
  ElButton: { props: ['disabled'], template: '<button :disabled="disabled"><slot /></button>' },
  ElInput: {
    props: ['modelValue', 'maxlength'],
    template:
      '<input :value="modelValue" :maxlength="maxlength" @input="$emit(\'update:modelValue\', $event.target.value)" />',
  },
  ElInputNumber: { props: ['modelValue', 'min', 'max'], template: '<input :value="modelValue" />' },
  ElIcon: true,
  ElTag: { template: '<span><slot /></span>' },
  ElImage: true,
  ExerciseSelectorDrawer: { props: { visible: Boolean, publicOnly: Boolean }, template: '<div />' },
  'i-ep-delete': true,
  'i-ep-close': true,
  'i-ep-plus': true,
}
function mountEditor(content: EditableContent = emptyEditableContent()): VueWrapper {
  return mount(TrainingContentEditor, {
    props: { modelValue: content },
    slots: { actions: '<button>套用模板</button>' },
    global: { stubs },
  })
}
enableAutoUnmount(afterEach)

describe('TrainingContentEditor', () => {
  beforeEach(() => vi.clearAllMocks())

  it('空內容顯示引導，標題與備註輸入更新 model；快速安排 slot 可見', async () => {
    const content = emptyEditableContent()
    const wrapper = mountEditor(content)
    expect(wrapper.text()).toContain('開始安排訓練動作')
    expect(wrapper.text()).toContain('0 /')
    expect(wrapper.text()).toContain('套用模板')
    await wrapper.get('[data-test="content-title"]').setValue('推日')
    await wrapper.get('[data-test="content-note"]').setValue('控制離心')
    expect(content).toMatchObject({ title: '推日', note: '控制離心' })
    expect(wrapper.get('[data-test="content-title"]').attributes('maxlength')).toBe('100')
    expect(wrapper.get('[data-test="content-note"]').attributes('maxlength')).toBe('200')
  })

  it('選擇動作失敗保留抽屜，成功才關閉；只顯示公開動作', async () => {
    const content = emptyEditableContent()
    const wrapper = mountEditor(content)
    const selector = wrapper.getComponent(stubs.ExerciseSelectorDrawer)
    await wrapper.get('[data-test="exercise-add"]').trigger('click')
    expect(selector.props()).toMatchObject({ visible: true, publicOnly: true })
    mocks.add.mockResolvedValueOnce(false)
    selector.vm.$emit('select', exercise)
    await flushPromises()
    expect(mocks.add).toHaveBeenCalledWith(content, exercise)
    expect(selector.props('visible')).toBe(true)
    mocks.add.mockResolvedValueOnce(true)
    selector.vm.$emit('select', exercise)
    await flushPromises()
    expect(selector.props('visible')).toBe(false)
    selector.vm.$emit('update:visible', true)
    await wrapper.vm.$nextTick()
    expect(selector.props('visible')).toBe(true)
  })

  it('編輯每組目標、複製上一組數值並清空備註；刪除最後一組會移除整個動作', async () => {
    const content = emptyEditableContent()
    addExerciseToContent(content, exercise)
    content.exercises[0]!.unavailable = true
    const wrapper = mountEditor(content)
    expect(wrapper.text()).toContain('已無法使用')
    const numbers = wrapper.findAllComponents(stubs.ElInputNumber)
    for (const [index, value] of [55, 12, 9, 120].entries())
      numbers[index]!.vm.$emit('update:modelValue', value)
    const note = wrapper.findAllComponents(stubs.ElInput)[2]!
    note.vm.$emit('update:modelValue', '慢下放')
    expect(content.exercises[0]!.sets[0]).toMatchObject({
      weight: 55,
      reps: 12,
      rpe: 9,
      rest_seconds: 120,
      note: '慢下放',
    })
    numbers[1]!.vm.$emit('update:modelValue', undefined)
    expect(content.exercises[0]!.sets[0]!.reps).toBe(1)
    await wrapper.get('[data-test="set-add"]').trigger('click')
    expect(wrapper.findAll('[data-test="content-set"]')).toHaveLength(2)
    expect(content.exercises[0]!.sets[1]).toMatchObject({ weight: 55, reps: 1, note: '' })
    await wrapper.get('[data-test="set-remove"]').trigger('click')
    await wrapper.get('[data-test="set-remove"]').trigger('click')
    expect(content.exercises).toEqual([])
    expect(wrapper.text()).toContain('開始安排訓練動作')
  })

  it('可用具名按鈕移除動作；達組數上限時禁止新增', async () => {
    const content = emptyEditableContent()
    addExerciseToContent(content, exercise)
    content.exercises[0]!.sets = Array.from({ length: WORKOUT_SETS_MAX_PER_SESSION }, () =>
      createEditableSet(),
    )
    const wrapper = mountEditor(content)
    expect(wrapper.get('[data-test="set-add"]').attributes('disabled')).toBeDefined()
    expect(wrapper.get('[data-test="exercise-add"]').attributes('disabled')).toBeDefined()
    expect(wrapper.text()).toContain(
      `${WORKOUT_SETS_MAX_PER_SESSION} / ${WORKOUT_SETS_MAX_PER_SESSION} 組`,
    )
    await wrapper.get('[aria-label="移除動作：臥推"]').trigger('click')
    expect(content.exercises).toEqual([])
    expect(wrapper.get('[data-test="exercise-add"]').attributes('disabled')).toBeUndefined()
  })
})
