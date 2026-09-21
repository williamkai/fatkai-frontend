import { mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { describe, expect, it } from 'vitest'
import DateInviteHomeView from './DateInviteHomeView.vue'

const DateInvitePageTabsStub = defineComponent({
  name: 'DateInvitePageTabs',
  props: { modelValue: { type: String, required: true } },
  emits: {
    'update:modelValue': (value: string): boolean => value.length > 0,
  },
  setup(_, { emit }) {
    return () =>
      h('div', [
        h('button', {
          'data-test': 'invites-tab',
          onClick: () => emit('update:modelValue', 'invites'),
        }),
        h('button', {
          'data-test': 'locations-tab',
          onClick: () => emit('update:modelValue', 'locations'),
        }),
      ])
  },
})

function viewStub(name: string): ReturnType<typeof defineComponent> {
  return defineComponent({
    name,
    setup() {
      return () => h('div', { 'data-test': name })
    },
  })
}

describe('DateInviteHomeView', () => {
  it('預設顯示邀請清單，切換分頁時只顯示對應子 View', async () => {
    const wrapper = mount(DateInviteHomeView, {
      global: {
        stubs: {
          BasePageHeader: true,
          DateInvitePageTabs: DateInvitePageTabsStub,
          DateInviteListView: viewStub('invite-list-view'),
          DateLocationListView: viewStub('location-list-view'),
        },
      },
    })

    expect(wrapper.find('[data-test="invite-list-view"]').exists()).toBe(true)
    expect(wrapper.find('[data-test="location-list-view"]').exists()).toBe(false)

    await wrapper.get('[data-test="locations-tab"]').trigger('click')

    expect(wrapper.find('[data-test="invite-list-view"]').exists()).toBe(false)
    expect(wrapper.find('[data-test="location-list-view"]').exists()).toBe(true)

    await wrapper.get('[data-test="invites-tab"]').trigger('click')

    expect(wrapper.find('[data-test="invite-list-view"]').exists()).toBe(true)
    expect(wrapper.find('[data-test="location-list-view"]').exists()).toBe(false)
  })
})
