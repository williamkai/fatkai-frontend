import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { InviteLocationRead, Location } from '../types'
import { createLocation } from '../test/fixtures'
import InviteLocationsCard from './InviteLocationsCard.vue'

const PassthroughStub = defineComponent({
  setup(_, { slots }) {
    return () => h('div', slots.default?.())
  },
})

const ElButtonStub = defineComponent({
  inheritAttrs: false,
  setup(_, { attrs, slots }) {
    return () => h('button', attrs, slots.default?.())
  },
})

/** 拖曳排序的實際互動交給 vuedraggable（SortableJS）本身，測試只需驗證資料流：
 *  依 modelValue 渲染 #item slot，並提供一顆按鈕模擬「拖曳完成」（反轉順序）。 */
const DraggableStub = defineComponent({
  props: {
    modelValue: { type: Array as () => InviteLocationRead[], default: () => [] },
  },
  emits: ['update:modelValue'],
  setup(props, { slots, emit }) {
    return () =>
      h('ul', [
        h('button', {
          'data-test': 'simulate-reorder',
          onClick: () => emit('update:modelValue', [...props.modelValue].reverse()),
        }),
        ...props.modelValue.map((element, index) => slots.item?.({ element, index })),
      ])
  },
})

const ElInputStub = defineComponent({
  inheritAttrs: false,
  props: { modelValue: { type: String, default: '' } },
  emits: ['update:modelValue'],
  setup(props, { attrs, emit }) {
    return () =>
      h('textarea', {
        ...attrs,
        value: props.modelValue,
        onInput: (event: Event) =>
          emit('update:modelValue', (event.target as HTMLTextAreaElement).value),
      })
  },
})

/** el-select 的簡化 stub：用原生 <select>，選項由 #default slot（el-option）渲染出的 <option> 提供 */
const ElSelectStub = defineComponent({
  inheritAttrs: false,
  props: { modelValue: { type: [Number, String, null], default: null } },
  emits: ['update:modelValue'],
  setup(props, { attrs, emit, slots }) {
    return () =>
      h(
        'select',
        {
          ...attrs,
          value: props.modelValue ?? '',
          onChange: (event: Event) => {
            const raw = (event.target as HTMLSelectElement).value
            emit('update:modelValue', raw === '' ? null : Number(raw))
          },
        },
        [h('option', { value: '' }, ''), slots.default?.()],
      )
  },
})

const ElOptionStub = defineComponent({
  props: {
    value: { type: [Number, String], required: true },
    label: { type: String, default: '' },
  },
  setup(props) {
    return () => h('option', { value: props.value }, props.label)
  },
})

function createInviteLocation(overrides: Partial<InviteLocationRead> = {}): InviteLocationRead {
  return {
    id: 1,
    location: createLocation(),
    custom_message: null,
    is_finalized: false,
    sort_order: 0,
    ...overrides,
  }
}

function mountCard(props: {
  locations: InviteLocationRead[]
  editable: boolean
  isSaving?: boolean
  onSave: (data: unknown) => Promise<boolean>
  locationOptions?: Location[]
  onAdd?: (data: unknown) => Promise<boolean>
  onRemove?: (inviteLocationId: number) => Promise<boolean>
}): VueWrapper {
  return mount(InviteLocationsCard, {
    props: {
      locationOptions: [],
      onAdd: vi.fn(async () => true),
      onRemove: vi.fn(async () => true),
      ...props,
    },
    global: {
      stubs: {
        BaseCard: PassthroughStub,
        draggable: DraggableStub,
        ElButton: ElButtonStub,
        ElIcon: true,
        ElInput: ElInputStub,
        ElSelect: ElSelectStub,
        ElOption: ElOptionStub,
        ElTag: PassthroughStub,
        'i-ep-rank': true,
        'i-ep-map-location': true,
        'i-ep-delete': true,
      },
    },
  })
}

describe('InviteLocationsCard', () => {
  beforeEach(() => {
    vi.clearAllMocks()
  })

  it('未編輯時依 sort_order 排序顯示，不顯示拖曳把手與輸入框', () => {
    const wrapper = mountCard({
      locations: [
        createInviteLocation({ id: 1, sort_order: 2, location: createLocation({ name: '後排' }) }),
        createInviteLocation({ id: 2, sort_order: 0, location: createLocation({ name: '前排' }) }),
      ],
      editable: true,
      onSave: vi.fn(),
    })

    const names = wrapper.findAll('p.font-bold').map((p) => p.text())
    expect(names.findIndex((t) => t.includes('前排'))).toBeLessThan(
      names.findIndex((t) => t.includes('後排')),
    )
    expect(wrapper.find('textarea').exists()).toBe(false)
    expect(wrapper.find('.location-drag-handle').exists()).toBe(false)
  })

  it('editable=false 時不顯示任何編輯按鈕', () => {
    const wrapper = mountCard({
      locations: [createInviteLocation()],
      editable: false,
      onSave: vi.fn(),
    })

    expect(wrapper.find('[data-test="start-edit-locations"]').exists()).toBe(false)
  })

  it('點擊「編輯」進入編輯模式，顯示拖曳把手與輸入框', async () => {
    const wrapper = mountCard({
      locations: [createInviteLocation({ custom_message: '記得先訂位' })],
      editable: true,
      onSave: vi.fn(),
    })

    await wrapper.get('[data-test="start-edit-locations"]').trigger('click')

    expect(wrapper.find('.location-drag-handle').exists()).toBe(true)
    expect(wrapper.get('textarea').element.value).toBe('記得先訂位')
  })

  it('只改文案、沒拖曳：儲存時只送有改動的那幾筆，不帶 order', async () => {
    const onSave = vi.fn(async () => true)
    const wrapper = mountCard({
      locations: [
        createInviteLocation({ id: 1, custom_message: '舊文案' }),
        createInviteLocation({ id: 2, custom_message: null }),
      ],
      editable: true,
      onSave,
    })

    await wrapper.get('[data-test="start-edit-locations"]').trigger('click')
    await wrapper.get('textarea').setValue('新文案')
    await wrapper.get('[data-test="save-locations"]').trigger('click')

    expect(onSave).toHaveBeenCalledWith({
      locations: [{ invite_location_id: 1, custom_message: '新文案' }],
    })
  })

  it('只拖曳、沒改文案：儲存時只送完整 order，不帶 locations', async () => {
    const onSave = vi.fn(async () => true)
    const wrapper = mountCard({
      locations: [createInviteLocation({ id: 1 }), createInviteLocation({ id: 2 })],
      editable: true,
      onSave,
    })

    await wrapper.get('[data-test="start-edit-locations"]').trigger('click')
    await wrapper.get('[data-test="simulate-reorder"]').trigger('click')
    await wrapper.get('[data-test="save-locations"]').trigger('click')

    expect(onSave).toHaveBeenCalledWith({ order: [2, 1] })
  })

  it('同時改文案跟拖曳：儲存時 locations／order 一起送出', async () => {
    const onSave = vi.fn(async () => true)
    const wrapper = mountCard({
      locations: [
        createInviteLocation({ id: 1, custom_message: '舊文案' }),
        createInviteLocation({ id: 2 }),
      ],
      editable: true,
      onSave,
    })

    await wrapper.get('[data-test="start-edit-locations"]').trigger('click')
    await wrapper.get('textarea').setValue('新文案')
    await wrapper.get('[data-test="simulate-reorder"]').trigger('click')
    await wrapper.get('[data-test="save-locations"]').trigger('click')

    expect(onSave).toHaveBeenCalledWith({
      locations: [{ invite_location_id: 1, custom_message: '新文案' }],
      order: [2, 1],
    })
  })

  it('都沒改動時按儲存：不呼叫 onSave，直接離開編輯模式', async () => {
    const onSave = vi.fn(async () => true)
    const wrapper = mountCard({
      locations: [createInviteLocation({ id: 1 })],
      editable: true,
      onSave,
    })

    await wrapper.get('[data-test="start-edit-locations"]').trigger('click')
    await wrapper.get('[data-test="save-locations"]').trigger('click')

    expect(onSave).not.toHaveBeenCalled()
    expect(wrapper.find('[data-test="start-edit-locations"]').exists()).toBe(true)
  })

  it('點擊「取消」放棄變更，不呼叫 onSave', async () => {
    const onSave = vi.fn(async () => true)
    const wrapper = mountCard({
      locations: [createInviteLocation({ id: 1, custom_message: '原文案' })],
      editable: true,
      onSave,
    })

    await wrapper.get('[data-test="start-edit-locations"]').trigger('click')
    await wrapper.get('textarea').setValue('改到一半')
    await wrapper
      .findAll('button')
      .find((b) => b.text() === '取消')
      ?.trigger('click')

    expect(onSave).not.toHaveBeenCalled()
    expect(wrapper.text()).toContain('原文案')
  })

  it('onSave 回傳 false 時停留在編輯模式', async () => {
    const onSave = vi.fn(async () => false)
    const wrapper = mountCard({
      locations: [createInviteLocation({ id: 1, custom_message: '舊文案' })],
      editable: true,
      onSave,
    })

    await wrapper.get('[data-test="start-edit-locations"]').trigger('click')
    await wrapper.get('textarea').setValue('新文案')
    await wrapper.get('[data-test="save-locations"]').trigger('click')

    expect(onSave).toHaveBeenCalledTimes(1)
    expect(wrapper.find('[data-test="save-locations"]').exists()).toBe(true)
  })

  it('新增候選地點不需先進入編輯模式，選擇地點庫項目後點「新增」即呼叫 onAdd 並帶上 location_id', async () => {
    const onAdd = vi.fn(async () => true)
    const wrapper = mountCard({
      locations: [createInviteLocation({ id: 1, location: createLocation({ id: 10 }) })],
      locationOptions: [
        createLocation({ id: 10, name: '已是候選' }),
        createLocation({ id: 20, name: '新地點' }),
      ],
      editable: true,
      onSave: vi.fn(),
      onAdd,
    })

    expect(wrapper.find('[data-test="start-edit-locations"]').exists()).toBe(true)
    const options = wrapper.findAll('option').map((o) => o.text())
    expect(options).not.toContain('已是候選')
    expect(options).toContain('新地點')

    await wrapper.get('select').setValue('20')
    await wrapper.get('[data-test="add-location"]').trigger('click')

    expect(onAdd).toHaveBeenCalledWith({ location_id: 20, custom_message: null })
  })

  it('新增成功、父層幾乎同時更新 locations prop 時，畫面仍會顯示最新清單，不用重新整理', async () => {
    // eslint-disable-next-line prefer-const -- onAdd 閉包需要在 mountCard 之前就能參照到 wrapper
    let wrapper!: VueWrapper
    const existingLoc = createInviteLocation({
      id: 1,
      location: createLocation({ id: 10, name: '舊地點' }),
    })
    const newLoc = createInviteLocation({
      id: 2,
      location: createLocation({ id: 20, name: '新地點' }),
    })
    // 模擬真實情境：onAdd 內部（父層 composable）在回傳成功前，先把 locations prop 換成後端最新結果
    const onAdd = vi.fn(async () => {
      await wrapper.setProps({ locations: [existingLoc, newLoc] })
      return true
    })

    wrapper = mountCard({
      locations: [existingLoc],
      locationOptions: [
        createLocation({ id: 10, name: '舊地點' }),
        createLocation({ id: 20, name: '新地點' }),
      ],
      editable: true,
      onSave: vi.fn(),
      onAdd,
    })

    await wrapper.get('select').setValue('20')
    await wrapper.get('[data-test="add-location"]').trigger('click')
    await flushPromises()

    expect(wrapper.text()).toContain('新地點')
  })

  it('移除候選地點不需先進入編輯模式；只剩一筆時移除按鈕停用', async () => {
    const onRemove = vi.fn(async () => true)
    const single = mountCard({
      locations: [createInviteLocation({ id: 1 })],
      editable: true,
      onSave: vi.fn(),
      onRemove,
    })
    expect(single.get('[data-test="remove-location"]').attributes('disabled')).toBeDefined()

    const multiple = mountCard({
      locations: [createInviteLocation({ id: 1 }), createInviteLocation({ id: 2 })],
      editable: true,
      onSave: vi.fn(),
      onRemove,
    })
    const removeButtons = multiple.findAll('[data-test="remove-location"]')
    expect(removeButtons[0]?.attributes('disabled')).toBeUndefined()
    await removeButtons[0]?.trigger('click')

    expect(onRemove).toHaveBeenCalledWith(1)
  })

  it('L-026：移除候選地點按鈕有含地點名稱的 accessible name', () => {
    const wrapper = mountCard({
      locations: [
        createInviteLocation({ id: 1, location: createLocation({ name: '公園' }) }),
        createInviteLocation({ id: 2, location: createLocation({ name: '咖啡廳' }) }),
      ],
      editable: true,
      onSave: vi.fn(),
    })

    const labels = wrapper
      .findAll('[data-test="remove-location"]')
      .map((button) => button.attributes('aria-label'))
    expect(labels).toEqual(['移除候選地點：公園', '移除候選地點：咖啡廳'])
  })

  it('editable=false 時不顯示新增／移除入口', () => {
    const wrapper = mountCard({
      locations: [createInviteLocation({ id: 1 })],
      editable: false,
      onSave: vi.fn(),
    })

    expect(wrapper.find('[data-test="remove-location"]').exists()).toBe(false)
    expect(wrapper.find('[data-test="add-location"]').exists()).toBe(false)
  })

  it('編輯模式期間，新增／移除按鈕停用，避免跟尚未儲存的草稿互相打架', async () => {
    const wrapper = mountCard({
      locations: [createInviteLocation({ id: 1 }), createInviteLocation({ id: 2 })],
      locationOptions: [createLocation({ id: 99, name: '可加入地點' })],
      editable: true,
      onSave: vi.fn(),
    })

    await wrapper.get('[data-test="start-edit-locations"]').trigger('click')

    expect(wrapper.get('[data-test="add-location"]').attributes('disabled')).toBeDefined()
    const removeButtons = wrapper.findAll('[data-test="remove-location"]')
    expect(removeButtons[0]?.attributes('disabled')).toBeDefined()
    expect(removeButtons[1]?.attributes('disabled')).toBeDefined()
  })

  it('map_url 為 javascript: 時不渲染連結，http(s) 才渲染', () => {
    const wrapper = mountCard({
      locations: [
        createInviteLocation({
          id: 1,
          location: createLocation({ map_url: 'javascript:alert(1)' }),
        }),
        createInviteLocation({
          id: 2,
          sort_order: 1,
          location: createLocation({ map_url: 'https://maps.example.com/1' }),
        }),
      ],
      editable: false,
      onSave: vi.fn(),
    })

    const hrefs = wrapper.findAll('a').map((a) => a.attributes('href'))
    expect(hrefs).toEqual(['https://maps.example.com/1'])
  })
})
