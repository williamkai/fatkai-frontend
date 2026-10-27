import { enableAutoUnmount, mount } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import CoachApplyCard from './CoachApplyCard.vue'

const stubs = {
  BaseCard: { template: '<section><slot /></section>' },
  ElButton: {
    props: ['disabled', 'loading'],
    template: '<button :disabled="disabled"><slot /></button>',
  },
}
enableAutoUnmount(afterEach)

describe('CoachApplyCard', () => {
  it('狀態未載入禁用申請，審核中隱藏申請；被拒絕時可重新申請', async () => {
    const wrapper = mount(CoachApplyCard, {
      props: { status: null, isApplying: false },
      global: { stubs },
    })
    expect(wrapper.get('[data-test="coach-apply"]').attributes('disabled')).toBeDefined()
    await wrapper.get('[data-test="coach-apply"]').trigger('click')
    expect(wrapper.emitted('apply')).toBeUndefined()
    await wrapper.setProps({ status: 'pending' })
    expect(wrapper.text()).toContain('申請審核中')
    expect(wrapper.find('[data-test="coach-apply"]').exists()).toBe(false)
    await wrapper.setProps({ status: 'rejected' })
    expect(wrapper.text()).toContain('先前的申請未通過')
    await wrapper.get('[data-test="coach-apply"]').trigger('click')
    expect(wrapper.emitted('apply')).toEqual([[]])
    await wrapper.setProps({ isApplying: true })
    expect(wrapper.getComponent(stubs.ElButton).props('loading')).toBe(true)
  })
})
