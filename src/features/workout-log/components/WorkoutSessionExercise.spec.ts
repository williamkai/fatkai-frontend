import { mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { describe, expect, it } from 'vitest'
import type { SessionExerciseItem } from '../types'
import WorkoutSessionExercise from './WorkoutSessionExercise.vue'

const InputNumberStub = defineComponent({
  name: 'ElInputNumber',
  inheritAttrs: false,
  props: { modelValue: Number },
  emits: {
    'update:modelValue': (value: number): boolean => Number.isFinite(value),
  },
  setup(props, { attrs, emit }) {
    return () =>
      h('button', {
        ...attrs,
        'data-value': props.modelValue,
        onClick: () => emit('update:modelValue', 12),
      })
  },
})

function createExercise(overrides: Partial<SessionExerciseItem> = {}): SessionExerciseItem {
  return {
    _tempId: 1,
    exercise_id: 10,
    name: '深蹲',
    part: '腿',
    ...overrides,
    sets: overrides.sets ?? [
      {
        _tempId: 1,
        exercise_id: 10,
        reps: 8,
        rest_seconds: 90,
        rpe: 8,
        weight: 80,
      },
    ],
  }
}

function mountExercise(
  disableAddSet = false,
  exercise: SessionExerciseItem = createExercise(),
): ReturnType<typeof mount> {
  return mount(WorkoutSessionExercise, {
    props: { disableAddSet, exercise, index: 0 },
    global: { stubs: { ElIcon: true, ElInputNumber: InputNumberStub, ElImage: true } },
  })
}

describe('WorkoutSessionExercise', () => {
  it('每個輸入與 icon action 都包含動作和組次名稱', () => {
    const wrapper = mountExercise()

    expect(wrapper.find('[aria-label="深蹲第 1 組重量"]').exists()).toBe(true)
    expect(wrapper.find('[aria-label="深蹲第 1 組次數"]').exists()).toBe(true)
    expect(wrapper.find('[aria-label="深蹲第 1 組 RPE"]').exists()).toBe(true)
    expect(wrapper.find('[aria-label="開始 深蹲第 1 組休息計時"]').exists()).toBe(true)
    expect(wrapper.find('[aria-label="移除 深蹲第 1 組"]').exists()).toBe(true)
    expect(wrapper.find('[aria-label="移除動作 深蹲"]').exists()).toBe(true)
  })

  it('新增、移除動作／組與開始休息皆送出正確 payload', async () => {
    const wrapper = mountExercise()
    await wrapper.get('button[aria-label="移除動作 深蹲"]').trigger('click')
    await wrapper.get('button[aria-label="開始 深蹲第 1 組休息計時"]').trigger('click')
    await wrapper.get('button[aria-label="移除 深蹲第 1 組"]').trigger('click')
    const add = wrapper.findAll('button').find((button) => button.text().includes('新增一組'))
    await add?.trigger('click')

    expect(wrapper.emitted('remove-exercise')).toHaveLength(1)
    expect(wrapper.emitted('start-rest')?.[0]?.[0]).toMatchObject({ _tempId: 1 })
    expect(wrapper.emitted('remove-set')?.[0]).toEqual([0])
    expect(wrapper.emitted('add-set')).toHaveLength(1)
  })

  it('到達上限時新增組按鈕 disabled', () => {
    const wrapper = mountExercise(true)
    const add = wrapper.findAll('button').find((button) => button.text().includes('新增一組'))
    expect(add?.attributes()).toHaveProperty('disabled')
  })

  it('動作有自己上傳的圖片時優先顯示，不用部位通用圖示', () => {
    const wrapper = mountExercise(false, createExercise({ image_url: '/media/exercise/squat.png' }))
    expect(wrapper.getComponent({ name: 'ElImage' }).attributes('src')).toContain(
      '/media/exercise/squat.png',
    )
  })

  it('沒有動作專屬圖片時退回部位通用圖示', () => {
    const wrapper = mountExercise()
    expect(wrapper.getComponent({ name: 'ElImage' }).attributes('src')).toContain(
      '/images/library/exercise/legs-2.png',
    )
  })
})
