import { mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { describe, expect, it } from 'vitest'
import NoteLayout from './NoteLayout.vue'

const RouteComponent = defineComponent({
  setup() {
    return () => h('main', { 'data-test': 'note-route' }, 'note route')
  },
})

const RouterViewStub = defineComponent({
  setup(_, { slots }) {
    return () => slots.default?.({ Component: RouteComponent })
  },
})

describe('NoteLayout', () => {
  it('將子路由 component 放在 Note module root 與 transition 中', () => {
    const wrapper = mount(NoteLayout, {
      global: {
        stubs: {
          RouterView: RouterViewStub,
          Transition: false,
        },
      },
    })

    expect(wrapper.find('.note-module-root').exists()).toBe(true)
    expect(wrapper.get('[data-test="note-route"]').text()).toBe('note route')
  })
})
