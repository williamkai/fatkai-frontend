import { mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createFood } from '../test/fixtures'
import FoodCard from './FoodCard.vue'

const authMock = vi.hoisted(() => ({
  store: {
    isAdmin: false,
    user: null as { id: number } | null,
  },
}))

vi.mock('@/stores/auth', () => ({
  useAuthStore: () => authMock.store,
}))

const BaseCardStub = defineComponent({
  name: 'BaseCard',
  setup(_, { slots }) {
    return () => h('div', slots.default?.())
  },
})

const BaseCardActionsStub = defineComponent({
  name: 'BaseCardActions',
  props: { showDelete: { type: Boolean, default: true } },
  emits: ['delete', 'edit'],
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

const FoodNameDisplayStub = defineComponent({
  name: 'FoodNameDisplay',
  setup() {
    return () => h('span')
  },
})

function mountCard(food = createFood({ creator_id: 7 })) {
  return mount(FoodCard, {
    props: { food },
    global: {
      stubs: {
        BaseCard: BaseCardStub,
        BaseCardActions: BaseCardActionsStub,
        FoodNameDisplay: FoodNameDisplayStub,
      },
    },
  })
}

describe('FoodCard', () => {
  beforeEach(() => {
    authMock.store.isAdmin = false
    authMock.store.user = null
  })

  it('建立者可從 grid 卡片編輯與刪除自己的食物', async () => {
    const food = createFood({ creator_id: 7 })
    authMock.store.user = { id: 7 }
    const wrapper = mountCard(food)

    await wrapper.get('[data-test="edit"]').trigger('click')
    await wrapper.get('[data-test="delete"]').trigger('click')

    expect(wrapper.emitted('edit')).toEqual([[food]])
    expect(wrapper.emitted('delete')).toEqual([[food.id]])
  })

  it('非建立者且非管理員時不顯示刪除操作', () => {
    authMock.store.user = { id: 8 }
    const wrapper = mountCard()

    expect(wrapper.find('[data-test="delete"]').exists()).toBe(false)
  })

  it('依三大營養素熱量比例顯示長條圖，且零營養值不產生 NaN', () => {
    const wrapper = mountCard(createFood({ protein: 10, carbohydrates: 10, fat: 0 }))
    const bars = wrapper.findAll('[style]')

    expect(bars).toHaveLength(3)
    expect(bars[0]?.attributes('style')).toContain('width: 50%;')
    expect(bars[1]?.attributes('style')).toContain('width: 50%;')
    expect(bars[2]?.attributes('style')).toContain('width: 0%;')
  })
})
