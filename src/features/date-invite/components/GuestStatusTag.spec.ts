import { mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { describe, expect, it } from 'vitest'
import type { DateInviteGuestStatus } from '../types'
import GuestStatusTag from './GuestStatusTag.vue'

const ElTagStub = defineComponent({
  props: ['type'],
  setup(props, { slots }) {
    return () => h('span', { 'data-type': props.type }, slots.default?.())
  },
})

function mountTag(status: DateInviteGuestStatus): ReturnType<typeof mount> {
  return mount(GuestStatusTag, {
    props: { status },
    global: { stubs: { ElTag: ElTagStub } },
  })
}

describe('GuestStatusTag', () => {
  it.each<[DateInviteGuestStatus, string, string]>([
    ['pending', '尚未填寫', 'info'],
    ['responded', '已填寫', 'primary'],
    ['confirmed', '確認出席', 'success'],
    ['withdrawn', '不參加', 'danger'],
  ])('status=%s 顯示「%s」且 tag type 為 %s', (status, label, tagType) => {
    const wrapper = mountTag(status)

    expect(wrapper.text()).toBe(label)
    expect(wrapper.find('[data-type]').attributes('data-type')).toBe(tagType)
  })
})
