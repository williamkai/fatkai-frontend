import { flushPromises, mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { describe, expect, it } from 'vitest'
import FoodFilterDrawer from './FoodFilterDrawer.vue'

const ElDrawerStub = defineComponent({
  name: 'ElDrawer',
  setup(_, { slots }) {
    return () => h('div', slots.default?.())
  },
})

const vendor = (id: number, name: string, channel: string) => ({
  id,
  code: `v${id}`,
  name,
  channel,
  channel_label: channel,
  sort_order: id,
  is_active: true,
})
const vendors = [vendor(1, '全家', 'convenience_store'), vendor(2, '麥當勞', 'restaurant')]
const categories = [{ id: 3, code: 'drink', name: '飲料', sort_order: 1, is_active: true }]
const channelOptions = [
  { value: 'convenience_store', label: '超商' },
  { value: 'restaurant', label: '餐廳' },
]

function mountDrawer(props: Record<string, unknown> = {}) {
  return mount(FoodFilterDrawer, {
    props: { visible: true, vendors, categories, channelOptions, ...props },
    global: { stubs: { ElDrawer: ElDrawerStub } },
  })
}

const pill = (wrapper: ReturnType<typeof mountDrawer>, section: string, text: string) =>
  wrapper
    .findAll(`section[aria-label="${section}"] button`)
    .find((button) => button.text() === text)!
const action = (wrapper: ReturnType<typeof mountDrawer>, text: string) =>
  wrapper.findAll('button').find((button) => button.text() === text)!

describe('FoodFilterDrawer', () => {
  it('選擇只改草稿，按套用才一次送出全部條件並關閉', async () => {
    const wrapper = mountDrawer()

    await pill(wrapper, '通路', '超商').trigger('click')
    await pill(wrapper, '廠商', '全家').trigger('click')
    await pill(wrapper, '分類', '飲料').trigger('click')
    expect(wrapper.emitted('apply')).toBeUndefined()
    await action(wrapper, '套用').trigger('click')

    expect(wrapper.emitted('apply')).toEqual([
      [{ channel: 'convenience_store', vendorId: 1, categoryId: 3 }],
    ])
    expect(wrapper.emitted('update:visible')).toEqual([[false]])
  })

  it('再點一次已選的選項即取消；初始值取自目前已套用的篩選', async () => {
    const wrapper = mountDrawer({ categoryId: 3 })

    expect(pill(wrapper, '分類', '飲料').attributes('aria-pressed')).toBe('true')
    await pill(wrapper, '分類', '飲料').trigger('click')
    await action(wrapper, '套用').trigger('click')

    expect(wrapper.emitted('apply')).toEqual([
      [{ channel: undefined, vendorId: undefined, categoryId: undefined }],
    ])
  })

  it('選了通路只列出該通路的廠商，已選的廠商不屬於新通路時一併清掉', async () => {
    const wrapper = mountDrawer({ vendorId: 2 })

    await pill(wrapper, '通路', '超商').trigger('click')

    expect(wrapper.findAll('section[aria-label="廠商"] button').map((b) => b.text())).toEqual([
      '全家',
    ])
    await action(wrapper, '套用').trigger('click')
    expect(wrapper.emitted('apply')).toEqual([
      [{ channel: 'convenience_store', vendorId: undefined, categoryId: undefined }],
    ])
  })

  it('取消不套用；重新開啟時草稿回到目前已套用的篩選', async () => {
    const wrapper = mountDrawer({ categoryId: 3 })

    await pill(wrapper, '分類', '飲料').trigger('click')
    await action(wrapper, '取消').trigger('click')
    await wrapper.setProps({ visible: false })
    await wrapper.setProps({ visible: true })
    await flushPromises()

    expect(wrapper.emitted('apply')).toBeUndefined()
    expect(pill(wrapper, '分類', '飲料').attributes('aria-pressed')).toBe('true')
  })

  it('重設清空草稿；沒有草稿時重設停用；沒有選項的區塊不顯示', async () => {
    const empty = mountDrawer({ categories: [] })
    expect(action(empty, '重設').attributes('disabled')).toBeDefined()
    expect(empty.find('section[aria-label="分類"]').exists()).toBe(false)

    const selected = mountDrawer({ channel: 'convenience_store' })
    await action(selected, '重設').trigger('click')
    await action(selected, '套用').trigger('click')
    expect(selected.emitted('apply')).toEqual([
      [{ channel: undefined, vendorId: undefined, categoryId: undefined }],
    ])
  })
})
