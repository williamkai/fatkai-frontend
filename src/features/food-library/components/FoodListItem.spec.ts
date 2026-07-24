import { mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createFood } from '../test/fixtures'
import FoodListItem from './FoodListItem.vue'

const authMock = vi.hoisted(() => ({
  store: {
    isAdmin: false,
    user: null as { id: number } | null,
  },
}))

vi.mock('@/stores/auth', () => ({
  useAuthStore: () => authMock.store,
}))

const BaseListItemStub = defineComponent({
  name: 'BaseListItem',
  setup(_, { slots }) {
    return () => h('div', [slots.prefix?.(), slots.default?.(), slots.suffix?.()])
  },
})

const BaseListActionsStub = defineComponent({
  name: 'BaseListActions',
  props: { showDelete: { type: Boolean, default: true } },
  emits: ['edit', 'delete'],
  setup(props, { emit }) {
    return () =>
      h('div', [
        h('button', { 'data-test': 'edit', onClick: () => emit('edit') }, 'edit'),
        props.showDelete
          ? h('button', { 'data-test': 'delete', onClick: () => emit('delete') }, 'delete')
          : null,
      ])
  },
})

const FoodNameBrandStackStub = defineComponent({
  name: 'FoodNameBrandStack',
  props: { name: { type: String, required: true } },
  setup(props) {
    return () => h('span', props.name)
  },
})

function mountItem() {
  return mount(FoodListItem, {
    props: { food: createFood({ creator_id: 7 }) },
    global: {
      stubs: {
        BaseListActions: BaseListActionsStub,
        BaseListItem: BaseListItemStub,
        FoodNameBrandStack: FoodNameBrandStackStub,
      },
    },
  })
}

describe('FoodListItem', () => {
  beforeEach(() => {
    authMock.store.isAdmin = false
    authMock.store.user = null
  })

  it('食物建立者可編輯與刪除，並將正確資料 emit 給父層', async () => {
    authMock.store.user = { id: 7 }
    const wrapper = mountItem()

    await wrapper.get('[data-test="edit"]').trigger('click')
    await wrapper.get('[data-test="delete"]').trigger('click')

    expect(wrapper.emitted('edit')).toEqual([[createFood({ creator_id: 7 })]])
    expect(wrapper.emitted('delete')).toEqual([[1]])
  })

  it('非建立者且非管理員時不提供刪除操作', () => {
    authMock.store.user = { id: 8 }
    const wrapper = mountItem()

    expect(wrapper.find('[data-test="delete"]').exists()).toBe(false)
  })

  it('管理員可刪除其他使用者建立的食物', () => {
    authMock.store.isAdmin = true
    const wrapper = mountItem()

    expect(wrapper.find('[data-test="delete"]').exists()).toBe(true)
  })
})
