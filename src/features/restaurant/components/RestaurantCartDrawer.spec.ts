import { mount } from '@vue/test-utils'
import { ref } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { cart, oneCart, stoppedCartItem } from '../test/cartFixtures'
import { customerEntryWithoutImage, customerMenu } from '../test/customerMenuFixtures'
import RestaurantCartDrawer from './RestaurantCartDrawer.vue'

const state = vi.hoisted(() => ({ mobile: false }))
vi.mock('@/core/device/useMediaQuery', () => ({ useMediaQuery: () => ref(state.mobile) }))
beforeEach(() => {
  state.mobile = false
})
function setup(): ReturnType<typeof mount> {
  const thirdItem = {
    ...stoppedCartItem,
    meal_session_item_id: customerEntryWithoutImage.id,
    menu_item_id: customerEntryWithoutImage.menu_item_id,
    name: customerEntryWithoutImage.name,
    is_open_for_new: true,
  }
  const data = {
    ...cart,
    items: [...cart.items, thirdItem, stoppedCartItem],
    total_quantity: 4,
    total_amount: 480,
  }
  return mount(RestaurantCartDrawer, {
    props: {
      visible: true,
      cart: data,
      carts: { ...oneCart, carts: [data], total_quantity: 4 },
      menu: customerMenu,
      now: Date.parse('2026-11-04T02:00:00Z'),
      disabled: false,
    },
    global: {
      stubs: {
        ElDrawer: {
          props: ['modelValue', 'direction', 'size'],
          emits: ['update:modelValue'],
          template: '<div :data-direction="direction"><slot /></div>',
        },
        ElInputNumber: {
          props: ['modelValue', 'max', 'disabled'],
          emits: ['change'],
          template:
            '<button class="quantity" :data-max="max" :disabled="disabled" @click="$emit(\'change\', modelValue - 1)">{{ modelValue }}</button>',
        },
        ElButton: {
          props: ['disabled'],
          emits: ['click'],
          template: '<button :disabled="disabled" @click="$emit(\'click\')"><slot /></button>',
        },
      },
    },
  })
}
describe('RestaurantCartDrawer', () => {
  it('依回應順序顯示明細、金額、營養及上限（M4、M10）', () => {
    const wrapper = setup()
    expect(wrapper.text().indexOf('香煎雞腿')).toBeLessThan(wrapper.text().indexOf('停止供應的菜'))
    expect(wrapper.text().indexOf('蔬菜餐')).toBeLessThan(wrapper.text().indexOf('停止供應的菜'))
    for (const value of [
      '單價 $120．小計 $240',
      '已停止供應，只能減少',
      '份數合計 4 份．金額合計 $480',
      '熱量 901.0 kcal',
      '蛋白質 60.50 g',
      '脂肪 31.00 g',
      '碳水 80.24 g',
      '鈉 1000 mg',
      '所有購物車合計 4／10 份，還能加 6 份',
    ])
      expect(wrapper.text()).toContain(value)
    expect(wrapper.findAll('.quantity')[2]!.attributes('data-max')).toBe('1')
    expect(wrapper.get('[data-direction]').attributes('data-direction')).toBe('rtl')
  })
  it('移除與數量變更只送 emit；送出中停用（M3、M5）', async () => {
    const wrapper = setup()
    await wrapper.findAll('.quantity')[0]!.trigger('click')
    expect(wrapper.emitted('update:quantity')?.[0]).toEqual([31, 1])
    const remove = wrapper.findAll('button').find((button) => button.text() === '移除')!
    await remove.trigger('click')
    expect(wrapper.emitted('update:quantity')?.[1]).toEqual([31, 0])
    await wrapper.setProps({ disabled: true })
    expect(
      wrapper.findAll('button').every((button) => button.attributes('disabled') !== undefined),
    ).toBe(true)
  })
  it('手機從下方開啟（M21，實際排版需瀏覽器驗收）', () => {
    state.mobile = true
    expect(setup().get('[data-direction]').attributes('data-direction')).toBe('btt')
  })
  it('菜單仍顯示供應但購物車明細已停供時不允許增加（M10）', async () => {
    const wrapper = setup()
    await wrapper.setProps({
      menu: {
        ...customerMenu,
        items: customerMenu.items.map((entry) => ({ ...entry, is_open_for_new: true })),
      },
    })
    expect(wrapper.text()).toContain('已停止供應，只能減少')
    expect(wrapper.findAll('.quantity')[2]!.attributes('data-max')).toBe('1')
  })
})
