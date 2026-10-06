import { mount } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { createWorkoutLog } from '../test/fixtures'
import WorkoutLogCard from './WorkoutLogCard.vue'

describe('WorkoutLogCard', () => {
  it('呈現標題與組數，滑鼠及鍵盤皆可開啟', async () => {
    const wrapper = mount(WorkoutLogCard, {
      props: { log: createWorkoutLog() },
      global: { stubs: { ElIcon: true } },
    })
    const card = wrapper.get('[role="button"]')

    expect(card.attributes('aria-label')).toBe('開啟 腿部訓練')
    expect(wrapper.text()).toContain('1 動作 · 1 組')
    await card.trigger('click')
    await card.trigger('keydown.enter')
    await card.trigger('keydown.space')
    expect(wrapper.emitted('click')).toHaveLength(3)
  })

  it('刪除按鈕有目標名稱，且不觸發卡片 click', async () => {
    const wrapper = mount(WorkoutLogCard, {
      props: { log: createWorkoutLog({ title: null }) },
      global: { stubs: { ElIcon: true } },
    })

    expect(wrapper.get('h4').text()).toBe('未命名訓練') // L-008：可見標題也要有 fallback
    await wrapper.get('button[aria-label="刪除 未命名訓練"]').trigger('click')
    expect(wrapper.emitted('delete')).toHaveLength(1)
    expect(wrapper.emitted('click')).toBeUndefined()
    expect(wrapper.get('[role="button"]').attributes('aria-label')).toBe('開啟 未命名訓練')
  })

  it.each(['enter', 'space'] as const)('鍵盤以 %s 操作刪除按鈕時不會開啟卡片', async (key) => {
    const wrapper = mount(WorkoutLogCard, {
      props: { log: createWorkoutLog() },
      global: { stubs: { ElIcon: true } },
    })

    await wrapper.get('button[aria-label="刪除 腿部訓練"]').trigger(`keydown.${key}`)

    expect(wrapper.emitted('click')).toBeUndefined()
  })

  it('showDelete 為 false 時不渲染刪除鍵（例如歷史匯入等唯讀情境）', () => {
    const wrapper = mount(WorkoutLogCard, {
      props: { log: createWorkoutLog(), showDelete: false },
      global: { stubs: { ElIcon: true } },
    })

    expect(wrapper.find('button[aria-label^="刪除"]').exists()).toBe(false)
  })
})
