import { mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import UserProfileView from './UserProfileView.vue'

const mocks = vi.hoisted(() => ({
  route: {
    query: {
      tab: undefined as string | undefined,
    },
  },
}))

vi.mock('vue-router', () => ({
  useRoute: () => mocks.route,
}))

const ElTabsStub = defineComponent({
  name: 'ElTabs',
  props: {
    modelValue: { type: String, required: true },
  },
  emits: ['update:modelValue'],
  setup(props, { slots }) {
    return () => h('div', { 'data-active-tab': props.modelValue }, slots.default?.())
  },
})

const PassthroughStub = defineComponent({
  setup(_, { slots }) {
    return () => h('div', slots.default?.())
  },
})

function mountView() {
  return mount(UserProfileView, {
    global: {
      stubs: {
        BaseCard: PassthroughStub,
        BasePageHeader: true,
        ElTabPane: PassthroughStub,
        ElTabs: ElTabsStub,
        UserDietSearchKeywordsForm: true,
        UserModuleSquare: true,
        UserProfileForm: true,
      },
    },
  })
}

describe('UserProfileView', () => {
  beforeEach(() => {
    mocks.route.query.tab = undefined
  })

  it('預設與未知 query 使用基本資料頁籤', () => {
    mocks.route.query.tab = 'unknown'
    const wrapper = mountView()

    expect(wrapper.get('[data-active-tab]').attributes('data-active-tab')).toBe('profile')
  })

  it('tab=modules 時直接開啟模組廣場', () => {
    mocks.route.query.tab = 'modules'
    const wrapper = mountView()

    expect(wrapper.get('[data-active-tab]').attributes('data-active-tab')).toBe('modules')
  })

  it('tab=preferences 時直接開啟偏好設定', () => {
    mocks.route.query.tab = 'preferences'
    const wrapper = mountView()

    expect(wrapper.get('[data-active-tab]').attributes('data-active-tab')).toBe('preferences')
    expect(wrapper.findComponent({ name: 'UserDietSearchKeywordsForm' }).exists()).toBe(true)
  })
})
